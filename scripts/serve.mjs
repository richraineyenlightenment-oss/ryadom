// Отдать собранную веб-версию из dist и открыть Chromium. Общее для look и flow.
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, join } from 'node:path';

const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.webp': 'image/webp', '.ttf': 'font/ttf', '.m4a': 'audio/mp4', '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png', '.svg': 'image/svg+xml' };
export async function serve() {
  const root = join(import.meta.dirname, '..', 'dist');
  if (!existsSync(join(root, 'index.html'))) { console.error('Сначала npm run build:web'); process.exit(1); }
  const server = createServer((q, r) => { let f = join(root, decodeURIComponent(q.url.split('?')[0])); if (!extname(f) || !existsSync(f)) f = join(root, 'index.html'); r.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream' }); r.end(readFileSync(f)); });
  await new Promise((ok) => server.listen(0, ok));
  let pw; for (const from of [import.meta.url, '/opt/node22/lib/node_modules/']) try { pw = createRequire(from)('playwright'); break; } catch { /* ищем дальше */ }
  if (!pw) { console.error('Нужен Playwright: npm i --no-save playwright && npx playwright install chromium'); process.exit(1); }
  const browser = await pw.chromium.launch();
  return { base: `http://localhost:${server.address().port}`, browser, close: async () => { await browser.close(); server.close(); } };
}
