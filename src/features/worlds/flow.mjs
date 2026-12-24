// Вход через свою вещь по собранной веб-версии: рисунок без аккаунта, почта, вопрос модератора, ответ, приём.
// npm run build:web && node src/features/worlds/flow.mjs [--shots=папка]
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from '../../../scripts/serve.mjs';

const shots = process.argv.find((a) => a.startsWith('--shots='))?.split('=')[1]; if (shots) mkdirSync(shots, { recursive: true });
const { base, browser, close } = await serve(), context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ru', hasTouch: true }), page = await context.newPage();
page.setDefaultTimeout(8000); const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)));
const id = (n) => `00000000-0000-4000-8000-${`70${String(n).padStart(4, '0')}`.padStart(12, '0')}`, MATVEY = id(1), FRESH = id(7);
const tap = (name) => page.getByRole('button', { name, exact: typeof name === 'string' }).filter({ visible: true }).last().click(), sees = (t) => page.getByText(t).filter({ visible: true }).first().waitFor(), at = (p) => page.waitForURL(base + p), pic = async (n) => { if (shots) { await page.waitForTimeout(900); await page.screenshot({ path: join(shots, `${n}.png`) }); } };
const be = async (who, path) => { await page.waitForTimeout(400); await page.evaluate((x) => (x ? localStorage.setItem('c1:me', x) : localStorage.removeItem('c1:me')), who); await page.goto(base + path); }, field = (l) => page.getByLabel(l, { exact: true }).filter({ visible: true });
try {
  await page.goto(base); await at('/enter'); await page.waitForTimeout(shots ? 5000 : 600); await pic('01-enter');
  await tap('Осмотреться'); await at('/look'); await sees('Сегодня'); await page.getByRole('button', { name: /Ира/ }).first().waitFor(); await pic('02-look'); await tap('Войти со своей вещью'); await at('/bring'); await sees('Принеси одну свою вещь'); await pic('03-kind'); console.log('✓ осмотреться без аккаунта и пойти за своей вещью');

  await tap(/^Рисунок/); await sees('Пара линий, и можно дальше'); const box = await page.getByLabel('Лист для рисунка').boundingBox();
  for (const [pen, dx] of [[2, 0], [3, 40], [4, 80]]) { await page.getByRole('radio', { name: `Цвет ${pen}` }).click(); await page.mouse.move(box.x + 60 + dx, box.y + 80); await page.mouse.down(); for (let i = 0; i < 24; i++) await page.mouse.move(box.x + 60 + dx + i * 7, box.y + 80 + i * 11 + Math.sin(i) * 26); await page.mouse.up(); }
  await pic('04-draw'); await tap('Дальше'); await sees('Расскажи о ней'); await page.waitForTimeout(500); await page.reload(); await sees('Расскажи о ней'); console.log('✓ рисунок пальцем, черновик переживает перезапуск');
  await sees('Осталось имя'); await field('Как тебя зовут').fill('Оля'); await field('Имя вещи').fill('Три ветки'); await sees('Осталась пара слов о том, как это сделано'); await field('Как это сделано?').fill('Нарисовано пальцем в очереди за кофе');
  await page.getByRole('radio', { name: 'Помогал ИИ' }).click(); await sees('Осталось честно сказать про ИИ'); await page.getByRole('radio', { name: 'Без ИИ' }).click(); await page.getByRole('checkbox', { name: 'Природа' }).click(); await pic('05-story'); await tap('Дальше');
  await sees('Твой мир из неё'); await page.getByRole('radio', { name: 'Калейдоскоп' }).waitFor(); await pic('06-suit'); await page.getByRole('radio', { name: 'Калейдоскоп' }).click(); await pic('07-suit2'); await tap('Перемешать'); await tap('Это моё'); await sees('Осталось отдать'); await pic('08-mail'); console.log('✓ рассказ и мир из красок рисунка');

  await field('Почта').fill('new@example.com'); await tap('Прислать код'); await field('Код из письма').fill('000000'); await tap('Войти'); await sees('Когда ты родился или родилась?'); await pic('09-consent');
  await field('День').fill('4'); await field('Месяц').fill('5'); await field('Год').fill('2001'); await page.getByRole('switch', { name: 'Принимаю правила и условия' }).click(); await tap('Дальше'); await tap('Отдать'); await at('/wait'); await sees('Твоя вещь у людей'); await pic('10-wait'); console.log('✓ почта, возраст, вещь отдана');
  await page.goto(`${base}/make`); await at('/wait'); console.log('✓ второй раз вещь не просят, пока ждёт первая');

  await be(MATVEY, '/review'); await page.getByRole('radio', { name: /^Новые люди/ }).click(); await sees('Три ветки'); await sees('Нарисовано пальцем в очереди за кофе'); await pic('11-review'); const card = page.getByText('Три ветки').first().locator('xpath=ancestor::*[.//textarea][1]'); await card.locator('textarea').first().fill('Чем рисовалось и что было до этого?'); await card.getByRole('button', { name: 'Спросить ещё' }).click(); await page.waitForTimeout(600);
  await be(FRESH, '/make'); await at('/bring'); await sees('Чем рисовалось и что было до этого?'); await pic('12-again'); assert.equal(await field('Имя вещи').inputValue(), 'Три ветки'); await field('Как это сделано?').fill('Пальцем по стеклу. До этого были три неудачные ёлки'); await tap('Дальше'); await tap('Дальше'); await tap('Отдать'); await at('/wait'); console.log('✓ вопрос модератора и ответ на той же вещи');
  await be(MATVEY, '/review'); await page.getByRole('radio', { name: /^Новые люди/ }).click(); await sees(/три неудачные ёлки/); const two = page.getByText('Три ветки').first().locator('xpath=ancestor::*[.//textarea][1]'); await two.locator('textarea').first().fill('Ёлки тоже неси'); await two.getByRole('button', { name: 'Впустить' }).click(); await page.waitForTimeout(600);
  await be(FRESH, '/wait'); await sees('Тебя впустили'); await sees('Ёлки тоже неси'); await pic('13-in'); await tap('Войти'); await at('/'); await page.goto(`${base}/me`); await sees('Три ветки'); await sees('Оля'); await pic('14-me'); console.log('✓ впустили, вещь на полке');

  await be(null, '/bring'); await tap(/^Слова/); await field('Слова').fill('Дверь подходит сама. Я не звал.'); await tap('Дальше'); await field('Как тебя зовут').fill('Тимур'); await field('Имя вещи').fill('Дверь'); await field('Как это сделано?').fill('Записалось в трамвае, с третьего раза'); await tap('Дальше'); await page.getByRole('radio', { name: 'Печать' }).click(); await pic('15-words'); await page.getByRole('button', { name: 'Закрыть, черновик останется' }).click(); await at('/enter'); await page.getByText('Продолжить свою вещь').waitFor(); console.log('✓ слова тоже дают мир, закрыть можно на любом шаге');
  assert.deepEqual(errors, []);
} catch (e) { await page.screenshot({ path: 'flow-fail.png' }); console.error(`✗ ${page.url()}\n${e.message}\n${errors.join('\n')}`); process.exitCode = 1; } finally { await close(); }
