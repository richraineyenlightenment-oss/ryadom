// Из чего сложен разлом: линия трещины, края и цвет внутри. Каждый раз другие, повторяется только само движение. Без экрана, чтобы проверять тестом.
import { create } from 'zustand';
import { late, line, lump } from '@/core/ui/alive/clay';
import type { WayId } from '@/core/places';
import { keep } from '@/core/store';

/** sharp: стекло. torn: рваная бумага. pixel: ступени. wave: течёт. */
export const EDGES = ['sharp', 'torn', 'pixel', 'wave'] as const;
export type Edge = (typeof EDGES)[number];
/** Цвет внутри, рисунок по нему и полоска света по краю. */
export const INSIDES = [
  { back: '#ffd400', mark: '#e0a800', rim: '#ff2b9d', print: 'dots' }, { back: '#2a1bff', mark: '#5b4fff', rim: '#c9ff1f', print: 'grid' }, { back: '#ff5a3c', mark: '#ff8a70', rim: '#ffe14a', print: 'lines' },
  { back: '#0f6b4a', mark: '#2a9169', rim: '#ff9fd4', print: 'dots' }, { back: '#ff9fd0', mark: '#ff6fb8', rim: '#2a1bff', print: 'lines' }, { back: '#28c7ff', mark: '#7fe0ff', rim: '#ff5a3c', print: 'grid' },
] as const;
/** Сколько точек у каждого края, и насколько остры углы, когда разлом застыл: 0 острые, 0.5 текут. */
const DENSE = 46, ROUND: Record<Edge, number> = { sharp: 0.04, torn: 0.12, pixel: 0.02, wave: 0.5 };
export interface Crack { edge: Edge; inside: (typeof INSIDES)[number]; /** Точки сверху вниз: высота, линия трещины, левый и правый край. */ y: number[]; mid: number[]; left: number[]; right: number[]; /** С какой точки пошла трещина. */ from: number; round: number; seed: number }

