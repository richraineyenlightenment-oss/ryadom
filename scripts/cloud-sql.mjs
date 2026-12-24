// Все миграции одним файлом, чтобы вставить в SQL Editor нового проекта Supabase. В транзакции: или всё, или ничего.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = join(import.meta.dirname, '..', 'supabase', 'migrations'), list = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
const esc = (s) => s.replace(/'/g, "''"), out = ['begin;', 'create schema if not exists supabase_migrations;', 'create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text);'];
for (const f of list) { const [, version, name] = /^(\d+)_(.+)\.sql$/.exec(f); out.push(`-- ${f}`, readFileSync(join(dir, f), 'utf8'), `insert into supabase_migrations.schema_migrations (version, name) values ('${version}', '${esc(name)}');`); }
mkdirSync('dist', { recursive: true }); writeFileSync('dist/cloud.sql', [...out, 'commit;', ''].join('\n')); console.log(`dist/cloud.sql: ${list.length} миграций`);
