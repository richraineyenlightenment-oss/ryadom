import type { Look } from './letters';

/** Вход оставляет здесь букву C, и главный начинает с неё же: слово вырастает из той самой буквы. */
let from: { look: Look } | null = null;
export const arrive = (spot: { look: Look }) => { from = spot; };
export const arriving = () => !!from;
export const landing = () => { const s = from; from = null; return s; };
