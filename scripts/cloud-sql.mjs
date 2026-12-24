// Миграции одним файлом для SQL Editor в Supabase.
//   npm run cloud:sql                     новый проект: всё в одной транзакции
//   npm run cloud:sql -- 20261224000100   в базе уже есть перечисленные номера: только остальные, каждая в своей транзакции
// Что применено: select version from supabase_migrations.schema_migrations order by 1;
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = join(import.meta.dirname, '..', 'supabase', 'migrations'), done = process.argv.slice(2);
const all = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort(), number = (f) => f.split('_')[0];
const unknown = done.filter((n) => !all.some((f) => number(f) === n));
if (unknown.length) { console.error(`Таких миграций нет: ${unknown.join(', ')}`); process.exit(1); }

const list = all.filter((f) => !done.includes(number(f))), esc = (s) => s.replace(/'/g, "''");
const one = (f) => { const [, version, name] = /^(\d+)_(.+)\.sql$/.exec(f); return [`-- ${f}`, readFileSync(join(dir, f), 'utf8'), `insert into supabase_migrations.schema_migrations (version, name) values ('${version}', '${esc(name)}');`]; };
const check = `select (select string_agg(version, ', ' order by version) from supabase_migrations.schema_migrations) as applied,
  (select count(*) from pg_tables where schemaname = 'public') as tables,
  (select string_agg(tablename, ', ') from pg_tables where schemaname = 'public' and not rowsecurity) as without_rls,
  (select string_agg(c.relname, ', ') from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and not has_table_privilege('service_role', c.oid, 'select')) as hidden_from_server;`;

const out = done.length
  ? list.flatMap((f) => ['begin;', ...one(f), 'commit;'])
  : ['begin;', 'create schema if not exists supabase_migrations;', 'create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text);', ...list.flatMap(one), 'commit;'];
mkdirSync('dist', { recursive: true }); writeFileSync('dist/cloud.sql', [...out, check, ''].join('\n'));
console.log(`dist/cloud.sql: ${list.length} миграций${list.length ? `\n${list.join('\n')}` : ''}`);
