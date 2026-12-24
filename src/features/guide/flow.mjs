// Проводник ведёт по всем местам, ничего не закрывает и выключается. node src/features/guide/flow.mjs [--shots=папка]
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { serve } from '../../../scripts/serve.mjs';

const shots = process.argv.find((a) => a.startsWith('--shots='))?.slice(8), { base, browser, close } = await serve(), ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, locale: 'ru' });
if (shots) mkdirSync(shots, { recursive: true });
await ctx.addInitScript(() => localStorage.setItem('c1:me', localStorage.getItem('c1:me') ?? '00000000-0000-4000-8000-000000700001'));
const page = await ctx.newPage(), errors = []; page.on('pageerror', (e) => errors.push(e.message));
const go = page.getByRole('button', { name: 'Вперёд' }), off = page.getByRole('button', { name: 'Выключить проводника' }), places = [];
await page.goto(base); await go.waitFor();
for (let i = 0; i < 40; i++) {
  await page.waitForTimeout(shots ? 2600 : 500); if (shots) await page.screenshot({ path: `${shots}/${String(i).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 80 });
  places.push(new URL(page.url()).pathname); const bar = await off.boundingBox(); assert.ok(bar && bar.y > 690, `полоса внизу: ${places.at(-1)}`);
  if (!(await go.count())) break; await go.click();
}
assert.ok(places.length >= 22 && places.length < 40, `мест: ${places.length}`); assert.ok(new Set(places).size >= 18); console.log(`✓ «Вперёд» прошёл ${places.length} мест`);
await page.getByRole('button', { name: /^Все места/ }).click(); if (shots) await page.screenshot({ path: `${shots}/list.jpg`, type: 'jpeg', quality: 80 });
await page.getByRole('button', { name: 'Мир Ани' }).click(); await page.waitForURL('**/thing/*'); console.log('✓ из списка можно вернуться к любому месту');
await off.click(); await off.waitFor({ state: 'detached' }); await page.reload(); await page.waitForTimeout(1500); assert.equal(await off.count(), 0); console.log('✓ выключенный проводник не возвращается сам');
await page.goto(`${base}/settings`); await page.getByRole('switch', { name: /Подсказки/ }).click(); await off.waitFor(); console.log('✓ в настройках его можно включить');
assert.deepEqual(errors, []); await close();
