// Связи двух людей от просьбы до команды и блокировки. Сначала npm run build:web, потом node src/features/ties/flow.mjs [папка для снимков]
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from '../../../scripts/serve.mjs';

const out = process.argv[2] ?? 'shots/ties', id = (k, n) => `00000000-0000-4000-8000-${(k.charCodeAt(0).toString(16) + String(n).padStart(4, '0')).padStart(12, '0')}`; mkdirSync(out, { recursive: true });
const { base, browser, close } = await serve(), ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ru', hasTouch: true }), p = await ctx.newPage(), errors = [];
p.setDefaultTimeout(6000); p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)));
const go = async (path) => { await p.goto(base + path); await p.waitForTimeout(700); }, be = async (n) => { await p.waitForTimeout(400); await go('/page/rules'); await p.evaluate((me) => localStorage.setItem('c1:me', me), id('p', n)); };
const see = (x) => p.getByText(x).last().waitFor(), btn = (name) => p.getByRole('button', { name, exact: true }).last(), no = async (x) => { await p.waitForTimeout(400); if (await p.getByText(x).count()) throw new Error(`видно лишнее: ${x}`); };
let bad = 0, n = 0;
const step = async (name, run) => { n++; try { await run(); console.log(`✓ ${name}`); } catch (e) { bad++; console.log(`✗ ${name}\n   ${e.message.split('\n').slice(0, 3).join('\n   ')}`); } await p.waitForTimeout(300); await p.screenshot({ path: join(out, `${String(n).padStart(2, '0')}.png`), fullPage: false }).catch(() => {}); };
const [matvey, anya, lev, ira] = [1, 3, 4, 5];

await be(matvey);
await step('в «Своих» видно, кто зовёт и кто рядом', async () => { await go('/near'); await see('Ира зовёт в друзья'); await see('Аня зовёт в команду «Кино про дверь»'); await see('Мои люди'); await see(/^друзья, делаете вместе$/); });
await step('согласие в друзья', async () => { await btn('Да, друзья: Ира').click(); await no('Ира зовёт в друзья'); await go('/people'); await see('Ира'); });
await step('друзья и команды в разговорах отдельно', async () => { await go('/talks'); await see('Друзья'); await see('Команды'); await see('Клип на «Гнилушки»'); await see('Остальные'); });
await step('вошёл в команду, комната открылась', async () => { await go('/near'); await btn('Посмотреть: Кино про дверь').click(); await btn('Войти в команду').click(); await btn('Открыть комнату').click(); const f = p.getByRole('textbox', { name: 'Сообщение' }); await f.fill('Я здесь'); await f.press('Enter'); await see('Я здесь'); });
await step('что делаю я, сохраняется', async () => { await btn('Ещё').first().click(); await btn('Кино про дверь').click(); await p.getByRole('textbox', { name: 'Что делаешь ты' }).fill('объём'); await btn('Сохранить').click(); await see('Сохранено'); await see('объём'); });
await step('подписка, и видно её только мне', async () => { await go('/world/ira'); await btn('Вдохновляет меня').click(); await see('Это видишь только ты'); await btn('Кто это для меня').click(); await see('Сказать об этом'); await go('/people?part=inspires'); await see('Ира'); });
await step('кого вдохновляю я: число, а имя только у того, кто сказал', async () => { await go('/people?part=audience'); await see('Вдохновляешь: 2'); await see('Аня'); await no(/^Лев$/); });
await step('хочу вместе: пока не взаимно, другой не узнаёт', async () => { await go('/world/lev'); await btn('Кто это для меня').click(); await p.getByRole('switch', { name: 'Хочу сделать вместе' }).click(); await p.waitForTimeout(400); await no('Совпало'); await be(lev); await go('/news'); await no('Совпало'); await go('/world/matvey'); await btn('Кто это для меня').click(); await p.getByRole('switch', { name: 'Хочу сделать вместе' }).click(); await see('Совпало: хотите сделать вместе'); });
await step('первый узнал, что совпало', async () => { await be(matvey); await go('/news'); await see('Совпало: Лев'); await go('/people?part=together'); await see('Лев'); });
await step('своя команда сразу с человеком', async () => { await go('/world/ira'); await btn('Кто это для меня').click(); await btn('Позвать в команду').click(); await p.getByRole('textbox', { name: 'Что делаете' }).fill('Живые грибы'); await btn('Собрать').click(); await see('Живые грибы'); await see('Позвали, ждём'); });
await step('отказ убирает приглашение', async () => { await be(ira); await go('/near'); await btn('Посмотреть: Живые грибы').click(); await btn('Не сейчас').click(); await see('Мои люди'); await no('Живые грибы'); });
await step('блокировка рвёт дружбу', async () => { await go(`/block?id=${id('p', matvey)}`); await btn('Заблокировать').click(); await p.waitForTimeout(600); await go('/people'); await no('Матвей'); await be(matvey); await go('/people'); await no('Ира'); });
await step('кнопка под чужой вещью есть, под своей нет', async () => { await go(`/thing/${id('t', 9)}`); await btn('Вдохновляет тебя').waitFor(); await be(anya); await go(`/thing/${id('t', 9)}`); await no('Вдохновляет'); });
if (errors.length) { bad++; console.log(`✗ ошибки в консоли\n   ${[...new Set(errors)].join('\n   ')}`); }
await close(); process.exit(bad ? 1 : 0);
