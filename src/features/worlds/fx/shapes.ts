// Из чего сложены миры: контуры, рассчитанные один раз. Одно зерно всегда даёт один рисунок.
import { rng } from '../suits';

export type Rand = () => number;
export const seedOf = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);
export const rand = (s: string | number) => rng(typeof s === 'number' ? s : seedOf(s));
const f = (v: number) => Math.round(v * 10) / 10;

/** Рваный край. inset — на сколько отступить внутрь: снаружи бумага, внутри кусок вещи. */
export function torn(w: number, h: number, r: Rand, inset = 0, jag = 6) {
  const p: [number, number][] = [], n = 8, m = inset, W = w - 2 * m, H = h - 2 * m, j = () => m + r() * jag;
  for (let i = 0; i < n; i++) p.push([m + (W * i) / n, j()]); for (let i = 0; i < n; i++) p.push([w - j(), m + (H * i) / n]);
  for (let i = 0; i < n; i++) p.push([w - m - (W * i) / n, h - j()]); for (let i = 0; i < n; i++) p.push([j(), h - m - (H * i) / n]);
  return `M${p.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}z`;
}
/** Чем вырезан кусок вещи: у каждого мира свои ножницы. */
export function cutOf(fx: string, s: number, i: number, r: Rand): string {
  const pt = (list: number[][]) => `M${list.map(([x, y]) => `${f(x * s)} ${f(y * s)}`).join('L')}z`, circle = (rx: number, ry: number) => `M${f(s / 2 - rx)} ${s / 2}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0z`;
  if (fx === 'glitch') return pt(i % 2 ? [[0, 0.12], [0.3, 0.12], [0.3, 0], [1, 0], [1, 0.7], [0.74, 0.7], [0.74, 1], [0, 1]] : [[0, 0], [1, 0], [1, 0.22], [0.88, 0.22], [0.88, 0.4], [1, 0.4], [1, 1], [0.12, 1], [0.12, 0.82], [0, 0.82]]);
  if (fx === 'trip') return i % 2 ? pt([[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]]) : circle(s * 0.49, s * 0.49);
  if (fx === 'forest') return i % 2 ? `M${f(s * 0.94)} ${f(s * 0.92)}C${s} ${f(s * 0.34)} ${f(s * 0.64)} 0 ${f(s * 0.05)} ${f(s * 0.07)}C0 ${f(s * 0.62)} ${f(s * 0.32)} ${s} ${f(s * 0.94)} ${f(s * 0.92)}z` : `M${f(s * 0.05)} ${f(s * 0.9)}C0 ${f(s * 0.3)} ${f(s * 0.34)} ${f(s * 0.03)} ${f(s * 0.94)} ${f(s * 0.05)}C${s} ${f(s * 0.66)} ${f(s * 0.68)} ${s} ${f(s * 0.05)} ${f(s * 0.9)}z`;
  if (fx === 'clay') return i % 2 ? circle(s * 0.43, s * 0.49) : circle(s * 0.49, s * 0.44);
  if (fx === 'wheel' || fx === 'print' || fx === 'stamp') return circle(s * 0.49, s * 0.49);
  if (fx === 'cut') return torn(s, s, r, 0, 5);
  return pt([[0.02, 0.04], [1, 0], [0.98, 0.97], [0, 1]]);
}

/** Строки сбоя: будто картинка недогрузилась. */
export function rows(w: number, h: number, r: Rand) {
  let bright = '', dim = '';
  for (let y = 0; y < h; y += 2) { if (r() < 0.24) dim += `M${f(r() * w * 0.1)} ${y}h${f(w * (0.08 + r() * (r() < 0.3 ? 0.8 : 0.2)))}v1.6H0z`; for (let i = 0; i < w * 0.05; i++) { const x = r() ** 0.8 * w, l = 1 + r() * 5; bright += `M${f(x)} ${y}h${f(l)}v1.400h${f(-l)}z`; } }
  return { bright, dim };
}
/** Дуги из точек, как помехи на старом мониторе. */
export function arcs(w: number, h: number, r: Rand) {
  const out = ['', '', ''], cx = w * 1.05, cy = h * 1.5;
  for (let y = 1; y < h; y += 3) for (let x = 1; x < w; x += 3) { const d = Math.hypot(x - cx, (y - cy) * 1.15), band = Math.sin(d * 0.28) + Math.sin(d * 0.06); if (r() < 0.05 + (band > 0.6 ? 0.42 * (x / w) : 0)) out[r() < 0.62 ? 0 : r() < 0.7 ? 1 : 2] += `M${x} ${y}h${r() < 0.2 ? 5 : 2}v2h-2z`; }
  return out;
}

