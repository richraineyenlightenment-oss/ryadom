// Главный, направления, карта, «Я» и «Тишина»: каждый раздел открывается отовсюду, и стрелка всегда ведёт на шаг вверх. node src/features/hub/flow.mjs [папка для снимков]
import assert from 'node:assert/strict';
import { serve } from '../../../scripts/serve.mjs';

const { base, browser, close } = await serve(), shots = process.argv[2], errors = [];
const open = async (calm, me = true) => {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'ru' }), page = await c.newPage(); page.setDefaultTimeout(9000); page.on('pageerror', (e) => errors.push(e.message));
  await c.addInitScript(([k, who]) => { if (who && !localStorage.getItem('c1:me')) localStorage.setItem('c1:me', '00000000-0000-4000-8000-000000700001'); localStorage.setItem('c1:mood', JSON.stringify({ state: { skin: 'black', calm: k, tips: false }, version: 0 })); }, [calm, me]);
  const btn = (name) => page.getByRole('button', { name }).filter({ visible: true }).last(), tab = (name) => page.getByRole('tab', { name, exact: true }).filter({ visible: true }).last(), at = (p) => page.waitForURL((u) => u.pathname + u.search === p), pic = (n) => (shots ? page.screenshot({ path: `${shots}/${n}.png` }) : null);
  return { page, btn, tab, at, pic, map: () => page.getByTestId('map') };
};
await Promise.all([true, false].map(async (calm) => {
  const { page, btn, tab, at, pic, map } = await open(calm), how = calm ? 'без движения' : 'с движением', idle = () => page.waitForTimeout(calm ? 250 : 1100); await page.goto(base); await idle();
  for (const [name, way, first, go] of [['Смотреть', 'see', 'Лента', '/feed'], ['Слушать', 'listen', 'Музыка', '/music'], ['Вместе', 'together', 'Люди', '/near']]) {
    await btn(new RegExp(`^${name}\\.`)).tap(); await page.getByTestId('rift').waitFor(); await idle(); await idle(); await pic(`rift-${way}-${calm}`); await btn('Закрыть').tap(); await page.getByTestId('rift').waitFor({ state: 'detached' }); await btn(new RegExp(`^${name}\\.`)).tap(); await idle(); await btn(new RegExp(`^${first}\\.`)).tap(); await at(go); await idle(); await btn(`Назад. ${name}`).tap(); await at(`/to/${way}`); await idle(); await btn('На главный').tap(); await at('/'); await idle();
  }
  console.log(`✓ ${how}: разлом открывается и закрывается, раздел и обратно`);
  await tab('Я').tap(); await at('/me'); await idle(); assert.equal(await page.getByTestId('me').getByRole('button', { name: /Настройки/ }).count(), 0); await btn('Мои работы').tap(); await at('/me?part=mine'); await idle(); await btn('Назад. Я').tap(); await at('/me'); await btn('Сохранённое').tap(); await at('/me?part=kept'); await idle(); console.log(`✓ ${how}: «Я», работы и сохранённое`);
  await btn('C. Карта').tap(); await idle(); await map().getByRole('button', { name: /^Голосовые комнаты\./ }).tap(); await at('/place/rooms'); await page.getByText(/ещё строится/).filter({ visible: true }).first().waitFor(); console.log(`✓ ${how}: карта и раздел, который строится`);
  await page.goto(`${base}/feed`); await idle(); await btn('C. Карта').tap(); await idle(); await map().getByLabel('На главный').tap(); await at('/'); await idle(); await btn('Тишина').tap(); await at('/quiet'); await idle();
  await btn('Дышать').tap(); await page.getByText('Вдох', { exact: true }).waitFor(); await page.getByText('Выдох', { exact: true }).waitFor(); await btn('Остановить').tap();
  await btn('Глубоко, с задержкой').tap(); await page.getByText(/Только сидя или лёжа/).waitFor(); await pic(`warn-${calm}`); await btn('Не сейчас').tap(); await btn('Звук').tap(); await btn('Альфа, 10 Гц').tap(); await btn(/^Альфа, 10 Гц\. Остановить/).tap(); await btn('Готово').tap(); await btn('Дышать').waitFor(); console.log(`✓ ${how}: «Тишина»`);
}));
{ const { page, at, btn, pic } = await open(false, false); await page.goto(`${base}/enter`); await page.waitForTimeout(1500); await btn('Войти как тестер').tap(); await at('/'); await page.waitForTimeout(300); await pic('arrive-1'); await page.waitForTimeout(1500); await pic('arrive-2'); await btn(/^Смотреть\./).waitFor(); console.log('✓ со входа на главный'); }
assert.deepEqual(errors, []); await close();
