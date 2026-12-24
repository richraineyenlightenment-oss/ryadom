// Примеры направлений для подставного режима. Каждое направление добавляет сюда одну строку со своим seed.ts.
import type { Data } from '@/core/db/local';
import { seed as circles } from './circles/seed';
import { seed as safety } from './safety/seed';

export const seeds: (() => Data)[] = [
  () => circles(),
  () => safety(),
];
