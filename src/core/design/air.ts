// Краски воздуха. Чистые функции: берём у автора только оттенок, а яркость у всех одна, поэтому никто не громче других.
import type { SkinId } from './tokens';
import { rgb } from './worlds';

export function hsl(c: string): [h: number, s: number, l: number] {
  const [r, g, b] = rgb(c).map((v) => v / 255), max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
  if (!d) return [0, 0, l];
  return [(max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60, d / (1 - Math.abs(2 * l - 1)), l];
}
export function fromHsl(h: number, s: number, l: number) {
  const f = (n: number) => { const k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); };
  return `#${f(0)}${f(8)}${f(4)}`;
}
/** Цвет, каким он становится в дымке. light: насколько светлый, если нужен не обычный. */
export function airy(c: string, skin: SkinId, light?: number) { const [h, s] = hsl(c); return skin === 'lack' ? fromHsl(h, Math.max(0.55, Math.min(0.9, s)), light ?? 0.27) : fromHsl(h, h > 18 && h < 64 ? 0.98 : Math.max(0.72, Math.min(0.95, s)), light ?? 0.73); }

export const DAWN = ['#ff8f6b', '#38bdf0', '#b7e02e', '#a87bff'];
/** Из цветов каждого мира берём живой и не похожий на уже взятые: воздух дня всегда разный по оттенку. Чёрный и серый оттенка не дают. both: оба цвета одного автора. */
export function airOf(worlds: readonly { a: string; b: string; edge: string }[], both = false): string[] {
  const live = (c: string) => { const [, s, l] = hsl(c); return s * (1 - Math.abs(2 * l - 1)); }, apart = (a: string, b: string) => { const d = Math.abs(hsl(a)[0] - hsl(b)[0]); return Math.min(d, 360 - d) / 180; }, out: string[] = [];
  for (const { a, b, edge } of worlds) {
    const list = [a, b, edge].filter((c) => live(c) > 0.08).sort((p, q) => live(q) - live(p)); if (!list.length) continue;
    if (both) { out.push(list[0], list.find((c) => apart(c, list[0]) > 0.08) ?? list[0]); continue; }
    const far = (c: string) => live(c) * 0.3 + Math.min(1, ...out.map((o) => apart(o, c))); out.push(list.reduce((best, c) => (far(c) > far(best) ? c : best)));
  }
  return out.length ? out : DAWN;
}
