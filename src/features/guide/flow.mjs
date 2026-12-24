// Новичок: пять мест по порядку, потом проводник уходит. Музыка и разговоры находятся с нижней панели, нажатия пальцем. node src/features/guide/flow.mjs [--shots=папка]
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { serve } from '../../../scripts/serve.mjs';

const shots = process.argv.find((a) => a.startsWith('--shots='))?.slice(8), { base, browser, close } = await serve(), ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'ru' });
if (shots) mkdirSync(shots, { recursive: true });
await ctx.addInitScript(() => localStorage.setItem('c1:me', localStorage.getItem('c1:me') ?? '00000000-0000-4000-8000-000000700001'));
const page = await ctx.newPage(), errors = []; page.setDefaultTimeout(8000); page.on('pageerror', (e) => errors.push(e.message));
const btn = (name) => page.getByRole('button', { name }).filter({ visible: true }).first(), tab = (name) => page.getByRole('tab', { name, exact: true }), at = (p) => page.waitForURL((u) => u.pathname === p), pic = (n) => (shots ? page.screenshot({ path: `${shots}/${n}.png` }) : null);
await page.goto(base); await page.waitForTimeout(700); assert.equal(await btn('Не показывать').count(), 0); await page.goto(`${base}/feed`);
for (const p of ['/feed', '/music', '/near', '/me', '/make']) {
  await at(p); await page.waitForTimeout(700); const go = btn(p === '/make' ? 'Готово' : /^Дальше\. /), box = await go.boundingBox(); assert.ok(box.y > 690, `полоса внизу: ${p}`);
  await pic(`first${p.replace('/', '-')}`); await go.tap();
}
await at('/'); await page.waitForTimeout(400); assert.equal(await btn('Не показывать').count(), 0); console.log('✓ пять мест, и проводник ушёл сам');
const via = async (place) => { await btn('C. Карта').tap(); await page.getByTestId('map').getByRole('button', { name: new RegExp(`^${place}\\.`) }).tap(); };
await btn(/^Слушать\./).tap(); await at('/to/listen'); await page.waitForTimeout(900); await via('Музыка'); await at('/music'); await btn(/^Играть\. Гул подъезда/).tap(); await btn(/^Пауза\. Гул подъезда/).waitFor(); await btn(/^Открыть плеер/).waitFor(); await page.waitForTimeout(900); await pic('music-on'); console.log('✓ музыка: вкладка, строка, играет');
await via('Люди'); await at('/near'); await page.getByRole('radio', { name: 'Разговоры' }).filter({ visible: true }).last().tap(); await at('/talks'); await page.getByText('Микита').filter({ visible: true }).first().waitFor();
await via('Чаты'); await at('/talks'); await page.getByRole('radio', { name: 'Круги' }).filter({ visible: true }).last().tap(); await at('/near'); await page.getByText('Делают руками').filter({ visible: true }).first().waitFor(); await pic('circles'); console.log('✓ люди: свои, разговоры и круги рядом, карта ведёт куда надо');
await tab('Я').tap(); await at('/to/center'); await btn(/^Моя страница/).tap(); await at('/me'); await btn('Что здесь можно').tap(); await at('/places'); for (const t of ['Смотреть', 'Слушать', 'Быть с людьми', 'Показать своё']) await page.getByText(t, { exact: true }).waitFor(); await btn(/^Мир Ани/).tap(); await page.waitForURL('**/thing/*'); console.log('✓ все места есть в списке');
await page.goto(`${base}/settings`); await btn('Понятно').tap(); await page.waitForTimeout(500); await page.reload(); await page.waitForTimeout(1200); assert.equal(await btn('Понятно').count(), 0); console.log('✓ подсказка места показывается один раз');
await page.goto(`${base}/places`); await btn('Провести меня ещё раз').tap(); await at('/feed'); await btn(/^Дальше\. /).waitFor(); await btn('Не показывать').tap(); await page.waitForTimeout(500); await page.reload(); await page.waitForTimeout(1200); assert.equal(await btn(/^Дальше\. /).count(), 0); console.log('✓ путь можно повторить и можно убрать');
assert.deepEqual(errors, []); await close();