const GREENS = ['#2f6b1f', '#4b8a2a', '#6ea43a', '#8fae3c', '#c9a227', '#b8552a'];
export interface Leaf { x: number; y: number; turn: number; size: number; color: string }
export const LEAF = 'M1 17C10 2 30-3 49 10 38 28 16 34 1 17z', VEINS = 'M1 17C16 12 32 10 47 10M14 14l5-7M23 12l6-7M15 15l7 8M25 13l8 8';
export const leafColor = (r: Rand) => GREENS[(r() ** 1.4 * 6) | 0];
/** Ветка с листьями, поле w × w·0.4. */
export function twig(w: number, n: number, r: Rand) {
  const h = w * 0.4, y = (t: number) => h * (0.72 - 0.42 * t + Math.sin(t * 7) * 0.05); let wood = `M0 ${f(y(0))}`; for (let t = 0.1; t <= 1.001; t += 0.1) wood += `L${f(t * w)} ${f(y(t))}`;
  const leaves: Leaf[] = Array.from({ length: n }, (_, i) => { const t = 0.12 + (0.86 * i) / Math.max(1, n - 1), up = i % 2 ? 1 : -1; return { x: f(t * w), y: f(y(t)), turn: Math.round(up * (28 + r() * 46) - 10), size: f(w * (0.1 + r() * 0.07)), color: leafColor(r) }; });
  return { wood, leaves, h };
}
/** Глазурь стекает с края неровной кромкой. */
export function glaze(w: number, long: number, r: Rand) { let d = 'M0 0', x = 0; while (x < w) { const s = Math.min(w - x, 16 + r() * 26); d += `V${f(10 + r() * long)}q${f(s / 2)} ${f(8 + r() * 9)} ${f(s)} 0`; x += s; } return `${d}V0z`; }
/** Клин круга от центра. */
export function wedge(R: number, n: number) { const a = Math.PI / n + 0.012; return `M0 0L${f(R)} ${f(-Math.tan(a) * R)}V${f(Math.tan(a) * R)}z`; }
/** Лепестки по кругу: из них складывается узор без картинки. */
export function petals(R: number, n: number, k: number) { let d = ''; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, b = Math.PI / n, at = (q: number, m: number) => `${f(Math.cos(a + q) * R * m)} ${f(Math.sin(a + q) * R * m)}`; d += `M0 0Q${at(-b * 1.1, k)} ${at(0, 1)}Q${at(b * 1.1, k)} 0 0z`; } return d; }
/** Печатные точки из маленькой картинки: крупнее там, где вещь дальше от бумаги. */
export function halftone({ width, height, data }: { width: number; height: number; data: Uint8Array }, step: number, night: boolean) {
  const v = Array.from({ length: width * height }, (_, i) => (data[i * 4 + 3] < 128 ? 255 : data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11)), lo = Math.min(...v), hi = Math.max(...v, lo + 1); let d = '';
  v.forEach((q, i) => { const t = (q - lo) / (hi - lo), s = (night ? t : 1 - t) * step * 0.62; if (s < 0.6) return; const y = (i / width) | 0, x = i % width; d += `M${f((x + (y % 2) * 0.5) * step - s)} ${f(y * step)}a${f(s)} ${f(s)} 0 1 0 ${f(2 * s)} 0a${f(s)} ${f(s)} 0 1 0 ${f(-2 * s)} 0z`; });
  return d;
}
/** Сук: толстый у края экрана, тонкий на конце, с прутиками и листьями. Растёт вправо из нуля. at(t) даёт точку на суку. */
export function bough(w: number, thick: number, r: Rand) {
  const bend = 0.05 + r() * 0.05, phase = r() * 2, at = (t: number): [number, number] => [w * t, w * (Math.sin(phase + t * 4.2) - Math.sin(phase)) * bend], up: string[] = [], down: string[] = [];
  for (let i = 0; i <= 12; i++) { const t = i / 12, [x, y] = at(t), half = (thick / 2) * (1 - t) ** 0.8 + 0.9 + (i % 4 === 1 ? 0.9 : 0); up.push(`${f(x)} ${f(y - half)}`); down.unshift(`${f(x)} ${f(y + half)}`); }
  let sprigs = ''; const leaves: Leaf[] = [], leaf = (x: number, y: number, turn: number) => leaves.push({ x: f(x), y: f(y), turn: Math.round(turn), size: f(17 + r() * 11), color: leafColor(r) });
  for (let i = 0; i < 6; i++) { const t = 0.2 + i * 0.13, [x, y] = at(t), side = i % 2 ? 1 : -1, l = (16 + r() * 16) * (1.15 - t * 0.5), a = side * (0.6 + r() * 0.5), ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l; sprigs += `M${f(x)} ${f(y)}Q${f(x + l * 0.55)} ${f(y + side * 2)} ${f(ex)} ${f(ey)}`; leaf(ex, ey, (a * 180) / Math.PI + r() * 24 - 12); leaf((x + ex) / 2, (y + ey) / 2, (a * 180) / Math.PI - side * 58); }
  const [ex, ey] = at(1); leaf(ex - 2, ey, r() * 30 - 15); leaf(ex - 9, ey, -48);
  return { wood: `M${up.join('L')}L${down.join('L')}z`, shade: `M${down.join('L')}`, sprigs, leaves, at };
}
/** Плющ вдоль ломаной: стебель чуть гуляет, листья по обе стороны. Точки идут через равные промежутки. */
export function ivy(points: [number, number][], r: Rand) {
  let stem = ''; const leaves: Leaf[] = [];
  points.forEach(([x, y], i) => { const [px, py] = points[Math.max(0, i - 1)], [qx, qy] = points[Math.min(points.length - 1, i + 1)], a = Math.atan2(qy - py, qx - px), off = Math.sin(i * 1.3) * 2.2, X = x - Math.sin(a) * off, Y = y + Math.cos(a) * off; stem += `${i ? 'L' : 'M'}${f(X)} ${f(Y)}`; if (i % 2) leaves.push({ x: f(X), y: f(Y), turn: Math.round((a * 180) / Math.PI + (i % 4 === 1 ? -64 : 58) + r() * 24 - 12), size: f((i % 4 === 1 ? 15 : 9.5) + r() * 4), color: leafColor(r) }); });
  return { stem, leaves };
}
/** Почтовая марка: край в зубчиках. */
export function perf(w: number, h: number, step = 7) {
  const nx = Math.round(w / step), ny = Math.round(h / step), a = w / nx, b = h / ny; let d = 'M0 0';
  for (let i = 0; i < nx; i++) d += `h${f(a * 0.28)}a${f(a * 0.22)} ${f(a * 0.22)} 0 0 0 ${f(a * 0.44)} 0h${f(a * 0.28)}`; for (let i = 0; i < ny; i++) d += `v${f(b * 0.28)}a${f(b * 0.22)} ${f(b * 0.22)} 0 0 0 0 ${f(b * 0.44)}v${f(b * 0.28)}`;
  for (let i = 0; i < nx; i++) d += `h${f(-a * 0.28)}a${f(a * 0.22)} ${f(a * 0.22)} 0 0 0 ${f(-a * 0.44)} 0h${f(-a * 0.28)}`; for (let i = 0; i < ny; i++) d += `v${f(-b * 0.28)}a${f(b * 0.22)} ${f(b * 0.22)} 0 0 0 0 ${f(-b * 0.44)}v${f(-b * 0.28)}`;
  return `${d}z`;
}
/** Рваная полоска бумаги: сверху неровно, снизу прямо. */
export function shred(w: number, h: number, r: Rand) { let d = `M0 ${f(h)}`; for (let x = 0; x <= w; x += 7) d += `L${f(Math.min(w, x + r() * 3))} ${f(r() * h * 0.7)}`; return `${d}L${f(w)} ${f(h)}z`; }
/** Сетка печатных точек, к одному краю они мельчают. */
export function dots(w: number, h: number, step = 5) { let d = ''; for (let y = step / 2, i = 0; y < h; y += step, i++) for (let x = i % 2 ? step : step / 2; x < w; x += step) { const s = step * 0.46 * (1 - (x + y) / (w + h)); if (s > 0.35) d += `M${f(x - s)} ${f(y)}a${f(s)} ${f(s)} 0 1 0 ${f(2 * s)} 0a${f(s)} ${f(s)} 0 1 0 ${f(-2 * s)} 0z`; } return d; }
