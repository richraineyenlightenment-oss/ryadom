// Лента пальцем: сетка листается, нажатие открывает именно эту вещь, щипок возвращает. Сначала npm run build:web, потом node src/features/feed/flow.mjs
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
  await p.goto(`${base}/feed`); await p.getByLabel(/, .+/).first().waitFor(); await p.waitForTimeout(1500);
  // Плитка подписана «Название. Автор, ремесло».
  const tiles = () => p.evaluate(() => [...document.querySelectorAll('[role="button"][aria-label]')].filter((e) => /^.+\. .+, .+$/.test(e.getAttribute('aria-label'))).map((e) => { const r = e.getBoundingClientRect(); return { name: e.getAttribute('aria-label').split('. ')[0], x: r.x + r.width / 2, y: r.y + r.height / 2, top: r.top, bottom: r.bottom }; }));
  const was = (await tiles())[0]; await swipe(200); const now = (await tiles()).find((x) => x.name === was.name); must(!now || now.top < was.top - 40, 'сетка листается пальцем'); must((await deck()) < 0, 'листание ничего не открывает');
  const it = (await tiles()).find((x) => x.top > 60 && x.y < 560); await p.touchscreen.tap(it.x, it.y); await p.waitForTimeout(1300); const n = Math.round(await deck());
  must(await p.evaluate((name) => { let q = document.elementFromPoint(195, 430); while (q && !getComputedStyle(q).scrollSnapType.startsWith('y')) q = q.parentElement; return !!q && [...q.querySelectorAll('*')].some((x) => (x.getAttribute('aria-label') === name || (!x.children.length && x.textContent === name)) && x.getBoundingClientRect().top > 0 && x.getBoundingClientRect().top < 700); }, it.name), `открылась та вещь: ${it.name}`);
  const hook = () => p.evaluate(() => [...document.querySelectorAll('[role="button"]')].filter((e) => e.getAttribute('aria-label') === 'Зацепило').map((e) => e.getBoundingClientRect()).filter((r) => r.top > 0 && r.bottom < 700).map((r) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 }))[0]);
  const h = await hook(); must(h, 'кнопка «Зацепило» на экране'); await p.touchscreen.tap(h.x, h.y); await p.getByText('Автор увидит число, но не имя').waitFor(); console.log('✓ «Зацепило» принято');
  await swipe(320); must(Math.round(await deck()) === n + 1, 'лента листается по одной');
  for (let k = 0; k < 22; k++) { await finger('touchStart', [{ x: 195, y: 470 }]); for (let j = 1; j <= 6; j++) await finger('touchMove', [{ x: 195, y: 470 - 70 * j }]); await finger('touchEnd', []); await p.waitForTimeout(650); }
  const far = Math.round(await deck()); must(far > 16, `лента не кончается: вещь ${far + 1}`); must(await p.getByText('Уже было').first().isVisible(), 'о повторе сказано честно');
  await drag((k) => [{ x: 195, y: 200 + 90 * k }, { x: 195, y: 460 - 90 * k }]); must((await deck()) < 0, 'щипок возвращает к сетке'); must((await tiles()).some((x) => x.top > 0 && x.bottom < 700), 'сетка стоит там, где остановилась лента');
  await p.goto(`${base}/vibe`); await p.getByLabel('Розовый').click(); await p.getByLabel(/^Гриб дышит/).waitFor(); console.log('✓ по вайбу: цвет находит вещь');
  await p.goto(`${base}/follow`); await p.getByLabel(/^Три кадра/).waitFor(); await p.goto(`${base}/fresh`); await p.getByLabel(/^Первая чашка/).waitFor(); console.log('✓ подписки и новые имена');
  await p.goto(`${base}/thing/00000000-0000-4000-8000-000000740009`); await p.getByText('Зацепило людей: 3').waitFor(); await p.goto(`${base}/thing/00000000-0000-4000-8000-000000740001`); await p.getByText('Гнилушки').first().waitFor(); await p.waitForTimeout(500); must(!(await p.getByText(/Зацепило людей/).count()), 'цифру видит только автор');
  must(!errors.length, 'без ошибок на странице');
} catch (e) { console.error('✗', e.message, errors); process.exitCode = 1; }
await close();
