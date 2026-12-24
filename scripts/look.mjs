// Обойти экраны собранной веб-версии и снять их. Ошибка в консоли роняет проверку.
// npm run build:web && npm run look            все экраны
// npm run look -- /talks /thing/<id>           только эти
// Ключи: --as=fresh|none|mykyta (кто вошёл, none никто), --skin=white, --out=папка, --wait=мс
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from './serve.mjs';

const args = process.argv.slice(2), opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d;
const id = (k, n) => `00000000-0000-4000-8000-${(k.charCodeAt(0).toString(16) + String(n).padStart(4, '0')).padStart(12, '0')}`;
const who = { matvey: 1, mykyta: 2, anya: 3, lev: 4, ira: 5, sasha: 6, fresh: 7 }, as = opt('as', 'matvey'), out = opt('out', 'shots');
const pages = args.filter((a) => a.startsWith('/')), list = pages.length ? pages : ['/', '/near', '/talks', '/me', `/thing/${id('t', 1)}`, `/thing/${id('t', 2)}`, `/thing/${id('t', 8)}`, '/world/mykyta', '/world/ira', '/settings', '/settings/world', '/make', `/talk/${id('k', 1)}`, '/review', '/report', '/page/rules'];
const { base, browser, close } = await serve(), context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, locale: opt('lang', 'ru') });
await context.addInitScript(([me, skin]) => { if (me) localStorage.setItem('c1:me', me); if (skin) localStorage.setItem('c1:mood', JSON.stringify({ state: { skin, immune: false, marks: {} }, version: 0 })); }, [who[as] ? id('p', who[as]) : null, opt('skin', null)]);
mkdirSync(out, { recursive: true });
let bad = 0;
const shoot = async (path) => {
  const page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)));
  await page.goto(base + path); await page.waitForTimeout(Number(opt('wait', 1800)));
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), name = `${path.replace(/\W+/g, '-').replace(/^-|-$/g, '') || 'today'}-${as}`;
  if (wide) errors.push('экран шире телефона');
  await page.screenshot({ path: join(out, `${name}.png`) }); await page.close();
  if (errors.length) { bad++; console.log(`✗ ${path}\n   ${[...new Set(errors)].join('\n   ')}`); } else console.log(`✓ ${path}  ${out}/${name}.png`);
};
for (let i = 0; i < list.length; i += 4) await Promise.all(list.slice(i, i + 4).map(shoot));
await close(); process.exit(bad ? 1 : 0);
