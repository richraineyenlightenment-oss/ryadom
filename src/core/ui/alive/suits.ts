// Облики живых слов. Слово стоит на месте и перескакивает между стилями своей области: «Слушать» между музыкой разных жанров, «Делать» между материалами.
// Здесь только расчёт: слово, облик и размер превращаются в список слоёв с контурами. Рисует Alive.
import { GLYPHS, HEARTS, type FaceId } from '../../design/glyphs.gen';

export type Paint = string | { k: 'dots' | 'cross' | 'sun' | 'grooves' | 'frames'; a: string; b: string };
export interface Layer { d: string; fill?: Paint; stroke?: string; sw?: number; op?: number; dash?: string }
export interface Cell { ch: string; x: number; w: number }
interface Ctx { cells: Cell[]; h: number; dark: boolean; ink: string; back: string; /** Своя случайность: одно слово в одном облике всегда одинаковое. */ r: (n: number) => number; on: (dark: string, light: string) => string; put: (face: FaceId | FaceId[], o?: Put) => string[]; box: (grow?: number, lean?: number) => string[] }
interface Put { /** Отступ внутрь клетки, доля. */ inset?: number; dx?: number; dy?: number; /** Прыгающая строка. */ hop?: number; wide?: number }
export type Suit = (c: Ctx) => Layer[];

const SLOT: Record<string, number> = { ' ': 0.42, М: 1.2, Ш: 1.25, Щ: 1.3, Ж: 1.3, Ю: 1.25, Ы: 1.2, Ф: 1.15, Д: 1.05, О: 1, Л: 1, A: 1, Г: 0.78, Т: 0.9, Р: 0.86, С: 0.88, Е: 0.8, Ь: 0.8, В: 0.88, І: 0.42, Ї: 0.5, I: 0.42, '1': 0.5, J: 0.6, M: 1.2, W: 1.35 };
const num = (v: number) => Math.round(v * 10) / 10, hash = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const lay = new Map<string, string>();
/** Контур из клетки 200x200 в своё место на экране. */
export function place(d: string, x: number, y: number, w: number, h: number) {
  const key = `${d.length}${d.slice(0, 40)}|${num(x)}|${num(y)}|${num(w)}|${num(h)}`, had = lay.get(key); if (had) return had;
  const out = d.replace(/(-?\d+) (-?\d+)/g, (_, a, b) => `${num(x + (a * w) / 200)} ${num(y + (b * h) / 200)}`); if (lay.size > 900) lay.clear(); lay.set(key, out); return out;
}
/** Места букв не зависят от шрифта, поэтому при смене облика слово не скачет. */
export function cellsOf(text: string, w: number, gap = 3): Cell[] {
  const chars = [...text], sum = chars.reduce((s, c) => s + (SLOT[c] ?? 0.92), 0), k = (w - gap * (chars.length - 1)) / sum; let x = 0;
  return chars.map((ch) => { const cell = { ch, x, w: (SLOT[ch] ?? 0.92) * k }; x += cell.w + gap; return cell; });
}
/** Буквы, для которых контуры есть в самых простых шрифтах. */
export const canSpell = (text: string) => [...text].every((c) => c === ' ' || !!GLYPHS.dela[c]);
let gaps = 0;
/** Есть ли у облика все буквы слова. Иначе часть букв взялась бы из чужого шрифта. */
export const fits = (text: string, suit: Suit) => { gaps = 0; dress(text, suit, 100, 40, true); return !gaps; };
const PLAIN: FaceId[] = ['big', 'dela', 'unbounded', 'yeseva', 'ui_bold', 'mono', 'playi', 'tektur'];

