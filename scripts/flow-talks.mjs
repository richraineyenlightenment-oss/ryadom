// Пройти переписку в собранной веб-версии: очередь без сети, перезапуск, фото, пометка, правка, согласие двоих.
// npm run build:web && node scripts/flow-talks.mjs [папка для снимков]
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from './serve.mjs';

const out = process.argv[2] ?? 'shots/talks', id = (k, n) => `00000000-0000-4000-8000-${(k.charCodeAt(0).toString(16) + String(n).padStart(4, '0')).padStart(12, '0')}`;
mkdirSync(out, { recursive: true });
const { base, browser, close } = await serve(), context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, locale: 'ru', permissions: ['clipboard-read', 'clipboard-write'] }), page = await context.newPage(), errors = [];
page.setDefaultTimeout(8000);
page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED/.test(m.text()) && errors.push(m.text().slice(0, 300)));
let bad = 0, n = 0;
const step = async (name, run) => { n++; try { await run(); if (await page.getByText('Не ушло').count()) throw new Error('сообщение не ушло'); console.log(`✓ ${name}`); } catch (e) { bad++; console.log(`✗ ${name}\n   ${e.message.split('\n').slice(0, 3).join('\n   ')}`); } await page.screenshot({ path: join(out, `${String(n).padStart(2, '0')}.png`) }).catch(() => {}); };
const go = async (path) => { await page.goto(base + path); await page.waitForTimeout(700); }, be = async (who) => { await page.waitForTimeout(400); await go('/page/rules'); await page.waitForTimeout(300); await page.evaluate((me) => localStorage.setItem('c1:me', me), id('p', who)); };
const see = (text) => page.getByText(text, { exact: false }).last().waitFor(), field = () => page.getByRole('textbox', { name: 'Сообщение' }), btn = (name) => page.getByRole('button', { name, exact: true }).last(), talk = `/talk/${id('k', 1)}`;
const gone = async (text) => { await page.waitForTimeout(400); if (await page.getByText(text).count()) throw new Error(`видно лишнее: ${text}`); };
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==', 'base64');

await be(1); await go(talk);
await step('сообщение видно сразу', async () => { await field().fill('Проба связи'); await field().press('Enter'); await see('Проба связи'); });
await step('без сети ждёт и переживает закрытие', async () => {
  await context.setOffline(true); await field().fill('Из метро'); await btn('Отправить').click(); await see('ждёт связи');
  await context.setOffline(false); await see('Из метро'); await page.getByText('ждёт связи').waitFor({ state: 'detached', timeout: 15_000 }); await page.waitForTimeout(500);
  await go(talk); await see('Из метро'); await see('Проба связи'); if ((await page.getByText('Из метро').count()) !== 1) throw new Error('сообщение задвоилось');
});
await step('недописанное не пропадает', async () => { await field().fill('черновик'); await page.waitForTimeout(300); await go(talk); if ((await field().inputValue()) !== 'черновик') throw new Error('черновик пропал'); await field().fill(''); });
await step('фото уходит', async () => { const wait = page.waitForEvent('filechooser'); await btn('Добавить').click(); await btn('Фото').click(); await (await wait).setFiles({ name: 'проба.png', mimeType: 'image/png', buffer: png }); await page.getByRole('button', { name: 'Фото. проба.png' }).waitFor(); await page.waitForTimeout(600); });
await step('пометка на присланном фото', async () => {
  await page.getByRole('button', { name: 'Фото. проба.png' }).click(); const pic = page.getByRole('img', { name: /проба\.png\./ }); await pic.waitFor(); const b = await pic.boundingBox(); await page.mouse.click(b.x + b.width * 0.75, b.y + b.height * 0.25);
  const say = page.getByRole('textbox', { name: 'Что здесь?' }); await say.fill('Вот этот угол'); await say.press('Enter'); await page.waitForTimeout(500); await btn('Закрыть').click(); await see('Точка на фото'); await see('Вот этот угол');
  const kept = await page.evaluate(() => { const k = Object.keys(localStorage).find((x) => x.startsWith('c1:db-')); return JSON.parse(localStorage[k]).messages.at(-1).anchor; }); if (Math.abs(kept.x - 0.75) > 0.02 || Math.abs(kept.y - 0.25) > 0.02) throw new Error(`точка не там: ${JSON.stringify(kept)}`);
});
await step('пометка на секунде трека', async () => {
  await page.getByRole('button', { name: /^Гнилушки\. Поставить пометку/ }).click(); await btn('Слушать').click(); await btn('Пауза').waitFor(); await page.waitForTimeout(1500); await page.getByRole('button', { name: /^Сказать про 0:0[1-9]/ }).click();
  const say = page.getByRole('textbox', { name: /^На 0:0/ }); await say.fill('Тут тише'); await say.press('Enter'); await see('Тут тише'); await btn('Закрыть').click(); await see('Тут тише');
});
await step('ответить, изменить, убрать', async () => {
  await page.getByText('Проба связи').click(); await btn('Ответить').click(); await see('Ответ: Ты'); await field().fill('Сам себе'); await field().press('Enter'); await see('Сам себе');
  await page.getByText('Сам себе').click(); await btn('Изменить').click(); await field().fill('Сам себе, точнее'); await field().press('Enter'); await see('изменено');
  await page.getByText('Сам себе, точнее').click(); await btn('Убрать у всех').click(); await see('Сообщение убрано'); await gone('Сам себе, точнее');
});
await step('честно о защите', async () => { await btn('Кто это видит').first().click(); await see('работает без сервера'); await btn('Понятно').click(); });
let fresh;
await step('написать незнакомому можно один раз', async () => {
  await go(`/talk/new?thing=${id('t', 13)}`); await see('Одно сообщение'); if (await btn('Добавить').count()) throw new Error('файл до согласия'); await field().fill('Можно оживлю гриб?'); await field().press('Enter'); await see('Ждём согласия'); await see('Можно оживлю гриб?'); fresh = new URL(page.url()).pathname; if (await field().count()) throw new Error('можно писать дальше');
});
await step('согласие открывает разговор', async () => { await be(5); await go('/talks'); await see('Матвей хочет поговорить'); await page.getByText('Матвей хочет поговорить').click(); await btn('Открыть разговор').click(); await field().fill('Давай'); await field().press('Enter'); await see('Давай'); });
await step('закрыть и открыть может тот, кто закрыл', async () => { await btn('Ещё').first().click(); await btn('Закрыть разговор').click(); await see('Ты закрыл этот разговор'); await be(1); await go(fresh); await see('не готов разговаривать'); await be(5); await go(fresh); await btn('Открыть снова').click(); await field().waitFor(); });
await step('в круге видны имена', async () => { await be(2); await go(`/talk/${id('l', 101)}`); await see('Ира'); });
if (errors.length) { bad++; console.log(`✗ ошибки в консоли\n   ${[...new Set(errors)].join('\n   ')}`); }
await close(); process.exit(bad ? 1 : 0);
