// Буквы названия: шрифты, начинки и точная ширина. Строка считается заранее, поэтому название всегда помещается целиком и не обрезается.
export const TOP = [...'project'], LOW = [...'Creativity'];
const ORDER = 'projectCaivy';
/** Шрифт, поправка кегля и ширина каждой буквы в долях кегля. Ширины сняты с самих файлов шрифтов. Порядок букв: ORDER. */
export const FACES: readonly [family: string, k: number, wide: readonly number[]][] = [
  ['dela', 0.8, [0.73, 0.58, 0.74, 0.32, 0.72, 0.71, 0.51, 0.94, 0.74, 0.35, 0.70, 0.70]],
  ['unbounded', 0.78, [0.81, 0.55, 0.79, 0.32, 0.73, 0.76, 0.60, 0.93, 0.83, 0.32, 0.77, 0.78]],
  ['yeseva', 0.98, [0.62, 0.51, 0.61, 0.33, 0.56, 0.53, 0.45, 0.65, 0.60, 0.34, 0.56, 0.56]],
  ['handjet', 1.22, [0.41, 0.32, 0.41, 0.18, 0.38, 0.38, 0.29, 0.41, 0.38, 0.18, 0.35, 0.35]],
  ['pangolin', 1.02, [0.47, 0.36, 0.54, 0.23, 0.49, 0.51, 0.40, 0.62, 0.47, 0.18, 0.45, 0.43]],
  ['big', 1.3, [0.39, 0.30, 0.39, 0.20, 0.39, 0.38, 0.32, 0.47, 0.38, 0.20, 0.40, 0.39]],
  ['hand_bold', 1, [0.60, 0.54, 0.65, 0.29, 0.60, 0.53, 0.49, 0.61, 0.68, 0.31, 0.61, 0.61]],
  ['ui_bold', 1, [0.59, 0.41, 0.60, 0.28, 0.53, 0.48, 0.42, 0.68, 0.53, 0.28, 0.54, 0.55]],
  ['sign_glitch', 0.92, [0.66, 0.52, 0.64, 0.34, 0.62, 0.62, 0.53, 0.73, 0.62, 0.32, 0.63, 0.64]],
  ['sign_wet', 0.92, [0.66, 0.52, 0.64, 0.34, 0.62, 0.62, 0.53, 0.73, 0.62, 0.32, 0.63, 0.64]],
  ['sign_pixel', 0.66, [1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 1.00]],
  ['sign_gothic', 1.12, [0.45, 0.36, 0.41, 0.24, 0.36, 0.35, 0.31, 0.69, 0.46, 0.27, 0.45, 0.47]],
  ['sign_monoton', 0.8, [0.78, 0.83, 0.83, 0.39, 0.67, 0.74, 0.59, 0.85, 0.83, 0.34, 0.86, 0.73]],
  ['sign_shade', 0.7, [0.78, 0.84, 0.84, 0.79, 0.75, 0.73, 0.76, 0.73, 0.83, 0.70, 0.83, 0.81]],
  ['sign_type', 1.05, [0.60, 0.60, 0.60, 0.60, 0.60, 0.60, 0.60, 0.60, 0.60, 0.60, 0.60, 0.60]],
  ['sign_serif', 1.08, [0.50, 0.33, 0.50, 0.28, 0.44, 0.44, 0.28, 0.67, 0.44, 0.28, 0.50, 0.50]],
];
export const FILLS = ['ink', 'dots', 'stitch', 'line', 'paint', 'holo', 'hatch', 'raw', 'moss', 'acid', 'fungi', 'moth', 'jacket2', 'dusk'] as const;
export type Fill = (typeof FILLS)[number];
export interface Look { face: number; fill: Fill }
const GOTHIC = FACES.findIndex(([f]) => f === 'sign_gothic'), SERIF = FACES.findIndex(([f]) => f === 'sign_serif'), any = <T,>(a: readonly T[]) => a[(Math.random() * a.length) | 0];

/** Во что одеть букву. Верхняя строка всегда чёрная, у неё меняется только шрифт. У C готического не бывает: в нём её не узнать. */
export function wear(char: string, top: boolean): Look {
  let face = (Math.random() * FACES.length) | 0; if (char === 'C' && face === GOTHIC) face = 0;
  const fill = top ? 'ink' : any(FILLS); return { face: fill === 'raw' ? SERIF : face, fill };
}
/** Ширина буквы при кегле 1, с просветом. */
export const wide = (char: string, face: number) => FACES[face][1] * FACES[face][2][ORDER.indexOf(char)] + 0.05;
/** Где стоят середины букв и какой у строки кегль. room: сколько места по ширине, most: крупнее не делать. */
export function lay(chars: string[], looks: Look[], room: number, most: number) {
  const w = chars.map((c, i) => wide(c, looks[i].face)), sum = w.reduce((a, b) => a + b, 0), size = Math.min(most, room / sum); let x = (room - sum * size) / 2;
  return { size, at: w.map((v) => { const mid = x + (v * size) / 2; x += v * size; return mid; }) };
}
