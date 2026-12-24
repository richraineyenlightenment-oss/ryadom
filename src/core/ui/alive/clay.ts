// Пластилин: одна форма перетекает в другую, как комок, который мнут руками. Точки идут не разом, а волной, по пути край бугрится, а в конце форма опять ровная.
// Всё движение приложения строится на этом: буквы, кнопки, разлом и переход в раздел. Общее здесь только движение, вид у каждой вещи остаётся свой.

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
