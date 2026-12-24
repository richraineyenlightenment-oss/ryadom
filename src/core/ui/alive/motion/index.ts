// Набор стилей движения и очередь. Стиль держится несколько смен букв, кнопка и раздел берут тот, что выпал сейчас: от нажатия до нового места играет один.
import { clay } from './clay';
import { crack } from './crack';
import { flow } from './flow';
import type { Motion } from './kind';

export type * from './kind';
export const MOTIONS: readonly Motion[] = [clay, crack, flow];

/** Сколько смен букв держится стиль. */
const HOLD = 4;
let bag: Motion[] = [], now: Motion = clay, used = 0;
/** Следующий стиль. Каждый приходит за круг столько раз, сколько записано в often, поэтому ни один не пропадает надолго. */
export function rollMotion(r: () => number = Math.random): Motion {
  if (!bag.length) bag = MOTIONS.flatMap((m) => Array.from({ length: m.often }, () => m)).map((m) => [r(), m] as const).sort((a, b) => a[0] - b[0]).map(([, m]) => m);
  used = 0; now = bag.pop()!; return now;
}
/** Стиль, который играет сейчас. */
export const motionNow = () => now;
/** То же для буквы: после нескольких смен стиль сам уступает следующему. */
export function motionForLetter() { if (++used > HOLD) rollMotion(); return now; }
