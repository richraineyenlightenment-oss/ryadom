// Временный значок: две скобки, без названия. Нарисовать заново: node scripts/icon.mjs
import { join } from 'node:path';
import { serve } from './serve.mjs';

const { browser, close } = await serve(), page = await browser.newPage();
const sky = '<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6db8ff"/><stop offset="1" stop-color="#2f7fe0"/></linearGradient></defs><rect width="100" height="100" fill="url(#s)"/>';
/** Скобки в поле 100×100; k уменьшает их под безопасную зону Android. */
const arcs = (k) => `<g transform="translate(50 50) scale(${k})" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round"><path d="M-14 -27Q-36 0 -14 27"/><path d="M14 -27Q36 0 14 27"/></g>`;
const files = { 'icon.png': [1024, sky + arcs(1)], 'favicon.png': [48, sky + arcs(1.25)], 'splash-icon.png': [1024, arcs(1.4)], 'android-icon-background.png': [512, sky], 'android-icon-foreground.png': [512, arcs(0.8)], 'android-icon-monochrome.png': [432, arcs(0.8)] };
for (const [name, [size, body]] of Object.entries(files)) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>body{margin:0}svg{display:block}</style><svg width="${size}" height="${size}" viewBox="0 0 100 100">${body}</svg>`);
  await page.screenshot({ path: join(import.meta.dirname, '..', 'assets', name), omitBackground: true });
}
await close();
