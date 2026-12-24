// Личные фото и бит Микиты: из файлов проекта в assets/personal, которую git не видит.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const pack = process.env.PERSONAL ?? '/mnt/project-files/ryadom/app/personal.tar.gz', to = join(import.meta.dirname, '..', 'assets', 'personal');
if (!existsSync(pack)) { console.log('Личных файлов нет, останутся рисованные замены'); process.exit(0); }
mkdirSync(to, { recursive: true }); execFileSync('tar', ['xzf', pack, '-C', to]); console.log('Готово: assets/personal. Перезапусти сборку с --clear');
