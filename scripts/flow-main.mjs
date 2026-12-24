// Главный путь нового человека: почта, своя вещь на вход, ответ живого человека, след, разговор, круг.
import assert from 'node:assert/strict';
import { serve } from './serve.mjs';

const { base, browser, close } = await serve(), page = await browser.newPage({ viewport: { width: 390, height: 844 }, locale: 'ru' });
page.setDefaultTimeout(8000); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
const id = (k, n) => `00000000-0000-4000-8000-${(k.charCodeAt(0).toString(16) + String(n).padStart(4, '0')).padStart(12, '0')}`;
const go = async (p) => { await page.waitForTimeout(350); await page.goto(base + p); }, tap = (name) => page.getByRole('button', { name, exact: typeof name === 'string' }).filter({ visible: true }).first().click(), sees = (t) => page.getByText(t).filter({ visible: true }).first().waitFor();
const whoami = () => page.evaluate(() => localStorage.getItem('c1:me')), be = async (me) => { await page.waitForTimeout(350); await page.evaluate((x) => localStorage.setItem('c1:me', x), me); await page.reload(); };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mP8z8BQz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC', 'base64');
try {
  await go('/enter'); await page.getByLabel('Почта').fill('new@example.com'); await tap('Прислать код'); await page.getByLabel('Код из письма').fill('000000'); await tap('Войти'); await page.waitForURL(`${base}/`); const me = await whoami(); console.log('✓ вход по почте');
  // Экран «принести вещь на вход» делает направление «Миры». Пока его нет, дальше идёт уже принятый человек.
  assert.ok(me); await be(id('p', 1));
  await go('/make'); const pick = page.waitForEvent('filechooser'); await tap('Добавить фото'); await (await pick).setFiles({ name: 'проба.png', mimeType: 'image/png', buffer: PNG });
  await page.getByLabel('Название', { exact: true }).fill('Первая проба'); await page.getByLabel('Пара слов').fill('Сделано за вечер'); await tap('Выпустить'); await sees('Вещь вышла'); await go('/me'); await sees('Первая проба'); console.log('✓ показать вещь');
  await go(`/thing/${id('t', 13)}`); await tap(/^Взять след/); await tap(/^Краска/); await sees(/Теперь у тебя есть след/); await be(id('p', 5)); await go('/news'); await sees(/Матвей/); console.log('✓ взять след, автор узнал');
  await be(id('p', 1)); await go(`/thing/${id('t', 13)}`); await tap('Написать автору'); await page.getByLabel('Сообщение').fill('Можно оживлю гриб?'); await tap('Отправить'); await sees('Можно оживлю гриб?'); await be(id('p', 5)); await go('/talks'); await sees('Можно оживлю гриб?'); console.log('✓ написать автору, он видит просьбу');
  await be(id('p', 1)); await go('/circle/00000000-0000-4000-8000-0000006c0002'); await tap('Мне тоже близко'); await sees('Поставить своё'); console.log('✓ вступить в круг');
  assert.deepEqual(errors, []);
} catch (e) { await page.screenshot({ path: 'flow-fail.png' }); console.error(`✗ ${page.url()}\n${e.message}\n${errors.join('\n')}`); process.exitCode = 1; } finally { await close(); }
