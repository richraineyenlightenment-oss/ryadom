// Пластилин: одна форма перетекает в другую, как комок, который мнут руками. Точки идут не разом, а волной, по пути край бугрится, а в конце форма опять ровная.
// Здесь только общие формы и ход. Сами стили движения лежат в папке motion.

/** Плоский список x, y, x, y… Обход по часовой стрелке. */
export type Ring = number[];

/** Плавный ход с мягким концом. */
export function ease(p: number) { 'worklet'; const q = Math.max(0, Math.min(1, p)); return q * q * (3 - 2 * q); }
/** Бугры края: у соседних точек похожие, у каждого комка свои. От -1 до 1. */
export function lump(i: number, n: number, seed: number) { 'worklet'; const a = (i / n) * Math.PI * 2; return 0.5 * Math.sin(a * 3 + seed) + 0.3 * Math.sin(a * 5 - seed * 1.7) + 0.2 * Math.sin(a * 9 + seed * 2.3); }
/** Когда трогается точка i: 0 первой, 1 последней. */
export function late(i: number, n: number, seed: number) { 'worklet'; const a = (i / n) * Math.PI * 2; return 0.5 + 0.32 * Math.sin(a * 2 + seed * 1.3) + 0.18 * Math.sin(a * 3 - seed); }

/** Из a в b. soft: насколько точки расходятся по времени, rough: высота бугров в пути. */
export function knead(a: Ring, b: Ring, p: number, seed: number, soft: number, rough: number): Ring {
  'worklet';
  const n = a.length / 2, out: Ring = []; let cx = 0, cy = 0;
  for (let i = 0; i < n; i++) { cx += a[i * 2] + b[i * 2]; cy += a[i * 2 + 1] + b[i * 2 + 1]; } cx /= n * 2; cy /= n * 2;
  for (let i = 0; i < n; i++) {
    const q = ease(p * (1 + soft) - soft * late(i, n, seed)), x = a[i * 2] + (b[i * 2] - a[i * 2]) * q, y = a[i * 2 + 1] + (b[i * 2 + 1] - a[i * 2 + 1]) * q;
    const dx = x - cx, dy = y - cy, long = Math.sqrt(dx * dx + dy * dy) || 1, up = rough * Math.sin(Math.PI * q) * lump(i, n, seed); out.push(x + (dx / long) * up, y + (dy / long) * up);
  }
  return out;
}
/** Замкнутая линия по точкам. round: 0.5 течёт, 0 острые углы. */
export function line(r: Ring, round = 0.5): string {
  'worklet';
  const n = r.length / 2, f = (v: number) => Math.round(v * 10) / 10; let d = '';
  for (let i = 0; i < n; i++) {
    const p = ((i + n - 1) % n) * 2, q = ((i + 1) % n) * 2, x = r[i * 2], y = r[i * 2 + 1];
    d += `${i ? 'L' : 'M'}${f(x + (r[p] - x) * round)} ${f(y + (r[p + 1] - y) * round)}Q${f(x)} ${f(y)} ${f(x + (r[q] - x) * round)} ${f(y + (r[q + 1] - y) * round)}`;
  }
  return `${d}Z`;
}
/** n точек вдоль многоугольника, начиная с первой его точки. */
export function along(p: readonly (readonly [number, number])[], n: number): Ring {
  const at = [0]; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; at.push(at[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); });
  const out: Ring = []; let j = 0;
  for (let i = 0; i < n; i++) { const s = (at[p.length] * i) / n; while (at[j + 1] < s) j++; const a = p[j], b = p[(j + 1) % p.length], k = (s - at[j]) / (at[j + 1] - at[j] || 1); out.push(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k); }
  return out;
}
/** Прямоугольник со скруглением: точки стоят по лучам, поэтому кнопка и целый экран совпадают угол в угол. */
export function slab(x: number, y: number, w: number, h: number, r: number, n = 40): Ring {
  const a: [number, number][] = [], k = Math.min(r, w / 2, h / 2);
  for (const [cx, cy, from] of [[x + k, y + k, 2], [x + w - k, y + k, 3], [x + w - k, y + h - k, 0], [x + k, y + h - k, 1]] as const) for (let i = 0; i < 5; i++) { const t = (from + i / 4) * (Math.PI / 2); a.push([cx + Math.cos(t) * k, cy + Math.sin(t) * k]); }
  // Сторонам поровну точек: углы остаются углами на любой ширине.
  const side = n / 4, out: Ring = []; for (let s = 0; s < 4; s++) { const c = a.slice(s * 5, s * 5 + 5), next = a[((s + 1) % 4) * 5], run = side - 5; for (const v of c) out.push(v[0], v[1]); for (let i = 1; i <= run; i++) { const q = i / (run + 1); out.push(c[4][0] + (next[0] - c[4][0]) * q, c[4][1] + (next[1] - c[4][1]) * q); } }
  return out;
}
/** Комок: круглый, но рукой слепленный. */
export function ball(x: number, y: number, rx: number, ry: number, seed: number, n = 40): Ring {
  const out: Ring = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 - Math.PI * 0.95, k = 1 + 0.12 * lump(i, n, seed); out.push(x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k); }
  return out;
}
/** Повернуть обход b так, чтобы точки a шли к ближайшим: буква не выворачивается по дороге. */
export function pair(a: Ring, b: Ring): Ring {
  const n = b.length / 2; let best = 0, least = Infinity;
  for (let s = 0; s < n; s++) { let d = 0; for (let i = 0; i < n; i++) { const j = ((i + s) % n) * 2; d += (a[i * 2] - b[j]) ** 2 + (a[i * 2 + 1] - b[j + 1]) ** 2; } if (d < least) { least = d; best = s; } }
  return b.map((_, k) => b[(k + best * 2) % b.length]);
}
/** Где человек последний раз нажал: отсюда набухает комок, если кнопка обычная. */
export const touch = { x: 40, y: 60 };

