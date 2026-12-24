import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { apiAs, card, demo, errors, noSideScroll, openWindow, shots, startServer, type TestServer } from './harness.ts';

test.describe.configure({ mode: 'serial' });

let server: TestServer;
let asya: Page;
let lev: Page;

test.beforeAll(async ({ browser }) => {
  server = await startServer();
  const levApi = await apiAs(server, 'lev');
  await levApi('/moments/door/replies', { kind: 'variant', caption: 'Мой вариант' }, demo('02-try.wav'));
  [asya, lev] = await Promise.all([openWindow(browser, server, 'Ася'), openWindow(browser, server, 'Лев')]);
});
test.afterAll(async () => {
  await Promise.all([asya?.context().close(), lev?.context().close()]);
  await server?.stop();
  expect(errors).toEqual([]);
});

test('A7: файл не WAV объясняет ошибку в форме', async () => {
  await lev.getByRole('button', { name: 'Поделиться' }).click();
  await lev.getByRole('dialog').getByLabel('Файл WAV').setInputFiles({ name: 'песня.wav', mimeType: 'audio/wav', buffer: Buffer.from('не звук') });
  await lev.getByRole('button', { name: 'Отправить' }).click();
  await expect(lev.getByRole('alert')).toContainText('Это не WAV');
  await lev.keyboard.press('Escape');
  await expect(lev.getByText('Закрыть черновик?')).toBeVisible();
  await lev.getByRole('button', { name: 'Закрыть', exact: true }).last().click();
  await expect(lev.getByRole('dialog')).toHaveCount(0);
});

test('A9: удаление убирает момент из комнаты и сохранённого', async () => {
  await card(lev, 'За дверью').getByRole('button', { name: 'Сохранить себе' }).click();
  await expect(card(lev, 'За дверью').getByRole('button', { name: 'Сохранено' })).toBeVisible();
  await lev.getByRole('button', { name: 'Сохранённое' }).click();
  await expect(lev.getByRole('dialog').getByText('За дверью')).toBeVisible();
  await lev.keyboard.press('Escape');
  await card(asya, 'За дверью').getByRole('button', { name: 'Удалить', exact: true }).click();
  await asya.getByRole('dialog').getByRole('button', { name: 'Удалить' }).click();
  await expect(card(asya, 'За дверью')).toHaveCount(0);
  await expect(card(lev, 'За дверью')).toHaveCount(0);
  await lev.getByRole('button', { name: 'Сохранённое' }).click();
  await expect(lev.getByRole('dialog')).toContainText('Здесь появится');
  await lev.keyboard.press('Escape');
  await lev.getByRole('button', { name: 'Мои файлы' }).click();
  await expect(lev.getByRole('dialog')).toContainText('02-try.wav');
  await expect(lev.getByRole('dialog')).toContainText('только у тебя');
  await lev.keyboard.press('Escape');
});

test('A10: 360 и 1280 без горизонтального скролла, клавиатура работает', async () => {
  for (const [width, height] of [[360, 800], [430, 900], [1280, 800]] as const) {
    await lev.setViewportSize({ width, height });
    await noSideScroll(lev);
    const button = lev.getByRole('button', { name: 'Поделиться' });
    await expect(button).toBeInViewport({ ratio: 1 });
    await button.focus();
    await lev.keyboard.press('Enter');
    await expect(lev.getByRole('dialog')).toBeVisible();
    await noSideScroll(lev);
    await expect(lev.getByRole('button', { name: 'Отправить' })).toBeInViewport({ ratio: 1 });
    await lev.keyboard.press('Escape');
    await expect(lev.getByRole('dialog')).toHaveCount(0);
    await expect(button).toBeFocused();
    const small = await lev.evaluate(() => [...document.querySelectorAll('button')]
      .filter((b) => b.offsetHeight < 44 || b.offsetWidth < 44).map((b) => b.textContent));
    expect(small).toEqual([]);
  }
  await lev.screenshot({ path: join(shots, '4-desktop.png') });
});
