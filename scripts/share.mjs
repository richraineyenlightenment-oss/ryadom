// Веб-сборка, которая живёт в любой папке любого сайта: dist-share. Нужна, чтобы показать приложение по ссылке без своего домена.
// npm run build:web && npm run build:share. Личные фото попадают внутрь, если они есть: публиковать только закрыто. Без них: NO_PERSONAL=1.
import { cpSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..'), out = join(root, 'dist-share');
rmSync(out, { recursive: true, force: true }); cpSync(join(root, 'dist'), out, { recursive: true });
rmSync(join(out, 'cloud.sql'), { force: true }); rmSync(join(out, 'metadata.json'), { force: true });
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)])), all = walk(out);
// Звук m4a открывается не везде, где лежит сборка, поэтому mp3.
for (const f of all.filter((x) => x.endsWith('.m4a'))) { execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', f, '-b:a', '128k', f.replace(/m4a$/, 'mp3')]); rmSync(f); }
let n = 0;
for (const f of all.filter((x) => x.endsWith('.js'))) {
  const s = readFileSync(f, 'utf8').replace(/(["'])\/(assets|_expo)\//g, (_, q, p) => { n++; return `self.__home+${q}${p}/`; }).replace(/\.m4a(["'])/g, '.mp3$1');
  writeFileSync(f, s);
}
let html = readFileSync(join(out, 'index.html'), 'utf8').replace(/(src|href)="\//g, '$1="./');
// Запоминаем, где лежат файлы, и даём приложению чистый адрес: внутри чужой страницы путь свой.
html = html.replace(/<head>/, `<head><script>self.__home=new URL('.',location.href).href;try{history.replaceState(null,'',(location.hash.length>1&&/^#[\\w-]+$/.test(location.hash)?'/world/'+location.hash.slice(1):'/'))}catch(e){}</script>`)
  .replace(/(src|href)="\.\/([^"]+)"/g, (_, a, p) => `${a}="${p}"`);
// Адрес уже сменился, поэтому относительные ссылки считаем от настоящего места.
html = html.replace(/<script src="([^"]+)"([^>]*)><\/script>/g, (_, p) => `<script>{const s=document.createElement('script');s.src=self.__home+${JSON.stringify(p)};s.async=false;document.head.append(s)}</script>`).replace(/<link rel="(icon|shortcut icon|preload)"[^>]*>/g, '');
html = html.replace(/<\/title>/, '</title><meta name="claude:search" content="Рабочее приложение для тех, кто делает сам: сетка сегодняшних вещей, миры авторов со своим дизайном, разговоры вокруг работ, круги и музыка. Открывается на телефоне, данные подставные и хранятся только в этом браузере.">');
writeFileSync(join(out, 'index.html'), html);
console.log(`dist-share: ${all.length} файлов, адресов переписано ${n}`);
