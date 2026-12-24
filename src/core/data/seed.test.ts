import { afterAll, beforeAll, expect, it } from 'vitest';
import { testDb } from '../../../supabase/tests/harness';
import { PEOPLE, seed } from './seed';

let t: Awaited<ReturnType<typeof testDb>>;
beforeAll(async () => { t = await testDb(); }, 60_000);
afterAll(() => t.close());

it('примеры подходят к настоящей базе: столбцы, ссылки и ограничения', async () => {
  const data = seed() as Record<string, Record<string, unknown>[]>;
  for (const id of Object.values(PEOPLE)) await t.admin('insert into auth.users (id) values ($1)', [id]);
  await t.pg.exec("delete from public.topics; set session_replication_role = replica");
  for (const id of Object.values(PEOPLE)) for (const table of ['accounts', 'worlds', 'profiles']) await t.admin(`delete from public.${table} where id = $1`, [id]);
  for (const [table, rows] of Object.entries(data)) for (const r of rows) {
    const keys = Object.keys(r);
    await t.admin(`insert into public.${table} (${keys.join(',')}) values (${keys.map((_, i) => `$${i + 1}`).join(',')})`, Object.values(r).map((v) => (v && typeof v === 'object' && !Array.isArray(v) ? JSON.stringify(v) : v))).catch((e) => { throw new Error(`${table}: ${e.message} ${JSON.stringify(r)}`); });
  }
  // Ссылки: в режиме replica их не проверяли, проверяем разом.
  const links = await t.admin(`select c.conrelid::regclass::text as tab, a.attname as col, c.confrelid::regclass::text as ref, f.attname as rcol from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1] join pg_attribute f on f.attrelid = c.confrelid and f.attnum = c.confkey[1] where c.contype = 'f' and c.connamespace = 'public'::regnamespace and array_length(c.conkey, 1) = 1`);
  for (const l of links) expect(await t.admin(`select ${l.col} from ${l.tab} x where ${l.col} is not null and not exists (select 1 from ${l.ref} y where y.${l.rcol} = x.${l.col})`), `${l.tab}.${l.col}`).toEqual([]);
});
