// Собирает src/core/db/schema.gen.ts из миграций. Запуск: npm run db:types
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openDb } from '../supabase/tests/harness.ts';

const TS: Record<string, string> = { uuid: 'string', text: 'string', time: 'string', timestamptz: 'string', date: 'string', bool: 'boolean', jsonb: 'Json', int2: 'number', int4: 'number', int8: 'number', float4: 'number', float8: 'number', numeric: 'number' };
const pg = await openDb();
const rows = async <T>(sql: string) => (await pg.query<T>(sql)).rows;

const enums = await rows<{ name: string; labels: string[] }>(`select t.typname as name, array_agg(e.enumlabel::text order by e.enumsortorder) as labels from pg_type t join pg_enum e on e.enumtypid = t.oid where t.typnamespace = 'public'::regnamespace group by 1 order by 1`);
const cols = await rows<{ tab: string; col: string; type: string; is_array: boolean; required: boolean; def: string | null }>(`
  select c.relname as tab, a.attname as col, coalesce(et.typname, t.typname) as type, et.oid is not null as is_array, a.attnotnull as required, pg_get_expr(d.adbin, d.adrelid) as def
  from pg_class c join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped join pg_type t on t.oid = a.atttypid
  left join pg_type et on et.oid = t.typelem and t.typcategory = 'A' left join pg_attrdef d on d.adrelid = c.oid and d.adnum = a.attnum
  where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') order by c.relname, a.attnum`);
const keys = await rows<{ tab: string; cols: string[] }>(`select c.relname as tab, array_agg(a.attname::text order by k.n) as cols from pg_index i join pg_class c on c.oid = i.indrelid cross join lateral unnest(i.indkey) with ordinality k(att, n) join pg_attribute a on a.attrelid = c.oid and a.attnum = k.att where i.indisprimary and c.relnamespace = 'public'::regnamespace group by 1`);

const pascal = (s: string) => s.replace(/(^|_)(\w)/g, (_, __, c: string) => c.toUpperCase());
const isEnum = new Set(enums.map((e) => e.name));
const typeOf = (t: string) => (isEnum.has(t) ? pascal(t) : (TS[t] ?? 'unknown'));
/** Значения по умолчанию для локального режима. То, что посчитать нельзя, остаётся undefined и требует значения. */
function defaultOf(def: string | null, type: string): string | null {
  if (def === null) return null;
  if (/^now\(\)|CURRENT_TIMESTAMP/i.test(def)) return `'now'`;
  if (/gen_random_uuid\(\)/.test(def)) return `'uuid'`;
  if (/^(\()?auth\.uid\(\)/.test(def)) return `'me'`;
  const text = /^'((?:[^']|'')*)'::/.exec(def);
  if (text) { const v = text[1].replace(/''/g, "'"); if (def.endsWith('[]')) return `{ value: ${JSON.stringify(v.slice(1, -1).split(',').filter(Boolean))} }`; return `{ value: ${type === 'jsonb' ? v : JSON.stringify(v)} }`; }
  if (/^(true|false|-?\d+(\.\d+)?)$/.test(def)) return `{ value: ${def} }`;
  return null;
}

const tabs = [...new Set(cols.map((c) => c.tab))];
const out = [`// Собрано из supabase/migrations командой npm run db:types. Руками не править.`, `export type Json = string | number | boolean | null | Json[] | { [key: string]: Json | undefined };`, ``];
for (const e of enums) out.push(`export type ${pascal(e.name)} = ${e.labels.map((l) => `'${l}'`).join(' | ')};`);
out.push('', 'export interface Tables {');
for (const tab of tabs) out.push(`  ${tab}: {`, ...cols.filter((c) => c.tab === tab).map((c) => `    ${c.col}: ${typeOf(c.type)}${c.is_array ? '[]' : ''}${c.required ? '' : ' | null'};`), '  };');
out.push('}', '', '/** Столбцы, которые можно не передавать при вставке. */', 'export interface Optional {');
for (const tab of tabs) out.push(`  ${tab}: ${cols.filter((c) => c.tab === tab && (c.def !== null || !c.required)).map((c) => `'${c.col}'`).join(' | ') || 'never'};`);
out.push('}', '', `export type Default = 'now' | 'uuid' | 'me' | { value: Json };`, 'export const SCHEMA: { [T in keyof Tables]: { key: (keyof Tables[T] & string)[]; columns: (keyof Tables[T] & string)[]; defaults: Partial<Record<keyof Tables[T], Default>> } } = {');
for (const tab of tabs) {
  const mine = cols.filter((c) => c.tab === tab), defs = mine.map((c) => [c.col, defaultOf(c.def, c.type)] as const).filter(([, d]) => d);
  out.push(`  ${tab}: {`, `    key: [${(keys.find((k) => k.tab === tab)?.cols ?? []).map((k) => `'${k}'`).join(', ')}],`, `    columns: [${mine.map((c) => `'${c.col}'`).join(', ')}],`, `    defaults: { ${defs.map(([c, d]) => `${c}: ${d}`).join(', ')} },`, '  },');
}
out.push('};', '');
const file = join(import.meta.dirname, '..', 'src', 'core', 'db', 'schema.gen.ts');
writeFileSync(file, out.join('\n'));
console.log(`schema.gen.ts: ${tabs.length} таблиц`);
await pg.close();
