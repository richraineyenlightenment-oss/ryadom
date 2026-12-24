// Лента пальцем: лента буквами листается, нажатие открывает именно эту вещь, щипок возвращает. Сначала npm run build:web, потом node src/features/feed/flow.mjs
import { serve } from '../../../scripts/serve.mjs';

const { base, browser, close } = await serve();
const ctx = await browser.newContext({ viewport: { width: 390, height: 700 }, locale: 'ru', hasTouch: true, isMobile: true });
await ctx.addInitScript(() => localStorage.setItem('c1:me', '00000000-0000-4000-8000-000000700001'));
const p = await ctx.newPage(), cdp = await ctx.newCDPSession(p), errors = [];
p.on('pageerror', (e) => errors.push(e.message)); p.setDefaultTimeout(6000);
const finger = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
const drag = async (at) => { await finger('touchStart', at(0)); for (let k = 1; k <= 10; k++) { await finger('touchMove', at(k / 10)); await p.waitForTimeout(16); } await finger('touchEnd', []); await p.waitForTimeout(1000); };
const swipe = (dy) => drag((k) => [{ x: 195, y: 420 - dy * k }]);
const deck = () => p.evaluate(() => { const l = [...document.querySelectorAll('div')].find((x) => getComputedStyle(x).scrollSnapType.startsWith('y')); return l ? l.scrollTop / l.clientHeight : -1; });
const must = (ok, text) => { if (!ok) throw new Error(text); console.log('✓', text); };
try {
  await p.goto(`${base}/feed`); const tiles = p.getByRole('button', { name: /^[^.]+\. .+, / }); await p.getByLabel(/^Гнилушки/).first().waitFor(); await p.waitForTimeout(1500);
  const top = async () => (await p.getByLabel(/^Гнилушки/).first().boundingBox()).y, was = await top();
  await swipe(200); must((await top()) < was - 40, 'лента буквами листается пальцем'); must((await deck()) < 0, 'листание ничего не открывает');
  const box = await tiles.nth(5).boundingBox(), name = (await tiles.nth(5).getAttribute('aria-label')).split('.')[0]; await p.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); await p.waitForTimeout(1300);
  const n = Math.round(await deck()); must(await p.getByText(`${n + 1} из 8`).isVisible(), 'счётчик совпадает с местом');
  must(await p.evaluate(([name]) => { const e = document.elementFromPoint(195, 430); let q = e; while (q && !getComputedStyle(q).scrollSnapType.startsWith('y')) q = q.parentElement; return !!q && [...q.querySelectorAll('*')].some((x) => (x.getAttribute('aria-label') === name || (!x.children.length && x.textContent === name)) && x.getBoundingClientRect().top > 0 && x.getBoundingClientRect().top < 700); }, [name]), `открылась та вещь: ${name}`);
  await swipe(320); must(Math.round(await deck()) === n + 1, 'вещи листаются по одной');
  await drag((k) => [{ x: 195, y: 200 + 90 * k }, { x: 195, y: 460 - 90 * k }]); must((await deck()) < 0, 'щипок возвращает к буквам');
  must(!errors.length, 'без ошибок на странице');
} catch (e) { console.error('✗', e.message, errors); process.exitCode = 1; }
await close();
