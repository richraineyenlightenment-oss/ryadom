// Цвета картинки и её отпечаток по крошечной копии 16 на 16. Считает телефон, без сторонних служб.
export const SIDE = 16;
/** Цвета для «По вайбу»: порядок как в ряду кнопок. Образец показывает кнопка. */
export const TONES = { red: '#d93a36', orange: '#f08a2c', yellow: '#f2cd3b', green: '#4f9a3c', blue: '#3a7fd9', violet: '#7d55cf', pink: '#f06fb0', brown: '#8a5f3f', light: '#f1ece2', dark: '#1d1d22' } as const;
export type Tone = keyof typeof TONES;

export function toneOf(r: number, g: number, b: number): Tone {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, s = max ? d / max : 0;
  if (max < 62) return 'dark';
  if (s < 0.16) return max > 150 ? 'light' : 'dark';
  const h = 60 * (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4);
  if (h >= 12 && h < 50 && (max < 165 || (s < 0.5 && max < 215))) return 'brown';
  if (h < 12 || h >= 345) return s < 0.5 && max > 190 ? 'pink' : 'red';
  return h < 40 ? 'orange' : h < 68 ? 'yellow' : h < 170 ? 'green' : h < 250 ? 'blue' : h < 290 ? 'violet' : 'pink';
}
/** До трёх главных цветов, каждый занимает не меньше восьмой части. Прозрачное не в счёт. */
export function tonesOf(px: ArrayLike<number>): Tone[] {
  const n = new Map<Tone, number>(); let all = 0;
  for (let i = 0; i + 3 < px.length; i += 4) { if (px[i + 3] < 128) continue; all++; const t = toneOf(px[i], px[i + 1], px[i + 2]); n.set(t, (n.get(t) ?? 0) + 1); }
  return [...n].filter(([, k]) => k >= all / 8).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t]) => t);
}
/** Отпечаток: 64 знака «правее светлее или темнее». Пережатая и уменьшенная копия даёт почти тот же. */
export function printOf(px: ArrayLike<number>): string {
  const grey = (x: number, y: number) => { const at = (Math.min(SIDE - 1, y) * SIDE + Math.min(SIDE - 1, x)) * 4, a = px[at + 3] / 255; return (px[at] * 0.299 + px[at + 1] * 0.587 + px[at + 2] * 0.114) * a + 255 * (1 - a); };
  const cell = (x: number, y: number) => { let s = 0; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) s += grey(Math.round((x * (SIDE - 2)) / 8) + i, y * 2 + j); return s; };
  let out = '';
  for (let y = 0; y < 8; y++) { let byte = 0; for (let x = 0; x < 8; x++) byte = byte * 2 + (cell(x + 1, y) > cell(x, y) + 4 ? 1 : 0); out += byte.toString(16).padStart(2, '0'); }
  return out;
}
export const lookMeta = (px: ArrayLike<number> | null) => (px ? { tones: tonesOf(px), print: printOf(px) } : {});

const ABC = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz#$%*+,-.:;=?@[]^_{|}~';
const num = (s: string) => [...s].reduce((n, c) => n * 83 + ABC.indexOf(c), 0);
const line = (v: number) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
const back = (v: number) => { const x = Math.max(0, Math.min(1, v)); return Math.round(255 * (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055)); };
/** Blurhash в точки. На iPhone и Android expo-image сам считает его из файла. */
export function unblur(hash: string): number[] {
  const size = num(hash[0]), nx = (size % 9) + 1, ny = Math.floor(size / 9) + 1, top = (num(hash[1]) + 1) / 166, dc = num(hash.slice(2, 6)), q = (v: number) => Math.sign(v - 9) * ((v - 9) / 9) ** 2 * top;
  const parts = Array.from({ length: nx * ny }, (_, i) => { if (!i) return [line(dc >> 16), line((dc >> 8) & 255), line(dc & 255)]; const v = num(hash.slice(4 + i * 2, 6 + i * 2)); return [q(Math.floor(v / 361)), q(Math.floor(v / 19) % 19), q(v % 19)]; }), out: number[] = [];
  for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) {
    const c = [0, 0, 0];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = Math.cos((Math.PI * x * i) / SIDE) * Math.cos((Math.PI * y * j) / SIDE); parts[j * nx + i].forEach((v, n) => { c[n] += v * k; }); }
    out.push(back(c[0]), back(c[1]), back(c[2]), 255);
  }
  return out;
}
