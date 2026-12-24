import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { attach, card, errors, noSideScroll, openWindow, position, shots, sound, startServer, type TestServer } from './harness.ts';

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

test('метка 0:06 начинает с 0:04', async () => {
  await card(lev, 'За дверью').getByRole('button', { name: /^Метка 0:06/ }).click();
  await expect.poll(async () => (await sound(lev)).length).toBe(1);
  const [at] = await sound(lev);
  expect(at).toBeGreaterThanOrEqual(3.95);
  expect(at).toBeLessThan(5);
  await card(lev, 'За дверью').getByRole('button', { name: /^Пауза/ }).click();
  expect(await sound(lev)).toEqual([]);
});

test('A8: обрыв после записи не теряет черновик и не создаёт дубль', async () => {
  await card(lev, 'За дверью').getByRole('button', { name: 'Показать вариант' }).click();
  await attach(lev, '02-try.wav');
  await expect(lev.getByRole('dialog').getByText('Метка на 6,0 с')).toBeVisible();
  await lev.getByLabel('Подпись, если нужна').fill('Убрал секунду перед ударом');
  await lev.screenshot({ path: join(shots, '2-composer.png') });
  await noSideScroll(lev);
  await asya.evaluate(() => window.dispatchEvent(new Event('focus')));
  await asya.waitForLoadState('networkidle');
  await expect(asya.getByRole('region', { name: 'Вариант: Лев' })).toHaveCount(0);

  const keys: string[] = [];
  await lev.route('**/replies', async (route) => {
    keys.push(route.request().headers()['idempotency-key']!);
    if (keys.length === 1) { await route.fetch(); await route.abort('connectionreset'); } else await route.continue();
  });
  await lev.getByRole('button', { name: 'Отправить' }).click();
  await expect(lev.getByRole('alert')).toContainText('Черновик остался здесь');
  await expect(lev.getByLabel('Подпись, если нужна')).toHaveValue('Убрал секунду перед ударом');
  await lev.getByRole('button', { name: 'Отправить ещё раз' }).click();
  await expect(lev.getByRole('dialog')).toHaveCount(0);
  await lev.unroute('**/replies');
  expect(keys[1]).toBe(keys[0]);
  await expect(lev.getByRole('region', { name: 'Вариант: Лев' })).toHaveCount(1);
  await expect(asya.getByRole('button', { name: /Лев: новый вариант/ })).toHaveCount(1);
});

test('A3, A4: Ася сравнивает и показывает итог, Лев видит одно событие', async () => {
  await asya.getByRole('button', { name: /Лев: новый вариант/ }).click();
  const variant = asya.getByRole('region', { name: 'Вариант: Лев' });
  await expect(variant).toBeInViewport();

  // На паузе переключение сохраняет место и не включает звук.
  await variant.getByRole('slider').fill('5000');
  await variant.getByRole('button', { name: /^Исходник Ася/ }).click();
  await asya.waitForTimeout(400);
  expect(await sound(asya)).toEqual([]);
  expect(await position(variant)).toBe(5000);

  // Во время игры — тоже место, и звучит один источник.
  await variant.getByRole('button', { name: 'Повторить с 0:04' }).click();
  await expect.poll(async () => (await sound(asya)).length).toBe(1);
  await asya.waitForTimeout(600);
  const drift = await asya.evaluate(async () => {
    const read = () => (globalThis as any).sound() as number[];
    const tab = [...document.querySelectorAll<HTMLButtonElement>('.tabs button')].find((b) => b.textContent!.startsWith('Вариант'))!;
    const before = read()[0]!;
    const start = performance.now();
    tab.click();
    let most = 0;
    while (performance.now() - start < 700) { most = Math.max(most, read().length); await new Promise((r) => setTimeout(r, 10)); }
    return { drift: before + (performance.now() - start) / 1000 - read()[0]!, most };
  });
  console.log('Смещение при переключении, с:', drift.drift.toFixed(3));
  expect(Math.abs(drift.drift)).toBeLessThan(0.25);
  expect(drift.most).toBe(1);

  // Запуск другой карточки глушит сравнение.
  await card(asya, 'За дверью').getByRole('button', { name: 'Слушать: За дверью' }).click();
  await expect.poll(async () => (await sound(asya)).length).toBe(1);
  await expect(variant.getByRole('button', { name: /^Слушать/ })).toBeVisible();
  await card(asya, 'За дверью').getByRole('button', { name: 'Пауза: За дверью' }).click();

  await variant.getByRole('button', { name: 'Что получилось' }).click();
  await attach(asya, '03-after.wav');
  await expect(asya.getByRole('dialog').getByText('Метка на 6,0 с')).toBeVisible();
  await expect(asya.getByRole('dialog')).toContainText('Увидит только Лев');
  await expect(asya.getByRole('button', { name: 'Отправить' })).toBeDisabled();
  await asya.getByLabel('Что изменилось и почему').fill('Вернула один шаг: так дверь внезапнее');
  await asya.getByRole('button', { name: 'Отправить' }).click();
  await expect(asya.getByRole('dialog')).toHaveCount(0);

  const event = lev.getByRole('button', { name: /Ася: вот что получилось/ });
  await expect(event).toHaveCount(1);
  await event.click();
  const same = lev.getByRole('region', { name: 'Вариант: Лев' });
  await expect(same).toBeInViewport();
  await expect(same).toContainText('Вернула один шаг');
  await expect(same.getByRole('button', { name: 'Исходник / Итог' })).toHaveAttribute('aria-pressed', 'true');
  await expect(same.getByRole('button', { name: /^Итог Ася/ })).toHaveAttribute('aria-pressed', 'true');
  await same.getByRole('button', { name: 'Исходник / Вариант' }).click();
  await expect(same.getByRole('button', { name: /^Вариант Лев/ })).toHaveAttribute('aria-pressed', 'true');
  await lev.screenshot({ path: join(shots, '3-compare.png') });
  await lev.reload();
  await expect(same).toContainText('Вернула один шаг');
  await expect(event).toHaveCount(0);
});
