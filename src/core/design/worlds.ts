// Мир автора: набор данных, а не код (так требует Apple 2.5.2). Здесь только чистые функции и списки.
export const FACES = {
  commissioner: { family: 'ui_bold', size: 0.86, name: 'Рівна' },
  sofia: { family: 'big', size: 1, name: 'Плакат' },
  dela: { family: 'dela', size: 0.62, name: 'Груба' },
  unbounded: { family: 'unbounded', size: 0.62, name: 'Кругла' },
  yeseva: { family: 'yeseva', size: 0.76, name: 'Мʼяка' },
  handjet: { family: 'handjet', size: 0.94, name: 'Піксель' },
  pangolin: { family: 'pangolin', size: 0.82, name: 'Зошит' },
} as const;
export type Face = keyof typeof FACES;
export const TEXTURES = ['none', 'dots', 'gloss', 'lines', 'blinds', 'stitch', 'glitch', 'rainbow', 'paint', 'moss'] as const;
export type Texture = (typeof TEXTURES)[number];
export const MOVES = ['float', 'sway', 'drift', 'breathe', 'still'] as const;
export type Move = (typeof MOVES)[number];
/** Что мир выпускает на чужой экран. bare: ничего. Сила у всех одна и от числа вещей не зависит, эффект меняет только характер. Рисует их направление «Миры». */
export const EFFECTS = ['bare', 'stamp', 'glitch', 'trip', 'lamp', 'forest', 'clay', 'cut', 'wheel', 'print'] as const;
export type Effect = (typeof EFFECTS)[number];
/** Какие куски чужого экрана мир может поменять. Список и предел одни для всех, выбирает автор. spot и back заменяют друг друга. */
export const PARTS = ['spot', 'back', 'title', 'card', 'gel', 'keys', 'bar', 'bits'] as const;
export type Part = (typeof PARTS)[number];
/** С чего начинает каждый, кто ещё не выбирал. */
export const REACH: Part[] = ['spot', 'title', 'gel', 'bits'];
const WHOLE = new Set<Part>(PARTS.filter((p) => p !== 'spot')), NONE = new Set<Part>(), SOFT: readonly Part[] = ['spot', 'title', 'bits'];
/** Что меняется сейчас. Внутри открытого мира всё: туда человек пришёл сам. will: 0 нет, меньше 1 тихо (кнопки, карточка, панель и весь фон остаются своими), 1 как выбрал автор. */
export function reachOf(world: { reach?: readonly Part[] }, level: number, will = 1): ReadonlySet<Part> {
  if (level === 1) return WHOLE; if (!level || !will) return NONE; const mine = world.reach ?? REACH;
  return new Set(will < 1 ? mine.map((p) => (p === 'back' ? 'spot' : p)).filter((p) => SOFT.includes(p)) : mine);
}
/** Контуры знаков, поле 40×40. */
export const MOTIFS = {
  shard: 'M5 35 13 4l9 13L36 9l-7 26-12-7z',
  drop: 'M20 3c12 0 17 5 17 17s-5 17-17 17S3 32 3 20 8 3 20 3z',
  comma: 'M20 4c9 0 14 6 14 14 0 10-8 17-20 19 4-4 6-7 6-10C12 27 7 22 7 16 7 9 12 4 20 4z',
  pane: 'M4 4h14v14H4zM22 4h14v14H22zM4 22h14v14H4zM22 22h14v14H22z',
  shroom: 'M3 21C3 10 11 4 20 4s17 6 17 17c-3 2-8 3-12 3l3 12H12l3-12c-4 0-9-1-12-3z',
  pixels: 'M3 6h12v5H3zM18 6h5v5h-5zM9 14h26v5H9zM3 22h7v5H3zM14 22h15v5H14zM20 30h17v5H20zM7 30h9v5H7z',
  door: 'M4 38V3h32v35h-6V9H10v29zM14 38V13h12v25z',
  lamp: 'M18 2h4v9c8 1 12 7 12 13H6c0-6 4-12 12-13zM14 27h12c0 8-12 8-12 0z',
  leaf: 'M4 36C2 16 14 4 37 3c1 22-10 33-27 30l-3 5z',
  cup: 'M5 9h23v5c9-2 10 14-1 13-2 5-5 7-10 7C8 34 5 28 5 9zm23 9v5c5 0 5-6 0-5z',
} as const;
export type MotifName = keyof typeof MOTIFS;

export interface World { a: string; b: string; edge: string; name: string; fx: Effect; font: Face; tex: Texture; shape: number; motif: MotifName; move: Move; /** Куски, которые этот мир меняет у других. Пусто: как у всех вначале. */ reach?: Part[]; /** Чей мир. Пусто у примерки, пока вещь не отдана. */ by?: string }
export const PLAIN: World = { a: '#c9ff1f', b: '#ffffff', edge: '#ffffff', name: '', fx: 'bare', font: 'sofia', tex: 'none', shape: 26, motif: 'drop', move: 'float' };

/** Строка из базы может быть новее или старее приложения: незнакомое заменяем обычным. */
export function toWorld(row: { id?: string; a: string; b: string; edge: string; name: string; fx: string; font: string; tex: string; shape: number; motif: string; move: string; reach?: string[] | null } | null | undefined): World {
  if (!row) return PLAIN;
  const pick = <T extends string>(v: string, list: readonly T[], or: T) => (list.includes(v as T) ? (v as T) : or);
  const color = (v: string, or: string) => (/^#[0-9a-f]{6}$/i.test(v) ? v : or);
  return {
    a: color(row.a, PLAIN.a), b: color(row.b, PLAIN.b), edge: color(row.edge, PLAIN.edge), name: row.name, fx: pick(row.fx, EFFECTS, 'stamp'), font: pick(row.font, Object.keys(FACES) as Face[], 'sofia'), tex: pick(row.tex, TEXTURES, 'none'),
    shape: Math.min(40, Math.max(0, Number(row.shape) || 0)), motif: pick(row.motif, Object.keys(MOTIFS) as MotifName[], 'drop'), move: pick(row.move, MOVES, 'float'), reach: row.reach ? PARTS.filter((p) => row.reach!.includes(p) && !(p === 'spot' && row.reach!.includes('back'))) : [...REACH], ...(row.id ? { by: row.id } : {}),
  };
}

// ---------- Краски ----------

export const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const hex = (p: number[]) => `#${p.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`;
export function mix(a: string, b: string, t: number) { const p = rgb(a), q = rgb(b); return hex(p.map((v, i) => v + (q[i] - v) * t)); }
export const alpha = (c: string, t: number) => c.slice(0, 7) + Math.round(Math.min(1, Math.max(0, t)) * 255).toString(16).padStart(2, '0');
const light = (c: string) => { const [r, g, b] = rgb(c).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a: string, b: string) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
/** Цвет букв на краске: берём тот, что читается лучше. */
export const inkOn = (c: string) => (contrast(c, '#0b1200') >= contrast(c, '#ffffff') ? '#0b1200' : '#ffffff');