export function dress(text: string, suit: Suit, w: number, h: number, dark: boolean, seed = 1): Layer[] {
  const cells = cellsOf(text, w).filter((c) => c.ch !== ' '), r = (n: number) => hash(seed * 7.3 + n * 3.1);
  const put: Ctx['put'] = (face, o = {}) => cells.map((c, i) => {
    let f = Array.isArray(face) ? face[Math.floor(r(i + 40) * 97 + i) % face.length] : face; if (!GLYPHS[f][c.ch]) { gaps++; f = PLAIN[(f.length + i) % PLAIN.length]; }
    const g = GLYPHS[f][c.ch]; if (!g) return ''; const p = (o.inset ?? 0) * Math.min(c.w, h), hop = o.hop ? (r(i + 9) - 0.5) * 2 * o.hop * h : 0, grow = ((o.wide ?? 1) - 1) * c.w;
    return place(g[1], c.x + p + (o.dx ?? 0) - grow / 2, p + (o.dy ?? 0) + Math.max(0, hop), c.w - 2 * p + grow, h - 2 * p - Math.abs(hop));
  });
  const box: Ctx['box'] = (grow = 0, lean = 0) => cells.map((c, i) => { const j = (n: number) => (r(i * 5 + n) - 0.5) * 2 * lean; return `M${num(c.x - grow + j(1))} ${num(-grow + j(2))}L${num(c.x + c.w + grow + j(3))} ${num(-grow + j(4))}L${num(c.x + c.w + grow + j(5))} ${num(h + grow + j(6))}L${num(c.x - grow + j(7))} ${num(h + grow + j(8))}Z`; });
  return suit({ cells, h, dark, ink: dark ? '#ffffff' : '#0b0b0c', back: dark ? '#000000' : '#ffffff', r, on: (a, b) => (dark ? a : b), put, box });
}
const one = (list: string[]) => list.join('');
const deep = (c: Ctx, face: FaceId, top: Paint, side: string, n = 6, step = 1.3): Layer[] => [...Array.from({ length: n }, (_, i): Layer => ({ d: one(c.put(face, { dx: (n - i) * step, dy: (n - i) * step })), fill: side })), { d: one(c.put(face)), fill: top }];
const rainbow = (c: Ctx, list: string[], colors: string[]): Layer[] => { const by = new Map<string, string>(); list.forEach((d, i) => { const k = colors[i % colors.length]; by.set(k, (by.get(k) ?? '') + d); }); return [...by].map(([fill, d]) => ({ d, fill })); };
const split = (c: Ctx, face: FaceId, by = 3): Layer[] => [{ d: one(c.put(face, { dx: -by })), fill: c.on('#00e5ff', '#00b7d6') }, { d: one(c.put(face, { dx: by, dy: 1 })), fill: '#ff1f6b' }, { d: one(c.put(face)), fill: c.ink }];

/** Слушать: разные стили музыки. Имя облика заодно задаёт, как колеблются струны. */
export const LISTEN = {
  punk: (c) => [...rainbow(c, c.box(-1, 5), c.dark ? ['#ffe600', '#ffffff', '#ff3d6e', '#ffffff'] : ['#0b0b0c', '#ffe600', '#0b0b0c', '#ff3d6e']), ...rainbow(c, c.put(['mono', 'playi', 'ui_bold', 'stalin', 'big', 'yeseva'], { inset: 0.12 }), c.dark ? ['#0b0b0c'] : ['#ffffff', '#0b0b0c'])],
  techno: (c) => split(c, 'tektur'),
  disco: (c) => [{ d: one(c.put('unbounded')), fill: { k: 'sun', a: '#ff2b9d', b: '#ffa01f' } }],
  jazz: (c) => rainbow(c, c.put(['playi', 'yeseva'], { hop: 0.16 }), [c.on('#6d9bff', '#1f3fd6'), c.ink, c.on('#ffb84d', '#b4520a')]),
  metal: (c) => [{ d: one(c.put('beast')), fill: c.ink }],
  folk: (c) => [{ d: one(c.put('dela')), fill: { k: 'cross', a: c.on('#ff4a3d', '#c4121a'), b: c.on('#ffffff', '#ffd9c9') } }],
  strings: (c) => [{ d: one(c.put('yeseva')), fill: { k: 'grooves', a: c.ink, b: 'none' } }],
  hiphop: (c) => deep(c, 'wet', c.on('#c9ff1f', '#7a2cff'), c.on('#7a2cff', '#0b0b0c')),
  chip: (c) => deep(c, 'press', c.on('#35f07f', '#0a8a43'), c.on('#0b5a2c', '#9fe8bd'), 2, 3),
  acid: (c) => { const d = one(c.put('puddles', { inset: 0.05 })); return [{ d, stroke: '#ff5a1f', sw: 13 }, { d, stroke: '#ffd400', sw: 8 }, { d, stroke: '#ff2b9d', sw: 3.5 }, { d, fill: c.on('#1a0a3a', '#1a0a3a') }]; },
  vinyl: (c) => [{ d: one(c.put('vinyl')), fill: c.ink }],
  lofi: (c) => [{ d: one(c.put('neucha')), fill: { k: 'dots', a: c.on('#ff9fc4', '#d6417e'), b: c.on('#ffd9e6', '#f07aa8') } }],
} satisfies Record<string, Suit>;
export type Genre = keyof typeof LISTEN;