const COUNT: Record<Edge, number> = { sharp: 19, torn: 46, pixel: 24, wave: 13 }, ROUGH: Record<Edge, number> = { sharp: 32, torn: 7, pixel: 20, wave: 20 };
let last = { edge: -1, inside: -1 };
const other = (n: number, not: number, r: () => number) => { const k = (r() * (not < 0 ? n : n - 1)) | 0; return not >= 0 && k >= not ? k + 1 : k; };
/** Трещина через точку at (кнопка) в полосе top…end, раскрытая почти на всю ширину. */
export function crack(W: number, top: number, end: number, at: { x: number; y: number }, r: () => number = Math.random): Crack {
  last = { edge: other(EDGES.length, last.edge, r), inside: other(INSIDES.length, last.inside, r) };
  const edge = EDGES[last.edge], n = COUNT[edge], rough = ROUGH[edge], y: number[] = [], mid: number[] = [], left: number[] = [], right: number[] = [], lean = (r() - 0.5) * W * 0.5, snap = (v: number) => (edge === 'pixel' ? Math.round(v / 10) * 10 : v);
  const from = Math.max(1, Math.min(n - 2, Math.round(((at.y - top) / (end - top)) * (n - 1))));
  for (let i = 0; i < n; i++) {
    const s = i / (n - 1), tip = i === 0 || i === n - 1, wide = (W / 2 - 4) * Math.min(1, Math.min(s, 1 - s) / 0.09) ** 0.55, bite = () => (tip ? 0 : r() * rough);
    y.push(top + (end - top) * s); mid.push(snap(Math.max(8, Math.min(W - 8, at.x + lean * (s - from / (n - 1)) + (tip || i === from ? 0 : (i % 2 ? 1 : -1) * (4 + r() * 13))))));
    const heart = W / 2 + (tip ? lean * (s - 0.5) : 0); left.push(snap(heart - wide + bite())); right.push(snap(heart + wide - bite()));
  }
  // Пиксельный край держит высоту ступени, остальные идут прямо от точки к точке. Точек всегда поровну: тесто одно, застывает по-разному.
  const pick = (a: number[], s: number, step: boolean) => { const at = s * (n - 1), i = Math.min(n - 2, Math.floor(at)); return step ? a[Math.round(at)] : a[i] + (a[i + 1] - a[i]) * (at - i); }, all = Array.from({ length: DENSE }, (_, i) => i / (DENSE - 1)), hold = edge === 'pixel';
  const stair = (i: number) => Math.max(1, Math.min(n - 2, Math.round((Math.floor(i / 2) / (DENSE / 2 - 1)) * (n - 1)))) / (n - 1);
  const rows = hold ? all.map((_, i) => { const k = Math.floor((i + 1) / 2) * (n - 1) / (DENSE / 2); return Math.min(1, k / (n - 1)); }) : all;
  return { edge, inside: INSIDES[last.inside], y: rows.map((s) => top + (end - top) * s), mid: all.map((s) => pick(mid, s, false)), left: all.map((s, i) => (hold ? pick(left, stair(i), true) : pick(left, s, false))), right: all.map((s, i) => (hold ? pick(right, stair(i), true) : pick(right, s, false))), from: Math.max(1, Math.min(DENSE - 2, Math.round((from / (n - 1)) * (DENSE - 1)))), round: ROUND[edge], seed: r() * 6 };
}
/** Контур разлома. run: докуда добежала трещина, open: насколько разошлись края. Расходятся ровно (soft: 0) или как тесто: сначала у кнопки, края бугрятся и тянутся, а застывают уже в свой рисунок. */
export function outline(k: Crack, run: number, open: number, grow = 0, soft: 0 | 1 = 1): string {
  'worklet';
  const n = k.y.length, a = Math.max(0, Math.floor(k.from * (1 - run))), b = Math.min(n - 1, Math.ceil(k.from + (n - 1 - k.from) * run)), L: number[] = [], R: number[] = [], set = Math.max(0, Math.min(1, (open - 0.72) / 0.28)), round = soft ? 0.5 + (k.round - 0.5) * set * set : k.round;
  for (let i = a; i <= b; i++) {
    const tip = i === a || i === b, far = Math.abs(i - k.from) / n;
    for (let s = 0; s < 2; s++) {
      const p = !soft ? open : open * 1.7 - 0.45 * far - 0.25 * late(i + s * n, n * 2, k.seed), q = open >= 1 ? open : Math.max(0, Math.min(1, p)), t = q >= 1 ? q : q * q * (3 - 2 * q), edge = s ? k.right[i] : k.left[i], w = tip ? grow * 0.4 : 1.6 * (1 - t) + grow, bump = !soft || open >= 1 ? 0 : Math.sin(Math.PI * Math.min(1, t)) * 34 * lump(i + s * n, n * 2, k.seed);
      (s ? R : L).push(k.mid[i] + (edge - k.mid[i]) * t + (s ? w : -w) + bump, k.y[i]);
    }
  }
  const ring = [...L]; for (let i = R.length - 2; i >= 0; i -= 2) ring.push(R[i], R[i + 1]);
  return line(ring, round);
}
/** Осколок: прямоугольник с неровными краями, углы по часовой стрелке от левого верхнего. */
export function shard(w: number, h: number, r: () => number = Math.random): [number, number][] {
  const j = (n: number) => r() * n; return [[j(12), j(7)], [w * 0.36, j(5)], [w * 0.7, 3 + j(6)], [w - j(10), j(8)], [w - j(5), h * 0.55], [w - j(14), h - j(7)], [w * 0.62, h - j(4)], [w * 0.27, h - 3 - j(5)], [j(9), h - j(6)], [j(5), h * 0.45]];
}
/** Какие направления человек уже открывал: в первый раз разлом раскрывается целиком, потом коротко. */
export const useSeen = create<{ seen: WayId[]; see(id: WayId): void }>()(keep('rift', (set) => ({ seen: [], see: (id) => set((s) => (s.seen.includes(id) ? s : { seen: [...s.seen, id] })) }), (s) => ({ seen: s.seen })));
