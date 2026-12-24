import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { card, errors, openWindow, shots, sound, startServer, type TestServer } from './harness.ts';

test.describe.configure({ mode: 'serial' });

let server: TestServer;
let asya: Page;
let lev: Page;

test.beforeAll(async ({ browser }) => {
  server = await startServer();
  [asya, lev] = await Promise.all([openWindow(browser, server, 'Ася'), openWindow(browser, server, 'Лев')]);
});
test.afterAll(async () => {
  await Promise.all([asya?.context().close(), lev?.context().close()]);
  await server?.stop();
  expect(errors).toEqual([]);
});

test('A2: окна независимы, текст переживает обновление', async () => {
  await expect(asya.getByRole('heading', { name: 'Лев' })).toBeVisible();
  await expect(lev.getByRole('heading', { name: 'Ася' })).toBeVisible();
  await expect(lev.getByRole('article')).toHaveCount(2);
  expect(await lev.evaluate(() => (globalThis as any).everPlayed()), 'звук не стартует сам').toBe(0);
  await lev.screenshot({ path: join(shots, '1-room.png'), fullPage: true });

  await asya.getByRole('button', { name: 'Поделиться' }).click();
  await asya.getByRole('button', { name: 'Текст' }).click();
  await asya.getByLabel('Мысль, наблюдение, отрывок').fill('Снег сегодня идёт вбок\n<b>не жирный</b>');
  await asya.getByRole('button', { name: 'Отправить' }).click();
  await expect(asya.getByRole('dialog')).toHaveCount(0);
  const text = lev.getByRole('article', { name: 'Момент: Ася' });
  await expect(text).toContainText('<b>не жирный</b>');
  await Promise.all([asya.reload(), lev.reload()]);
  await expect(asya.getByRole('heading', { name: 'Лев' })).toBeVisible();
  await expect(asya.getByRole('article', { name: 'Момент: Ася' })).toContainText('Ты');
  await expect(text).toContainText('Снег сегодня идёт вбок');
});

test('обновления не сбрасывают начатый ответ и плеер', async () => {
  const door = card(lev, 'За дверью');
  await door.getByRole('button', { name: 'Ответить' }).click();
  await door.getByLabel('Ответ').fill('Начал писать');
  await door.getByRole('button', { name: 'Слушать: За дверью' }).click();
  await lev.waitForTimeout(4800);
  await expect(door.getByLabel('Ответ')).toHaveValue('Начал писать');
  expect((await sound(lev))[0]).toBeGreaterThan(4);
  await door.getByRole('button', { name: 'Отправить' }).click();
  await expect(card(asya, 'За дверью').getByText('Начал писать')).toBeVisible();
});

test('A6: Мира не видит ветку даже по прямой ссылке', async ({ browser }) => {
  await expect.poll(async () => { await lev.goto('/#m/door'); return card(lev, 'За дверью').isVisible(); }).toBe(true);
  const mira = await openWindow(browser, server, 'Мира', '/#m/door');
  await expect(mira.getByText('У тебя пока нет комнат.')).toBeVisible();
  await expect(mira.getByRole('article')).toHaveCount(0);
  await expect(mira.locator('body')).not.toContainText('дверь');
  // Смена участника в том же окне не оставляет чужих данных.
  await mira.getByRole('button', { name: 'Ася', exact: true }).click();
  await expect(card(mira, 'За дверью')).toBeVisible();
  await mira.getByRole('button', { name: 'Мира', exact: true }).click();
  await expect(mira.getByRole('article')).toHaveCount(0);
  await expect(asya.getByRole('heading', { name: 'Лев' })).toBeVisible();
  await mira.context().close();
});