/** Смотреть: чем и на чём смотрят. */
export const SEE = {
  window: (c) => [{ d: one(c.put('dela')), fill: { k: 'frames', a: '#2f7bff', b: '#ffcf3f' } }],
  film: (c) => [{ d: one(c.box(-1)), fill: c.ink }, { d: one(c.put('big', { inset: 0.13 })), fill: c.back }],
  poster: (c) => [{ d: one(c.put('mono')), fill: { k: 'dots', a: c.on('#4aa3ff', '#0d49d1'), b: c.on('#bfe0ff', '#4aa3ff') } }],
  tape: (c) => split(c, 'mono', 4),
  neon: (c) => { const d = one(c.put('poiret', { inset: 0.05 })); return [{ d, stroke: '#ff2b9d', sw: 12, op: 0.35 }, { d, stroke: '#ff2b9d', sw: 6 }, { d, stroke: c.on('#ffffff', '#7a0a45'), sw: 2, fill: c.on('#ffffff', '#7a0a45') }]; },
  pixel: (c) => rainbow(c, c.put('press'), [c.on('#ffffff', '#0b0b0c'), c.on('#ffcf3f', '#d1410b'), c.on('#53d6ff', '#0d6ad1')]),
  print: (c) => [{ d: one(c.put('hatch')), fill: c.ink }],
  sketch: (c) => { const d = one(c.put('playi', { inset: 0.03 })); return [{ d, stroke: c.ink, sw: 2 }, { d: one(c.put('playi', { inset: 0.03, dx: 4, dy: 3 })), stroke: c.on('#ff7a4a', '#d1410b'), sw: 1.2 }]; },
  cube: (c) => [{ d: one(c.put('iso')), fill: c.ink }],
  glass: (c) => [{ d: one(c.put('gems')), fill: c.on('#8ff0e0', '#07786a') }],
} satisfies Record<string, Suit>;

/** Делать: след руки и материал. */
export const MAKE = {
  half: (c) => { const d = c.put('dela'), n = Math.ceil(d.length * 0.55); return [{ d: one(d.slice(0, n)), fill: c.on('#ff7a4a', '#d63a0b') }, { d: one(d.slice(n)), stroke: c.on('#ff7a4a', '#d63a0b'), sw: 2, dash: '7 5' }]; },
  paper: (c) => [...rainbow(c, c.put(['dela', 'mono', 'stalin'], { dx: 4, dy: 4, inset: 0.02 }), c.dark ? ['#4a3cff', '#e0312b'] : ['#ffb199', '#a9d8ff']), ...rainbow(c, c.put(['dela', 'mono', 'stalin'], { inset: 0.02 }), c.dark ? ['#ffe3cf', '#ffd400', '#7fe0a8'] : ['#d63a0b', '#1b3fd1', '#0b7a4a'])],
  thread: (c) => [{ d: one(c.put('russo')), fill: c.on('#7a2cff', '#ffd400') }, { d: one(c.put('russo', { inset: 0.07 })), stroke: c.on('#ffd9f0', '#7a2cff'), sw: 2.4, dash: '6 5' }],
  paint: (c) => [{ d: one(c.put('wet')), fill: c.on('#ffcf3f', '#c2185b') }],
  pencil: (c) => [{ d: one(c.put('scribble')), fill: c.ink }],
  plan: (c) => { const w = c.cells.at(-1)!, k = c.on('#7fc4ff', '#0d49d1'), W = w.x + w.w; return [{ d: `M0 0H${num(W)}M0 ${num(c.h / 2)}H${num(W)}M0 ${num(c.h)}H${num(W)}${c.cells.map((q) => `M${num(q.x)} -7V${num(c.h + 7)}`).join('')}`, stroke: k, sw: 0.8, op: 0.8 }, { d: one(c.put('unbounded')), stroke: k, sw: 2.4 }]; },
  clay: (c) => [{ d: one(c.put('bubbles', { dy: 4 })), fill: c.on('#9a3d1a', '#7a2a0c') }, { d: one(c.put('bubbles')), fill: c.on('#ffa77f', '#e0683a') }],
  marker: (c) => [{ d: one(c.put('hatch')), fill: c.on('#ff8a5a', '#d1410b') }],
  typed: (c) => [{ d: one(c.put('ptmono', { dx: 2, dy: 1 })), fill: c.ink, op: 0.45 }, { d: one(c.put('ptmono')), fill: c.ink }],
  stencil: (c) => { const w = c.cells.at(-1)!; return [{ d: one(c.put('stalin')), fill: c.on('#35d07f', '#0b7a4a') }, { d: [0.3, 0.64].map((y) => `M-4 ${num(c.h * y)}H${num(w.x + w.w + 4)}`).join(''), stroke: c.back, sw: 4 }]; },
} satisfies Record<string, Suit>;

