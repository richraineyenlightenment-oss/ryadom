// Запотевшее стекло поверх цветного воздуха: капли, дорожки и блики. Только свет и тень, без своего цвета, поэтому годится под любой мир.
// Нарисовать заново: node scripts/glass.mjs && npm run assets
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

let pw; for (const from of [import.meta.url, '/opt/node22/lib/node_modules/']) try { pw = createRequire(from)('playwright'); break; } catch { /* ищем дальше */ }
const browser = await pw.chromium.launch(), page = await browser.newPage();
const url = await page.evaluate(() => {
  const W = 780, H = 1688, c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d');
  let s = 20261224; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const drops = [], free = (x, y, q) => drops.every((d) => Math.hypot(d.x - x, d.y - y) > (d.q + q) * 1.08);
  // Дорожки: капля проехала и стёрла за собой мелкие. Стоят ближе к краям, середину экрана занимают карточки.
  const trails = [[0.9, 0.02, 0.27, 25], [0.075, 0.2, 0.47, 28], [0.95, 0.5, 0.71, 22], [0.3, 0.74, 0.93, 26], [0.62, 0, 0.09, 17]].map(([x, from, to, q]) => ({ q, at: Array.from({ length: 60 }, (_, i) => ({ x: x * W + Math.sin(i / 9 + x * 20) * 7 + Math.sin(i / 3.7) * 2, y: (from + ((to - from) * i) / 59) * H })) }));
  const wiped = (x, y, q) => trails.some((t) => y < t.at[59].y && t.at.some((p) => Math.hypot(p.x - x, p.y - y) < t.q * 0.8 + q));
  for (const t of trails) drops.push({ ...t.at[59], q: t.q, long: 1.24 });
  for (const [count, a, b] of [[16, 17, 34], [80, 7, 15], [420, 3, 6.5], [1500, 1.2, 2.8]]) for (let i = 0; i < count; i++) { const q = a + r() * r() * (b - a), x = r() * W, y = r() * H; if (free(x, y, q) && !wiped(x, y, q)) drops.push({ x, y, q, long: 1 + r() * 0.14 }); }
  const w = (v) => `rgba(255,255,255,${v})`, d = (v) => `rgba(18,28,64,${v})`;
  for (const t of trails) { g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.filter = 'blur(3px)'; for (const [width, color, dx] of [[t.q * 1.25, d(0.09), 0], [2.5, w(0.5), -t.q * 0.62], [2, d(0.12), t.q * 0.62]]) { g.lineWidth = width; g.strokeStyle = color; g.beginPath(); for (const p of t.at) g.lineTo(p.x + dx, p.y); g.stroke(); } g.restore(); }
  for (const p of drops) {
    const { x, y, q } = p, wob = q > 6 ? [r() * 0.1, r() * 0.1, r() * 6] : [0, 0, 0], shape = () => { g.beginPath(); for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI * 2, k = 1 + wob[0] * Math.sin(a * 2 + wob[2]) + wob[1] * Math.sin(a * 3 + wob[2]); g.lineTo(Math.cos(a) * q * k, Math.sin(a) * q * k * p.long - (Math.sin(a) < 0 ? Math.sin(a) * q * 0.05 : 0)); } g.closePath(); };
    g.save(); g.translate(x, y);
    if (q < 3) { shape(); g.fillStyle = w(0.3); g.fill(); g.beginPath(); g.arc(q * 0.1, q * 0.35, q * 0.7, 0, 7); g.fillStyle = d(0.1); g.fill(); g.restore(); continue; }
    // Тень на стекле, потом сама капля: сверху темнее, снизу собран свет.
    g.save(); g.shadowColor = d(0.5); g.shadowBlur = q * 0.55; g.shadowOffsetY = q * 0.28; shape(); g.fillStyle = d(0.16); g.fill(); g.restore();
    g.save(); shape(); g.clip();
    let f = g.createLinearGradient(0, -q, 0, q * p.long); f.addColorStop(0, d(0.4)); f.addColorStop(0.42, d(0.1)); f.addColorStop(0.62, w(0.12)); f.addColorStop(1, w(0.85)); g.fillStyle = f; g.fillRect(-q * 1.5, -q * 1.5, q * 3, q * 3.2);
    f = g.createRadialGradient(0, q * 0.62, 0, 0, q * 0.62, q * 0.85); f.addColorStop(0, w(0.7)); f.addColorStop(1, w(0)); g.fillStyle = f; g.fillRect(-q * 1.5, -q, q * 3, q * 3);
    g.lineWidth = Math.max(1, q * 0.09); g.strokeStyle = d(0.3); shape(); g.stroke(); g.restore();
    g.save(); g.translate(-q * 0.3, -q * 0.44); g.rotate(-0.5); g.beginPath(); g.ellipse(0, 0, q * 0.27, q * 0.14, 0, 0, 7); g.fillStyle = w(0.97); if (q > 12) g.filter = 'blur(.8px)'; g.fill(); g.restore();
    if (q > 9) { g.beginPath(); g.arc(q * 0.36, q * 0.44 * p.long, q * 0.07, 0, 7); g.fillStyle = w(0.95); g.fill(); }
    g.restore();
  }
  return c.toDataURL('image/webp', 0.8);
});
writeFileSync(join(import.meta.dirname, '..', 'assets', 'posters', 'glass.webp'), Buffer.from(url.split(',')[1], 'base64'));
await browser.close();
