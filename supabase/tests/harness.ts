// Настоящий Postgres внутри теста (PGlite), без Docker и без аккаунта Supabase.
// Имитирует только то, чем пользуются миграции: роли, auth.uid(), хранилище и публикацию.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';

const DIR = join(import.meta.dirname, '..', 'migrations');

const PLATFORM = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; create schema storage; create schema extensions;
create table auth.users (id uuid primary key default gen_random_uuid(), email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
create function auth.role() returns text language sql stable as $$ select current_user::text $$;
grant usage on schema auth, storage, public to anon, authenticated, service_role;
create table storage.buckets (id text primary key, name text, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets (id), name text, owner_id text);
alter table storage.objects enable row level security;
grant all on storage.objects to anon, authenticated, service_role;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
create publication supabase_realtime;
-- Как в Supabase: новые таблицы и функции по умолчанию открыты ролям API, закрывает их сама миграция.
-- На таблицы прав по умолчанию нет: в нашем проекте Supabase автоматическая выдача выключена, миграция выдаёт их сама.
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
`;

export const migrations = () => readdirSync(DIR).filter((f) => f.endsWith('.sql')).sort();

/** bare: пустая площадка без наших миграций. */
export async function openDb({ bare = false } = {}) {
  const pg = new PGlite();
  await pg.exec(PLATFORM); if (bare) return pg;
  for (const file of migrations()) {
    try { await pg.exec(readFileSync(join(DIR, file), 'utf8')); } catch (e) { throw new Error(`${file}: ${(e as Error).message}`, { cause: e }); }
  }
  return pg;
}

export type Row = Record<string, any>;

export async function testDb() {
  const pg = await openDb();
  /** Запрос от имени человека (id), гостя (null) или сервера ('service'). Права и RLS работают по-настоящему. */
  const as = async (who: string | null, sql: string, args: unknown[] = []): Promise<Row[]> => pg.transaction(async (tx) => {
    await tx.query("select set_config('request.uid', $1, true)", [who && who !== 'service' ? who : '']);
    await tx.exec(`set local role ${who === 'service' ? 'service_role' : who ? 'authenticated' : 'anon'}`);
    return (await tx.query<Row>(sql, args)).rows;
  });
  const admin = async (sql: string, args: unknown[] = []) => (await pg.query<Row>(sql, args)).rows;
  /** Готовый участник. */
  const person = async (handle: string, status = 'member') => {
    const [{ id }] = await admin('insert into auth.users (email) values ($1) returning id', [`${handle}@test.local`]);
    await admin('update public.profiles set handle = $2, name = $2, status = $3::public.member_status where id = $1', [id, handle, status]);
    return id as string;
  };
  const thing = async (author: string, over: Row = {}) => {
    const row = { author_id: author, title: 'Вещь', state: 'live', ...over }, keys = Object.keys(row);
    const [{ id }] = await admin(`insert into public.things (${keys.join(',')}) values (${keys.map((_, i) => `$${i + 1}`).join(',')}) returning id`, Object.values(row));
    return id as string;
  };
  return { pg, as, admin, person, thing, close: () => pg.close() };
}