const CROWD: FaceId[] = ['dela', 'marck', 'mono', 'lobster', 'press', 'playi', 'neucha', 'oi', 'russo', 'yeseva', 'bad', 'unbounded'];
/** Вместе: много людей в одном слове, формы касаются и перекрываются. */
export const TOGETHER = {
  people: (c) => rainbow(c, c.put(CROWD, { wide: 1.06 }), c.dark ? ['#ff8fc0', '#ffcf3f', '#7fb4ff', '#6fe0a8', '#ffffff', '#ff8a5a'] : ['#c2185b', '#8a5a00', '#1b3fd1', '#0b7a4a', '#0b0b0c', '#c43a0b']),
  touch: (c) => { const d = c.put('dela', { wide: 1.3 }); return [0, 1, 2].map((n): Layer => ({ d: one(d.filter((_, i) => i % 3 === n)), fill: (c.dark ? ['#ff8fc0', '#5fa8ff', '#ffd23f'] : ['#d42a78', '#1b3fd1', '#e08a00'])[n], op: 0.8 })); },
  notes: (c) => c.put(['marck', 'bad', 'neucha'], { hop: 0.08 }).map((d) => ({ d, fill: c.ink, stroke: c.ink, sw: 1.6 })),
  stickers: (c) => { const d = c.put('bubbles', { inset: 0.05 }); return [{ d: one(d), stroke: c.on('#ffffff', '#0b0b0c'), sw: 9 }, ...rainbow(c, d, ['#ff5fa2', '#ffcf3f', '#5fd0ff'])]; },
  chat: (c) => [...rainbow(c, c.box(-1.5), c.dark ? ['#7fb4ff', '#ffffff'] : ['#1b3fd1', '#0b0b0c']), { d: one(c.put('ui_bold', { inset: 0.17 })), fill: c.on('#0b0b0c', '#ffffff') }],
  team: (c) => { const d = one(c.put('russo', { inset: 0.05 })); return [{ d, stroke: c.on('#ff5fa2', '#d42a78'), sw: 9 }, { d, stroke: c.back, sw: 4.5 }, { d, fill: c.ink }]; },
  choir: (c) => [0.25, 0.5, 1].map((op, i) => ({ d: one(c.put('lobster', { dx: (2 - i) * 5, dy: (2 - i) * -3 })), fill: i === 2 ? c.ink : c.on('#ff8fc0', '#d42a78'), op })),
  dance: (c) => rainbow(c, c.put('kablammo'), [c.on('#ffd23f', '#a83200'), c.on('#ff8fc0', '#c2185b')]),
} satisfies Record<string, Suit>;

export const SUITS = { see: SEE, listen: LISTEN, make: MAKE, together: TOGETHER, /** Центр это ты: одеваешься во всё, что любишь. */ center: { ...SEE, ...LISTEN, ...MAKE, ...TOGETHER } } as const;
/** C собирает всех: по очереди одевается в каждое направление. */
export const ALL: Suit[] = Object.values(SUITS.center);
/** Спокойный облик: одинаковый у всех слов, чтобы их сначала прочли. */
export const REST: Suit = (c) => [{ d: one(c.put('unbounded')), fill: c.ink }];
/** Проход сквозь букву: контур и точка, к которой летим. */
export function gateOf(ch: string) { const c = HEARTS[ch] ? ch : 'C'; return { d: GLYPHS.dela[c][1], heart: HEARTS[c] }; }
