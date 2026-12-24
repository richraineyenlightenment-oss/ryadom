// Веб-сборка, которая живёт в любой папке любого сайта: dist-share. Нужна, чтобы показать приложение по ссылке без своего домена.
// npm run build:web && npm run build:share. Личные фото попадают внутрь, если они есть: публиковать только закрыто. Без них: NO_PERSONAL=1.
import { cpSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { basename, join, relative, sep } from 'node:path';

const root = join(import.meta.dirname, '..'), out = join(root, 'dist-share');
rmSync(out, { recursive: true, force: true }); cpSync(join(root, 'dist'), out, { recursive: true });
rmSync(join(out, 'cloud.sql'), { force: true }); rmSync(join(out, 'favicon.ico'), { force: true }); rmSync(join(out, 'metadata.json'), { force: true });
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
// Короткие постоянные имена: при обновлении меняется только код, картинки и шрифты остаются на месте.
const names = new Map(), taken = new Set();
for (const f of walk(out).sort()) {
  const from = relative(out, f).split(sep).join('/'); if (!/^(assets|_expo)\//.test(from)) continue;
  let to = `f/${basename(f).replace(/\.[0-9a-f]{32}(?=\.)|-[0-9a-f]{32}(?=\.)/, '').replace(/[^\w.-]/g, '')}`.replace(/\.m4a$/, '.mp3'); while (taken.has(to)) to = to.replace(/(\.\w+)$/, '_$1');
  taken.add(to); names.set(from, to); mkdirSync(join(out, 'f'), { recursive: true });
  // Звук m4a открывается не везде, где лежит сборка, поэтому mp3.
  if (f.endsWith('.m4a')) execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', f, '-b:a', '128k', join(out, to)]); else renameSync(f, join(out, to));
}
rmSync(join(out, 'assets'), { recursive: true, force: true }); rmSync(join(out, '_expo'), { recursive: true, force: true });
// Значки стандартных шапок навигации в приложении не используются.
for (const f of walk(join(out, 'f')).filter((x) => x.endsWith('.png'))) rmSync(f);
let n = 0;
for (const f of walk(join(out, 'f')).filter((x) => x.endsWith('.js'))) writeFileSync(f, readFileSync(f, 'utf8').replace(/(["'])\/((?:assets|_expo)\/[^"']+)\1/g, (all, q, p) => { const to = names.get(p); if (!to) return all; n++; return `self.__home+${q}${to}${q}`; }));
let html = readFileSync(join(out, 'index.html'), 'utf8').replace(/(src|href)="\//g, '$1="./');
// Запоминаем, где лежат файлы, и даём приложению чистый адрес: внутри чужой страницы путь свой.
html = html.replace(/<head>/, `<head><script>self.__home=new URL('.',location.href).href;try{history.replaceState(null,'',(location.hash.length>1&&/^#[\\w-]+$/.test(location.hash)?'/world/'+location.hash.slice(1):'/'))}catch(e){}</script>`)
  .replace(/(src|href)="\.\/([^"]+)"/g, (_, a, p) => `${a}="${p}"`);
// Адрес уже сменился, поэтому относительные ссылки считаем от настоящего места.
html = html.replace(/<script src="([^"]+)"([^>]*)><\/script>/g, (_, p) => `<script>{const s=document.createElement('script');s.src=self.__home+${JSON.stringify(names.get(p) ?? p)};s.async=false;document.head.append(s)}</script>`).replace(/<link rel="(icon|shortcut icon|preload)"[^>]*>/g, '');
html = html.replace(/<\/title>/, '</title><meta name="claude:search" content="Рабочее приложение для тех, кто делает сам: сетка сегодняшних вещей, миры авторов со своим дизайном, разговоры вокруг работ, круги и музыка. Открывается на телефоне, данные подставные и хранятся только в этом браузере.">');
writeFileSync(join(out, 'index.html'), html);
console.log(`dist-share: ${names.size + 1} файлов, адресов переписано ${n}`);
