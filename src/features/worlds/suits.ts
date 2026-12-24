// Мир из вещи. Краски берутся из того, что человек сделал сам. Только чистые функции, всё проверяется тестами.
import { inkOn, mix, rgb, type Face, type Move, type MotifName, type Texture, type World } from '@/core/design/worlds';
import type { Pixels } from './png';

export const rng = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const hex = (p: number[]) => `#${p.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`;
const sat = (c: string) => { const p = rgb(c), a = Math.max(...p), b = Math.min(...p); return a ? ((a - b) / a) * (a / 255) ** 0.5 : 0; };
export const far = (a: string, b: string) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));
const near = (m: number[], p: number[]) => (m[0] - p[0]) ** 2 + (m[1] - p[1]) ** 2 + (m[2] - p[2]) ** 2;
/** Цвет по кругу, 0…360. */
export function hue(h: number, s = 0.82, l = 0.55) { const k = s * Math.min(l, 1 - l), f = (n: number) => { const q = (n + (((h % 360) + 360) % 360) / 30) % 12; return (l - k * Math.max(-1, Math.min(q - 3, 9 - q, 1))) * 255; }; return hex([f(0), f(8), f(4)]); }
/** Краска кнопки должна звучать: оттенок берётся из вещи, а тусклость убирается. */
export function vivid(c: string) {
  const [r, g, b] = rgb(c).map((v) => v / 255), top = Math.max(r, g, b), low = Math.min(r, g, b), d = top - low; if (d < 0.05) return c;
  const h = (top === r ? ((g - b) / d) % 6 : top === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60;
  return hue(h, Math.min(0.92, (d / (1 - Math.abs(top + low - 1) + 0.001)) * 1.5 + 0.3), Math.min(0.6, Math.max(0.46, (top + low) / 2 + 0.08)));
}

export interface Read { /** От самого частого к редкому. */ colors: string[]; /** 0 гладкая вещь, 1 рваная. */ rough: number; /** Сплошной цвет: на картинке ничего нет. */ flat: boolean }
/** Главные краски: шесть кучек похожих точек. Прозрачное не считаем. */
export function read({ width, height, data }: Pixels): Read {
  const px: number[][] = [], r = rng(7); for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 127) px.push([data[i], data[i + 1], data[i + 2]]);
  if (px.length < 8) return { colors: ['#17130f', '#ffffff'], rough: 0, flat: true };
  let mid = [px[(r() * px.length) | 0]];
  while (mid.length < 6) { let best = px[0], top = -1; for (let i = 0; i < px.length; i += 3) { const q = Math.min(...mid.map((m) => near(m, px[i]))); if (q > top) { top = q; best = px[i]; } } mid.push(best); }
  let size: number[] = [];
  for (let k = 0; k < 9; k++) {
    const sum = mid.map(() => [0, 0, 0, 0]);
    for (const p of px) { let b = 0, top = Infinity; mid.forEach((m, i) => { const q = near(m, p); if (q < top) { top = q; b = i; } }); const s = sum[b]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++; }
    size = sum.map((s) => s[3]); mid = sum.map((s, i) => (s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : mid[i]));
  }
  const list = mid.map((m, i) => ({ c: hex(m), n: size[i] })).filter((x) => x.n).sort((a, b) => b.n - a.n), lum = (i: number) => data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11;
  let rough = 0; for (let y = 0; y < height - 1; y++) for (let x = 0; x < width - 1; x++) { const i = (y * width + x) * 4; rough += Math.abs(lum(i) - lum(i + 4)) + Math.abs(lum(i) - lum(i + width * 4)); }
  return { colors: list.map((x) => x.c), rough: Math.min(1, rough / width / height / 46), flat: list[0].n / px.length > 0.985 };
}
/** У слов и звука картинки нет. Краски считаются из самой вещи, поэтому у каждой они свои. */
export function readWords(text: string): Read { let h = 7; for (const x of text) h = (h * 31 + x.codePointAt(0)!) >>> 0; return { colors: [hue(h % 360), hue((h % 360) + 150 + ((h >> 9) % 60), 0.8, 0.34), hue((h % 360) + 40, 0.9, 0.7), '#17130f'], rough: 0.5, flat: false }; }
export function readWave(wave: number[] | null, seconds: number): Read {
  const w = wave?.length ? wave : [50], mean = w.reduce((s, v) => s + v, 0) / w.length, jump = w.slice(1).reduce((s, v, i) => s + Math.abs(v - w[i]), 0) / w.length, h = (mean * 3.7 + jump * 11 + seconds * 1.3) % 360;
  return { colors: [hue(h, 0.7, 0.14), hue(h, 0.92, 0.56), hue(h + 60, 0.9, 0.62), hue(h + 200, 0.85, 0.5)], rough: Math.min(1, jump / 24), flat: false };
}

export type Cut = 'cut' | 'wheel' | 'print';
const LOOKS: Record<Cut, { fonts: Face[]; tex: Texture[]; motifs: MotifName[]; move: Move[] }> = {
  cut: { fonts: ['dela', 'sofia', 'commissioner'], tex: ['stitch', 'lines', 'paint'], motifs: ['shard', 'pane', 'leaf'], move: ['drift', 'sway'] },
  wheel: { fonts: ['yeseva', 'pangolin', 'unbounded'], tex: ['rainbow', 'gloss', 'moss'], motifs: ['drop', 'comma', 'shroom'], move: ['breathe', 'float'] },
  print: { fonts: ['handjet', 'unbounded', 'sofia'], tex: ['dots', 'blinds', 'glitch'], motifs: ['pixels', 'lamp', 'cup'], move: ['still', 'sway'] },
};
/** Три костюма для одного мира. seed меняет сочетания, краски всегда остаются из вещи. */
export function suits({ colors, rough }: Read, seed = 1, name = ''): World[] {
  const r = rng(seed * 131), hot = [...colors].sort((a, b) => sat(b) - sat(a)), at = <T,>(list: readonly T[]) => list[(seed - 1 + ((r() * 2) | 0)) % list.length];
  return (['cut', 'wheel', 'print'] as const).map((fx, i) => {
    const a = vivid(hot[(seed - 1 + i) % Math.max(1, Math.min(3, hot.length))]), others = hot.filter((c) => far(c, a) > 70), b = others[(i + seed) % Math.max(1, Math.min(3, others.length))] ?? mix(a, inkOn(a), 0.5), l = LOOKS[fx];
    return { a, b, edge: far(a, '#ffffff') > 60 ? a : b, name: name.trim().slice(0, 40), fx, font: at(l.fonts), tex: at(l.tex), motif: at(l.motifs), move: at(l.move), shape: fx === 'cut' ? 0 : fx === 'print' ? 4 : Math.round(38 - rough * 18) };
  });
}
