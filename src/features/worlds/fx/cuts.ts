// Какой кусок какой вещи виден. Отдельно от данных, чтобы проверять тестом.
import { rand } from './shapes';

import type { Thing } from '@/core/ui';

export interface Scene { key: string; uri?: string; word?: string; /** Сама вещь: её можно показать целиком. У черновика её ещё нет. */ thing?: Thing }
export interface Cut { scene: Scene; /** Во сколько раз ближе. */ zoom: number; /** Куда смотрим, от 0 до 1. */ x: number; y: number }
/** Кусок номер i. Сначала вещи по одной, потом они же ближе: даже одна вещь не повторяется. */
export function cutAt(list: Scene[], i: number, seed: string): Cut | null {
  if (!list.length) return null; const deep = ((i / list.length) | 0) + (list.length < 2 ? 1 : 0), r = rand(`${seed}${i}`);
  return { scene: list[i % list.length], zoom: deep ? 1.6 + r() * 1.7 : 1.12, x: deep ? r() : 0.5, y: deep ? r() : 0.5 };
}
/** Чья очередь выглянуть из сетки. Очередь по авторам: десять вещей не дают десять раз. Возвращает номер вещи. */
export function turnOf(authors: string[], turn: number) {
  const people = [...new Set(authors)], who = people[turn % people.length], own = authors.flatMap((a, i) => (a === who ? [i] : []));
  return own[((turn / people.length) | 0) % own.length];
}
