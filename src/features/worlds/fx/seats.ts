// Где в ленте стоят вещи автора. Чистый расчёт, проверяется тестом.
export interface Seat { x: number; y: number; s: number; left: boolean }
/** Места для вещей автора: у боков, целиком на экране. Число мест зависит от высоты, а не от автора. tall: во сколько раз место выше своей ширины. */
export function seatsOf({ W, top, text, k }: { W: number; top: number; text: number; k: number }, tall = 1): Seat[] {
  const up = top + 70, room = text - 8 - up, s = Math.round(Math.max(52, Math.min(100, W * 0.25, (room * 0.54) / tall)) * (k > 0.5 ? 1 : 0.8)), t = Math.round(s * 0.8);
  if (room < 60) return []; const list: Seat[] = [{ x: W - s - 9, y: up, s, left: false }, { x: 9, y: up + room - s * tall, s, left: true }];
  if (room > (s + t) * tall + 18) list.push({ x: 10, y: up + 4, s: t, left: true }, { x: W - t - 10, y: up + room - t * tall - 2, s: t, left: false });
  return k > 0.5 ? list : list.slice(0, 1);
}
