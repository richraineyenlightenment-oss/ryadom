import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { firstPeople, missing, wrap } from '../../scripts/cloud.mjs';
import { migrations, openDb } from './harness';

it('имена миграций: номер из 14 цифр, без повторов', () => {
  const all = migrations(), n = all.map((f) => /^(\d{14})_[a-z0-9_]+\.sql$/.exec(f)?.[1]);
  expect(n).not.toContain(undefined); expect(new Set(n).size).toBe(all.length);
});

describe('настоящая база из действия «Онлайн»', () => {
  it('берёт только недостающее и замечает нарушенный порядок', () => {
    const f = ['20260101000000_a.sql', '20260102000000_b.sql', '20260103000000_c.sql'];
    expect(missing(f, ['20260101000000'])).toEqual({ list: f.slice(1), gap: [], unknown: [] });
    expect(missing(f, ['20260101000000', '20260103000000']).gap).toEqual([f[1]]);
    expect(missing(f, ['20250101000000']).unknown).toEqual(['20250101000000']);
  });
  it('миграции встают по одной и записываются, упавшая не оставляет следов', async () => {
    const pg = await openDb({ bare: true });
    await pg.exec('create schema supabase_migrations; create table supabase_migrations.schema_migrations (version text primary key, statements text[], name text);');
    for (const f of migrations()) await pg.exec(wrap(f, readFileSync(`supabase/migrations/${f}`, 'utf8')));
    expect((await pg.query('select version from supabase_migrations.schema_migrations')).rows.length).toBe(migrations().length);
    await expect(pg.exec(wrap('20990101000000_bad.sql', 'create table public.half (id int); select nope;'))).rejects.toThrow(); await pg.exec('rollback');
    expect((await pg.query("select to_regclass('public.half') as t")).rows).toEqual([{ t: null }]);
    await pg.exec("insert into auth.users (email) values ('A@x.com'), ('b@x.com'), ('c@x.com')");
    const r = await pg.exec(firstPeople(['a@x.com', 'b@x.com'])); expect(r.at(-1)!.rows).toEqual([{ people: 2 }]);
    expect((await pg.query("select count(*)::int as n from public.profiles where status = 'member'")).rows).toEqual([{ n: 2 }]);
    expect(() => firstPeople(["a@x.com') or true --"])).toThrow(); expect(() => firstPeople([])).toThrow();
  });
});
