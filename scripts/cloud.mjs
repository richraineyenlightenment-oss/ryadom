// Настоящая база через Management API Supabase. Запускается только руками: действие «Онлайн» на GitHub.
//   node scripts/cloud.mjs check                 что применено и чего не хватает, ничего не меняет
//   node scripts/cloud.mjs migrate               применить недостающие миграции по порядку, каждую своей транзакцией
//   node scripts/cloud.mjs login <адрес сайта>   вход по паролю без письма
//   PEOPLE="а@…, б@…" node scripts/cloud.mjs people   впустить первых двоих и сделать их модераторами
// Ключ: SUPABASE_TOKEN. Нужны права Database, Auth config и Project settings, всё Read and write, только на этот проект.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(import.meta.dirname, '..'), dir = join(root, 'supabase', 'migrations');
export const quote = (s) => `'${s.replace(/'/g, "''")}'`;
/** Не хватает в базе, по порядку имён. gap: в базе уже есть более поздняя, значит порядок нарушен и нужен человек. */
export function missing(files, done) {
  const list = files.filter((f) => !done.includes(f.split('_')[0])).sort(), last = [...done].sort().at(-1) ?? '';
  return { list, gap: list.filter((f) => f.split('_')[0] < last), unknown: done.filter((n) => !files.some((f) => f.startsWith(`${n}_`))) };
}
export const wrap = (file, sql) => { const [, version, name] = /^(\d{14})_(.+)\.sql$/.exec(file); return `begin;\n${sql}\ninsert into supabase_migrations.schema_migrations (version, name) values (${quote(version)}, ${quote(name)});\ncommit;`; };
/** Первых людей впускать ещё некому, поэтому это делает хозяин базы. Человек уже создал вход; вещь на вход, если есть, выходит. */
export function firstPeople(mails) {
  const bad = mails.filter((m) => !/^[^\s'",;]+@[^\s'",;]+\.[^\s'",;]+$/.test(m)); if (!mails.length || bad.length) throw new Error('Нужны почты через запятую');
  const who = `(select id from auth.users where lower(email) in (${mails.map((m) => quote(m.toLowerCase())).join(', ')}))`;
  return `begin;
update public.profiles set status = 'member' where id in ${who} and status in ('newcomer', 'applied');
update public.things set state = 'live' where author_id in ${who} and state = 'entry';
insert into public.moderators (id) select id from public.profiles where id in ${who} on conflict do nothing;
commit;
select count(*)::int as people from public.moderators where id in ${who};`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [what, site] = process.argv.slice(2), token = process.env.SUPABASE_TOKEN, ref = /https:\/\/(\w+)\.supabase\.co/.exec(readFileSync(join(root, 'eas.json'), 'utf8'))[1];
  if (!token) { console.error('Нет SUPABASE_TOKEN. Как его сделать: ONLINE.md'); process.exit(1); }
  const call = async (method, path, body) => {
    const r = await fetch(`https://api.supabase.com/v1/projects/${ref}/${path}`, { method, headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(body) }), text = await r.text();
    if (!r.ok) throw new Error(`${path}: ${r.status} ${text.slice(0, 600)}`); return text ? JSON.parse(text) : null;
  };
  const sql = (query) => call('POST', 'database/query', { query });
  const state = async () => { const done = (await sql('select version from supabase_migrations.schema_migrations order by 1')).map((r) => r.version); return { done, ...missing(readdirSync(dir).filter((f) => f.endsWith('.sql')), done) }; };
  const health = async () => {
    const [r] = await sql(`select (select count(*)::int from pg_tables where schemaname = 'public') as tables,
      (select string_agg(tablename, ', ') from pg_tables where schemaname = 'public' and not rowsecurity) as without_rls,
      (select string_agg(c.relname, ', ') from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and not has_table_privilege('service_role', c.oid, 'select')) as hidden_from_server`);
    console.log('Таблиц:', r.tables); if (r.without_rls || r.hidden_from_server) throw new Error(`Без RLS: ${r.without_rls ?? 'нет'}. Закрыты от сервера: ${r.hidden_from_server ?? 'нет'}`);
  };
  const commands = {
    async check() { const s = await state(); console.log('Применено:', s.done.join(', ') || 'ничего'); console.log('Ждут:', s.list.join(', ') || 'нет'); if (s.gap.length) console.log('Нарушен порядок:', s.gap.join(', ')); if (s.unknown.length) console.log('Есть в базе, нет в коде:', s.unknown.join(', ')); await health(); },
    async migrate() {
      const s = await state(); if (s.gap.length || s.unknown.length) throw new Error(`Порядок миграций разошёлся, сам не применяю. Раньше последней: ${s.gap.join(', ') || 'нет'}. Нет в коде: ${s.unknown.join(', ') || 'нет'}`);
      for (const f of s.list) { await sql(wrap(f, readFileSync(join(dir, f), 'utf8'))); console.log('✓', f); }
      const after = await state(); if (after.list.length) throw new Error(`Не записались: ${after.list.join(', ')}`); await health(); console.log('База догнала код');
    },
    async login() {
      const want = { external_email_enabled: true, mailer_autoconfirm: true, password_min_length: 8, ...(site ? { site_url: site } : {}) }, got = await call('PATCH', 'config/auth', want);
      for (const [k, v] of Object.entries(want)) if (got?.[k] !== v) throw new Error(`Настройка ${k} не сохранилась`); console.log('Вход по паролю включён, подтверждение почты выключено');
    },
    async people() {
      const mails = (process.env.PEOPLE ?? '').split(',').map((m) => m.trim()).filter(Boolean), r = await sql(firstPeople(mails)), n = r.at(-1)?.people ?? 0;
      console.log(`Модераторов из списка: ${n} из ${mails.length}`); if (n < mails.length) throw new Error('Кто-то из списка ещё не создал вход в приложении');
    },
  };
  if (!commands[what]) { console.error('check, migrate, login или people'); process.exit(1); }
  try { await commands[what](); } catch (e) { console.error(`✗ ${e.message}`); process.exit(1); }
}
