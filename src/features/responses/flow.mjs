// Отклики глазами трёх людей. Сначала npm run build:web, потом node src/features/responses/flow.mjs [папка для снимков]. Звук проверяет src/features/music/flow.mjs.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from '../../../scripts/serve.mjs';

const out = process.argv[2] ?? 'shots/responses', id = (k, n) => `00000000-0000-4000-8000-${(k.charCodeAt(0).toString(16) + String(n).padStart(4, '0')).padStart(12, '0')}`; mkdirSync(out, { recursive: true });
const { base, browser, close } = await serve(), ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ru', hasTouch: true, isMobile: true }), p = await ctx.newPage(), errors = [];
p.setDefaultTimeout(6000); p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)));
const go = async (path) => { await p.goto(base + path); await p.waitForTimeout(700); }, be = async (n) => { await p.waitForTimeout(400); await go('/page/rules'); await p.evaluate((me) => localStorage.setItem('c1:me', me), id('p', n)); };
const see = (x) => p.getByText(x).last().waitFor(), btn = (name) => p.getByRole('button', { name, exact: true }).last(), radio = (name) => p.getByRole('radio', { name, exact: true }).last(), no = async (x) => { await p.waitForTimeout(500); if (await p.getByText(x).count()) throw new Error(`видно лишнее: ${x}`); };
const body = () => p.getByLabel('Что ты чувствуешь, видишь или слышишь?'), off = async (b) => { if (!(await b.isDisabled())) throw new Error('кнопка не должна работать'); };
let bad = 0, n = 0;
const step = async (name, run) => { n++; try { await run(); console.log(`✓ ${name}`); } catch (e) { bad++; console.log(`✗ ${name}\n   ${e.message.split('\n').slice(0, 3).join('\n   ')}`); } await p.waitForTimeout(300); await p.screenshot({ path: join(out, `${String(n).padStart(2, '0')}.png`) }).catch(() => {}); };
const [matvey, mykyta, anya, lev, ira] = [1, 2, 3, 4, 5], probe = `/thing/${id('r', 101)}`, poem = `/thing/${id('r', 102)}`, jacket = `/thing/${id('t', 2)}`, dusk = `/thing/${id('t', 7)}`;

await be(matvey);
await step('никаких видов отклика, хватает слов, без слов не уйдёт', async () => { await go(poem); await see('Автор отвечает на отклики'); await btn('Откликнуться').click(); await off(btn('Отправить')); await no(/Слабое место|Сильное место|О чём отклик/); await body().fill('Последняя строка звучит раньше времени'); await p.getByRole('switch', { name: /^Только автору/ }).click(); });
await step('выделил строки', async () => { await radio('В тексте').click(); await btn('Утром включили свет.').click(); await btn('Батареи молчат.').click(); if ((await p.locator('[aria-pressed="true"]').count()) !== 2) throw new Error('выделено не две строки'); await btn('Отправить').click(); await see('Видит только автор'); });
await step('третий закрытого не видит', async () => { await be(lev); await go(poem); await see('Чайник тут как у всех, мимо него проходишь'); await no('Последняя строка звучит раньше времени'); });
await step('автор соглашается и отвечает', async () => { await be(anya); await go(poem); await see('Только тебе. Другие не видят ни отклика, ни твоего ответа'); await btn('Да, реально').click(); await btn('Снять «да, реально»').waitFor(); await btn('Ответить').click(); await p.getByLabel('Твой ответ').fill('Переставлю её в конец'); await btn('Ответить').click(); await see('Переставлю её в конец'); await see('Только тебе. Другие не видят ни отклика, ни твоего ответа'); });
await step('ответ и согласие отклик не открыли', async () => { await be(lev); await go(poem); await see('Чайник тут как у всех, мимо него проходишь'); await no('Последняя строка звучит раньше времени'); await no('Переставлю её в конец'); });
await step('автор показывает всем', async () => { await be(anya); await go(poem); await btn('Показать всем').click(); await see('Ты показываешь это всем'); });
await step('теперь видят все', async () => { await be(lev); await go(poem); await see('Последняя строка звучит раньше времени'); });
await step('написавший узнал, у него есть «помогли»', async () => { await be(matvey); await go('/news'); await see('Аня: да, реально'); await see('Переставлю её в конец'); await go(poem); await see('Автор показал это всем'); await go('/world/matvey'); await see('Отклики помогли 1 раз'); await go('/world/sonya'); await no(/^Отклики помогли/); });
await step('круг на фото', async () => {
  await go(jacket); await btn('Откликнуться').click(); await radio('На фото').click(); await see('Нажми на место'); const pic = p.getByRole('img', { name: 'Пиджак' }).last(); await pic.scrollIntoViewIfNeeded(); await p.waitForTimeout(500); const b = await pic.boundingBox(); await p.touchscreen.tap(b.x + b.width * 0.4, b.y + b.height * 0.3);
  await btn('Больше').click(); await btn('Больше').click(); await body().fill('Воротник держит весь пиджак'); await p.screenshot({ path: join(out, 'krug.png') }); await btn('Отправить').click(); await see('Воротник держит весь пиджак'); await btn('Показать место на фото').click(); await btn('Спрятать фото').waitFor();
});
await step('точка на самой вещи открывает форму', async () => { await be(ira); await go(jacket); await btn('Рассмотреть и поставить точку').click(); await p.waitForTimeout(600); const b = await p.getByRole('img', { name: 'Пиджак' }).first().boundingBox(); await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await body().waitFor(); await btn('Убрать место').waitFor(); });
await step('«просто делюсь»: спокойная строка и ни одной формы', async () => { await go(dusk); await see('Автор просто делится'); await no('Откликнуться'); await no('поставить точку'); });
await step('автор закрыл отклики, посторонний их не видит', async () => { await be(anya); await go(`/make?id=${id('r', 102)}`); await radio('Просто делюсь').click(); await btn('Сохранить').click(); await go(poem); await see('Ты просто делишься'); await see('Последняя строка звучит раньше времени'); await be(ira); await go(poem); await see('Автор просто делится'); await no('Последняя строка звучит раньше времени'); });
await step('тестер видит сторону автора', async () => { await be(matvey); await go(probe); await see('Звучит как инструкция'); await btn('Да, реально').first().waitFor(); await no('Откликнуться'); });
await step('без входа отклики не видны', async () => { await go('/page/rules'); await p.evaluate(() => localStorage.removeItem('c1:me')); await go(probe); await see('Отклики видны тем, кто вошёл.'); });
if (errors.length) { bad++; console.log(`✗ ошибки в консоли\n   ${[...new Set(errors)].join('\n   ')}`); }
await close(); process.exit(bad ? 1 : 0);
