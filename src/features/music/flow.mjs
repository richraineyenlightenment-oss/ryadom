// Путь слушателя по собранной веб-версии: node src/features/music/flow.mjs [папка для снимков]
// Chromium из Playwright не знает AAC, поэтому m4a на лету переводим в wav (нужен ffmpeg). Ответ iTunes подменён образцом: сеть тут не проверяется.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from '../../../scripts/serve.mjs';

const out = process.argv[2], skin = process.argv[3], { base, browser, close } = await serve(), id = (k, n) => `00000000-0000-4000-8000-${(k.charCodeAt(0).toString(16) + String(n).padStart(4, '0')).padStart(12, '0')}`;
if (out) mkdirSync(out, { recursive: true });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ru' }), page = await context.newPage(), errors = [];
page.setDefaultTimeout(8000); page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)));
const tone = (d) => execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', `sine=330:d=${d}`, '-f', 'wav', '-'], { maxBuffer: 1e8 });
// Отвечаем кусками: без этого Chromium не умеет перематывать.
const sound = (r, body) => { const m = /bytes=(\d+)-(\d*)/.exec(r.request().headers().range ?? ''), a = m ? Number(m[1]) : 0, b = m && m[2] ? Number(m[2]) : body.length - 1; return r.fulfill({ status: m ? 206 : 200, body: body.subarray(a, b + 1), headers: { 'content-type': 'audio/wav', 'accept-ranges': 'bytes', 'access-control-allow-origin': '*', ...(m ? { 'content-range': `bytes ${a}-${b}/${body.length}` } : {}) } }); };
await context.route(/\.m4a/, async (r) => sound(r, execFileSync('ffmpeg', ['-v', 'error', '-i', join(import.meta.dirname, '../../../dist', decodeURIComponent(new URL(r.request().url()).pathname)), '-f', 'wav', '-'], { maxBuffer: 1e8 })));
await context.route('https://itunes.apple.com/**', (r) => r.fulfill({ json: { results: [{ kind: 'song', trackId: 1650328610, trackName: 'Time', artistName: 'ONUKA', previewUrl: 'https://audio-ssl.itunes.apple.com/x.m4p' }] }, headers: { 'access-control-allow-origin': '*' } }));
await context.route('https://audio-ssl.itunes.apple.com/**', (r) => sound(r, tone(30)));
// Настоящий элемент Audio: сколько их играет и на какой секунде.
await context.addInitScript(([me, skin]) => {
  localStorage.setItem('c1:me', me); if (skin) localStorage.setItem('c1:mood', JSON.stringify({ state: { skin, immune: false, marks: {} }, version: 0 }));
  const A = window.Audio; window.heard = []; window.Audio = function (src) { const a = new A(src); window.heard.push(a); return a; };
}, [id('p', 1), skin]);
const now = () => page.evaluate(() => { const on = window.heard.filter((a) => !a.paused); return { n: on.length, t: on[0]?.currentTime ?? 0, d: on[0]?.duration ?? 0 }; });
const until = async (what, test) => { for (let i = 0; i < 100; i++) { const s = await now(); if (test(s)) return s; await page.waitForTimeout(100); } throw new Error(`${what}: ${JSON.stringify(await now())}`); };
const shot = async (name) => { if (out) { await page.waitForTimeout(500); await page.screenshot({ path: join(out, `${name}.png`) }); } };
const btn = (name) => page.getByRole('button', { name }).filter({ visible: true });
const ok = (s) => console.log(`✓ ${s}`);
try {
  await page.goto(`${base}/thing/${id('t', 11)}`);
  await btn(/^Играть\. Гул/).first().click(); let a = await until('играет', (s) => s.n === 1 && s.t > 0.3); ok('трек включается из вещи'); await shot('1-thing');
  await page.getByRole('radio', { name: 'Лифт стоит' }).click(); const b = await until('версия', (s) => s.n === 1 && s.t > 0.3); assert.ok(b.t >= a.t - 0.3, 'версия продолжает с той же секунды'); ok('версия меняется на той же секунде');
  for (const v of ['Лифт поехал', 'Лифт стоит', 'Лифт поехал', 'Лифт стоит']) await page.getByRole('radio', { name: v }).click(); await until('быстрые касания', (s) => s.n === 1 && s.t > 0.5); ok('быстрые касания версий не глушат звук');
  await page.getByRole('radio', { name: 'Лифт поехал' }).click(); await until('версия назад', (s) => s.n === 1 && s.t > 0.5);
  await btn(/^Слушать с 0:23$/).click(); await until('пометка', (s) => s.n === 1 && s.t >= 23); ok('отклик включает свою секунду');
  await btn(/^Слушать с 0:14$/).click(); await until('отрезок', (s) => s.n === 1 && s.t >= 14 && s.t < 16); await until('конец отрезка', (s) => s.n === 0); ok('отрезок сам кончается'); await btn(/^Слушать с 0:23$/).click(); await until('дальше', (s) => s.n === 1 && s.t >= 23);
  await btn('Откликнуться').click(); await page.getByRole('radio', { name: 'Сильное место' }).click(); await page.getByRole('radio', { name: 'В треке' }).click(); await btn(/^Начать с 0:2/).click(); await page.waitForTimeout(1500); await btn(/^Закончить на 0:2/).click();
  await page.getByLabel('Что ты здесь видишь или слышишь?').fill('Тут бы тише'); await btn('Отправить').click(); await btn('Откликнуться').waitFor(); await page.getByText('Тут бы тише').waitFor(); ok('отклик на отрезок ставится'); await shot('2-notes');
  await page.getByRole('button', { name: 'На главный' }).filter({ visible: true }).last().click(); await page.waitForTimeout(500); await page.getByRole('tab', { name: 'Карта' }).filter({ visible: true }).click(); await page.getByTestId('map').getByRole('button', { name: /^Люди\./ }).click(); const c = await now(); await page.waitForTimeout(700); const d = await now(); assert.equal(d.n, 1); assert.ok(d.t > c.t); ok('переходы не обрывают звук'); await shot('3-tabs');
  await btn(/^Открыть плеер/).click(); await page.getByText('Дальше будет').count(); await shot('4-listen');
  // Пометка была с 23-й секунды из 32: на медленной машине звук мог уже доиграть.
  if (!(await now()).n) await btn(/^Играть/).first().click();
  await page.getByRole('slider').or(page.getByLabel(/^Дорожка/)).filter({ visible: true }).first().click({ position: { x: 150, y: 30 } }); await until('перемотка', (s) => s.t > 10 && s.t < 20); ok('перемотка касанием');
  await btn(/^Пауза/).first().click(); await until('пауза', (s) => s.n === 0); await btn(/^Играть/).first().click(); await until('снова', (s) => s.n === 1 && s.t > 10); ok('пауза и продолжение с места');
  await page.goto(`${base}/world/mykyta`); await btn(/^Играть\. Гнилушки/).click(); await until('бит', (s) => s.n === 1 && s.d > 0 && s.t > 0.2); await page.evaluate(() => { const a = window.heard.find((x) => !x.paused); a.currentTime = a.duration - 0.3; }); await until('конец', (s) => s.n === 0); await btn(/^Играть/).first().click(); await until('сначала', (s) => s.n === 1 && s.t < 2); ok('в конце останавливается и играет заново'); await shot('5-world');
  await page.goto(`${base}/world/anya`); await btn('Играть. Time').click(); await until('отрывок', (s) => s.n === 1 && s.d > 29); await page.getByText('Слушать в Apple Music').first().waitFor(); assert.ok(await page.getByText('provided courtesy of iTunes').count()); ok('чужая песня: отрывок, кнопка и подпись'); await page.getByText('Слушать в Apple Music').first().scrollIntoViewIfNeeded(); await shot('6-song');
  await page.goto(`${base}/me`); await page.getByRole('radio', { name: 'Сохранённое' }).click(); await btn('Добавить песню').click(); await page.getByLabel('Название или ссылка').fill('слушай https://open.spotify.com/intl-uk/track/4cOdK2wGLETKBW3PvgPWqT?si=1'); await btn('Найти').click(); await page.getByLabel('Название песни').fill('Проверка'); await page.getByLabel('За что любишь').fill('за припев'); await shot('7-add'); await btn('Поставить на полку').click(); await page.getByText('Слушать в Spotify').waitFor(); assert.equal(await btn('Играть. Проверка').count(), 0); ok('песня по ссылке Spotify без отрывка'); await shot('8-me');
  await btn('Добавить песню').click(); await page.getByLabel('Название или ссылка').fill('onuka time'); await btn('Найти').click(); await btn(/^Time\. ONUKA/).click(); await btn('Поставить на полку').click(); await page.getByText('Слушать в Apple Music').waitFor(); ok('песня по названию');
  // Очередь из сохранённого: конец трека включает следующий.
  for (const n of [1, 11]) { await page.goto(`${base}/thing/${id('t', n)}`); await page.getByLabel('Сохранить себе').click(); await page.locator('[aria-label="Сохранить себе"][aria-selected="true"]').waitFor(); await page.waitForTimeout(400); }
  await page.goto(`${base}/me`); await page.getByRole('radio', { name: 'Сохранённое' }).click(); await btn('Слушать подряд').click(); const one = await until('подряд', (s) => s.n === 1 && s.t > 0.2); await page.evaluate(() => { const a = window.heard.find((x) => !x.paused); a.currentTime = a.duration - 0.3; }); await until('следующий', (s) => s.n === 1 && Math.abs(s.d - one.d) > 5 && s.t > 0.2 && s.t < 4); ok('после конца играет следующий');
  await btn(/^Открыть плеер/).click(); await page.waitForURL('**/listen'); assert.ok(await page.getByRole('button', { name: 'Дальше', exact: true }).filter({ visible: true }).isDisabled()); await btn('Назад').last().click(); await btn('Назад').last().click(); await until('прошлый', (s) => s.n === 1 && Math.abs(s.d - one.d) < 0.1); await page.getByText('Дальше будет').waitFor(); await shot('10-queue'); ok('назад и список дальше');
  // Автор добавляет версию.
  await page.evaluate((me) => localStorage.setItem('c1:me', me), id('p', 4)); await context.addInitScript((me) => localStorage.setItem('c1:me', me), id('p', 4));
  await page.goto(`${base}/thing/${id('t', 11)}`); const chooser = page.waitForEvent('filechooser'); await btn('Новая версия').click(); await (await chooser).setFiles({ name: 'ночь.wav', mimeType: 'audio/wav', buffer: tone(7) });
  await page.getByText('ночь.wav').waitFor(); assert.ok(await btn('Добавить').isDisabled(), 'без согласия нельзя'); await page.getByRole('switch', { name: /Это моё/ }).click(); await page.getByLabel('Что изменилось').fill('Ночью'); await btn('Добавить').click(); await page.getByRole('radio', { name: 'Ночью' }).waitFor(); await btn(/^Играть\. Гул/).first().click(); await until('своя версия', (s) => s.n === 1 && Math.abs(s.d - 7) < 0.1); ok('автор кладёт версию, только подтвердив, что она его'); await shot('9-owner');
  await btn('Убрать эту версию').click(); await btn('Точно убрать?').click(); await page.getByRole('radio', { name: 'Ночью' }).waitFor({ state: 'detached' }); ok('версию можно убрать');
  assert.deepEqual(errors, []);
} catch (e) { await page.screenshot({ path: join(out ?? '.', 'fail.png') }); console.error(`✗ ${page.url()}\n${e.message}\n${errors.join('\n')}`); process.exitCode = 1; } finally { await close(); }