/** Ход покадровой съёмки: поза постоит и быстро перетекает в следующую. Рывка нет, но видно, что лепили руками. */
export function pose(p: number, steps: number) { 'worklet'; if (p <= 0 || p >= 1) return p; const k = p * steps, f = k - Math.floor(k), g = Math.max(0, (f - 0.3) / 0.7); return (Math.floor(k) + g * g * (3 - 2 * g)) / steps; }
/** Ход стиля: по позам или сплошной. */
export function beat(p: number, poses: number) { 'worklet'; return poses ? pose(p, poses) : p; }
/** Форма на пути через ключевые. */
export function through(keys: readonly { at: number; ring: Ring; soft: number; rough: number }[], p: number, seed: number): Ring { 'worklet'; let i = 1; while (i < keys.length - 1 && p > keys[i].at) i++; const a = keys[i - 1], b = keys[i]; return knead(a.ring, b.ring, Math.max(0, (p - a.at) / (b.at - a.at)), seed, b.soft, b.rough); }
/** Помять: в каждой позе бугры чуть другие, как следы пальцев. */
export function dint(r: Ring, high: number, seed: number): Ring {
  'worklet';
  const n = r.length / 2, out: Ring = []; let cx = 0, cy = 0; for (let i = 0; i < n; i++) { cx += r[i * 2] / n; cy += r[i * 2 + 1] / n; }
  for (let i = 0; i < n; i++) { const dx = r[i * 2] - cx, dy = r[i * 2 + 1] - cy, long = Math.sqrt(dx * dx + dy * dy) || 1, a = (i / n) * Math.PI * 2, v = high * (0.6 * Math.sin(a * 7 + seed * 3.1) + 0.4 * Math.sin(a * 11 - seed * 5.3)); out.push(r[i * 2] + (dx / long) * v, r[i * 2 + 1] + (dy / long) * v); }
  return out;
}
/** Повернуть вокруг стоячей оси и скрутить: верх уходит вперёд низа, как у вещи, которую вертят в пальцах. */
export function twist(r: Ring, cx: number, cy: number, turn: number, wring: number, half: number): Ring {
  'worklet';
  const out: Ring = []; for (let i = 0; i < r.length; i += 2) { const y = r[i + 1] - cy, a = turn + (wring * y) / half; out.push(cx + (r[i] - cx) * Math.cos(a) + Math.sin(a) * half * 0.16, r[i + 1]); } return out;
}
/** Валик длиной w и толщиной 2r. bend: прогиб середины. Обход как у осколка: слева по верху и назад по низу. */
export function roll(x: number, y: number, w: number, r: number, bend: number, wave: number, n = 40): Ring {
  const out: Ring = [], side = n / 2; for (let i = 0; i < n; i++) { const back = i >= side, s = back ? 1 - (i - side) / (side - 1) : i / (side - 1), end = Math.min(1, Math.min(s, 1 - s) * 7), t = r * (0.25 + 0.75 * Math.sqrt(end)); out.push(x + (s - 0.5) * w, y + bend * (1 - 4 * (s - 0.5) ** 2) + Math.sin(s * Math.PI * 3 + wave) * r * 0.5 + (back ? t : -t)); } return out;
}
/** Жгут: откуда смотрит, как закручен, насколько виляет, какой длины и когда вылезает. */
export interface Rope { x: number; y: number; head: number; curl: number; wig: number; long: number; late: number; seed: number }
/** Жгуты одной линией. grow: 0 в точке, 1 во всю длину. live: шевеление. */
export function ropes(all: readonly Rope[], grow: number, live: number): string {
  'worklet';
  const f = (v: number) => Math.round(v * 10) / 10; let d = '';
  for (const o of all) {
    const g = ease(grow * (1 + o.late) - o.late); if (g < 0.02) continue; const m = 11, step = (o.long * g) / m; let a = o.head - o.curl * 0.6 * (1 - g), x = o.x, y = o.y; d += `M${f(x)} ${f(y)}`;
    for (let j = 1; j <= m; j++) { a += (o.curl * (0.35 + 0.65 * g) * j) / (m * 3) + o.wig * Math.sin(j * 1.25 + o.seed + live); const nx = x + Math.cos(a) * step, ny = y + Math.sin(a) * step; d += `Q${f(x)} ${f(y)} ${f((x + nx) / 2)} ${f((y + ny) / 2)}`; x = nx; y = ny; }
    d += `L${f(x)} ${f(y)}`;
  }
  return d;
}
/** Клубок из точки: жгуты во все стороны. */
export function tangle(x: number, y: number, count: number, long: number, r: () => number = Math.random): Rope[] {
  const turn = r() * 6; return Array.from({ length: count }, (_, i) => ({ x: x + (r() - 0.5) * 24, y: y + (r() - 0.5) * 16, head: turn + (i / count) * Math.PI * 2 + (r() - 0.5) * 0.7, curl: (r() < 0.5 ? -1 : 1) * (1.2 + r() * 2.6), wig: 0.2 + r() * 0.32, long: long * (0.6 + r() * 0.6), late: r() * 0.7, seed: r() * 6 }));
}
