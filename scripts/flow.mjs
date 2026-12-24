// Путь человека по собранному приложению: войти, открыть вещь, сохранить, сменить язык, выйти.
import assert from 'node:assert/strict';
import { serve } from './serve.mjs';

const { base, browser, close } = await serve(), page = await browser.newPage({ viewport: { width: 390, height: 844 }, locale: 'ru' });
page.setDefaultTimeout(8000); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
const at = (path) => page.waitForURL(base + path);
try {
  await page.goto(`${base}/`); await at('/enter');
  await page.goto(`${base}/world/ira`); await page.getByText('Нашивка').first().waitFor(); console.log('✓ мир по ссылке виден без входа');
  await page.goto(`${base}/enter`); await page.getByText('Войти как тестер').click(); await at('/'); await page.goto(`${base}/feed`);
  await page.getByLabel(/^Гнилушки\./).first().click(); await page.getByText('1 из 8').waitFor(); await page.getByText('Всё сразу').first().click(); await page.getByText('1 из 8').waitFor({ state: 'detached' }); console.log('✓ сетка, лента и обратно');
  await page.goto(`${base}/thing/00000000-0000-4000-8000-000000740001`); await page.getByLabel('Сохранить себе').click();
  await page.locator('[aria-label="Сохранить себе"][aria-selected="true"]').waitFor(); await page.waitForTimeout(400); await page.reload();
  await page.locator('[aria-label="Сохранить себе"][aria-selected="true"]').waitFor(); console.log('✓ сохранённое переживает перезапуск');
  await page.goto(`${base}/circle/00000000-0000-4000-8000-0000006c0002`); await page.getByText('Мне тоже близко').first().click(); await page.getByText('Поставить своё').first().waitFor(); console.log('✓ вступить в круг');
  await page.goto(`${base}/settings`); await page.getByText('Українська').click(); await page.getByText('Вийти', { exact: true }).click(); await at('/enter'); console.log('✓ язык и выход');
  assert.deepEqual(errors, []);
} catch (e) { await page.screenshot({ path: 'flow-fail.png' }); console.error(`✗ ${page.url()}\n${e.message}\n${errors.join('\n')}`); process.exitCode = 1; } finally { await close(); }
