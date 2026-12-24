// Путь безопасности по собранному приложению: согласие, жалоба, решение, блокировка, архив, пауза, удаление аккаунта.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { serve } from './serve.mjs';

const { base, browser, close } = await serve(), context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ru', acceptDownloads: true }), page = await context.newPage();
page.setDefaultTimeout(8000); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
const id = (k, n) => `00000000-0000-4000-8000-${(k.charCodeAt(0).toString(16) + String(n).padStart(4, '0')).padStart(12, '0')}`;
const go = async (p) => { await page.waitForTimeout(350); await page.goto(base + p); }, tap = (t) => page.getByRole('button', { name: t, exact: true }).last().click(), sees = (t) => page.getByText(t).last().waitFor();
const be = async (n) => { await page.waitForTimeout(350); await page.evaluate((me) => localStorage.setItem('c1:me', me), id('p', n)); await page.reload(); };
mkdirSync('shots', { recursive: true });
try {
  await go('/rules'); await sees('Чего здесь нельзя'); await go('/delete'); await sees('Что храним'); console.log('✓ правила и удаление открыты без входа');
  await be(1);
  await go(`/report?kind=thing&id=${id('t', 8)}`); await page.getByRole('radio', { name: 'Может выдать военных или чьё-то место' }).click(); await tap('Отправить'); await sees('Спасибо'); await sees('никто не видит');
  await be(5); await go(`/thing/${id('t', 8)}`); await sees('Этой вещи здесь нет'); console.log('✓ срочная жалоба прячет вещь');
  await be(2); await go('/review'); await page.getByRole('radio', { name: /^Жалобы/ }).click(); await sees('Уже скрыто');
  await tap('Решить'); await page.waitForTimeout(500); await go('/review'); await page.getByRole('radio', { name: 'Журнал' }).click(); await sees('Оставить:'); console.log('✓ модератор решил, журнал записан');
  await be(1); await go(`/block?id=${id('p', 5)}`); await tap('Заблокировать'); await sees('Заблокировано'); await go('/world/ira'); await sees('Этого мира здесь нет');
  await go('/settings/blocked'); await page.getByRole('button', { name: /Разблокировать/ }).click(); await sees('Здесь пусто'); await go('/world/ira'); await sees('Нашивка'); console.log('✓ блокировка и обратно');
  await be(2); await go('/settings/take'); await tap('Собрать архив'); await sees('Архив готов'); const [file] = await Promise.all([page.waitForEvent('download'), tap('Сохранить архив')]); const zip = readFileSync(await file.path()); assert.equal(zip.readUInt32LE(0), 0x04034b50); assert.ok(zip.includes('data.json') && zip.length > 50_000, `архив ${zip.length}`); assert.equal(await page.getByText('Не удалось забрать').count(), 0); console.log(`✓ архив ${Math.round(zip.length / 1024)} КБ`);
  // Пауза: Лев жалуется на Иру, Микита ставит паузу, Ира видит объяснение и обжалует.
  await be(4); await go(`/report?kind=person&id=${id('p', 5)}`); await page.getByRole('radio', { name: 'Другое' }).click(); await tap('Отправить'); await sees('Спасибо');
  await be(2); await go('/review'); await page.getByRole('radio', { name: /^Жалобы/ }).click(); const card = page.getByRole('radio', { name: 'Пауза 7 дней' }).last(); await card.click(); await page.getByLabel('Что именно не так').last().fill('Проверка паузы'); await page.getByRole('button', { name: 'Решить' }).last().click(); await page.waitForTimeout(500);
  await be(5); await go('/'); await sees('Проверка паузы'); await page.screenshot({ path: 'shots/pause.png' }); await tap('Обжаловать'); await page.getByLabel(/Почему ты не соглас/).fill('Это ошибка'); await tap('Отправить'); await sees('Посмотрит другой человек');
  await be(1); await go('/review'); await page.getByRole('radio', { name: /^Обжалования/ }).click(); await page.getByLabel('Ответ человеку').last().fill('Вернули'); await tap('Вернуть'); await page.waitForTimeout(500); await be(5); await go('/news'); await sees('решение отменено'); console.log('✓ пауза, обжалование, возврат');
  await be(2); await go('/settings/leave'); await tap('Удалить навсегда'); await sees('Введи его'); await page.getByLabel('Код из письма').fill('111111'); await tap('Удалить навсегда'); await sees('Код не подошёл'); await page.getByLabel('Код из письма').fill('000000'); await tap('Удалить навсегда'); await page.waitForURL(`${base}/enter`);
  await go('/world/mykyta'); await sees('Этого мира здесь нет'); console.log('✓ аккаунт удалён только с верным кодом');
  assert.deepEqual(errors, []);
} catch (e) { await page.screenshot({ path: 'flow-fail.png' }); console.error(`✗ ${page.url()}\n${e.message}\n${errors.join('\n')}`); process.exitCode = 1; } finally { await close(); }
