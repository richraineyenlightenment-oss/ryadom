// Вход по паролю: сборка с адресом настоящей базы, а сам сервер подменён прямо в браузере. Наружу ничего не уходит.
// EXPO_PUBLIC_SUPABASE_URL=https://cloud.test EXPO_PUBLIC_SUPABASE_KEY=x npm run build:web -- --clear && node scripts/flow-password.mjs
import assert from 'node:assert/strict';
import { serve } from './serve.mjs';

const { base, browser, close } = await serve(), page = await browser.newPage({ viewport: { width: 390, height: 844 }, locale: 'ru' }), errors = [], asked = [];
page.setDefaultTimeout(8000); page.on('pageerror', (e) => errors.push(e.message));
const user = { id: '00000000-0000-4000-8000-000000000abc', aud: 'authenticated', role: 'authenticated', email: 'new@example.com', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), exp = Math.floor(Date.now() / 1000) + 3600, session = { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: user.id, exp, role: 'authenticated' })}.x`, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'r', user };
await page.route('https://cloud.test/**', async (r) => {
  const q = r.request(), u = new URL(q.url()), headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, json = (status, body) => r.fulfill({ status, headers, contentType: 'application/json', body: JSON.stringify(body) });
  if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers });
  if (!u.pathname.startsWith('/auth/')) return json(200, []);
  const b = q.postDataJSON() ?? {}; asked.push(`${u.pathname}${u.search} ${b.email ?? ''}`);
  if (u.pathname.endsWith('/signup')) return b.email === 'old@example.com' ? json(422, { code: 'user_already_exists', error_code: 'user_already_exists', msg: 'User already registered' }) : json(200, session);
  if (u.pathname.endsWith('/token')) return b.password === 'right-word' ? json(200, session) : json(400, { code: 'invalid_credentials', error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
  return json(200, user);
});
const tap = (name) => page.getByRole('button', { name, exact: true }).filter({ visible: true }).first().click({ force: true }), says = (t) => page.getByText(t).filter({ visible: true }).first().waitFor(), into = () => page.waitForURL((u) => !u.pathname.startsWith('/enter'));
try {
  await page.goto(`${base}/enter`); await tap('Уже есть вход'); assert.equal(await page.getByText('Войти как тестер').count(), 0);
  await page.getByLabel('Почта').fill('new@example.com'); await page.getByLabel('Пароль').fill('wrong'); await tap('Войти'); await says('Почта или пароль не подошли'); console.log('✓ неверный пароль словами');
  await page.getByRole('radio', { name: 'Я впервые' }).click(); await page.getByLabel('Почта').fill('old@example.com'); await page.getByLabel('Пароль').fill('long-enough'); await page.screenshot({ path: 'shots/password.png' }); await tap('Создать вход'); await says(/уже есть вход\. Выбери/);
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('div')].filter((e) => e.clientWidth > 300).filter((e) => { e.scrollLeft = 60; const x = e.scrollLeft; e.scrollLeft = 0; return x > 0; }).map((e) => [e.scrollWidth, getComputedStyle(e).overflow])), [], 'экран входа сдвигается вбок'); console.log('✓ занятая почта словами');
  await page.getByLabel('Почта').fill('new@example.com'); await tap('Создать вход'); await into(); console.log('✓ новый вход без письма');
  await page.evaluate(() => localStorage.clear()); await page.goto(`${base}/enter`); await tap('Уже есть вход'); await page.getByLabel('Почта').fill('new@example.com'); await page.getByLabel('Пароль').fill('right-word'); await tap('Войти'); await into(); console.log('✓ вход по паролю');
  assert.ok(!asked.some((x) => x.includes('/otp')), 'писем не просим'); assert.deepEqual(errors, []);
} catch (e) { await page.screenshot({ path: 'flow-fail.png' }); console.error(`✗ ${page.url()}\n${e.message}\n${asked.join('\n')}\n${errors.join('\n')}`); process.exitCode = 1; } finally { await close(); }
