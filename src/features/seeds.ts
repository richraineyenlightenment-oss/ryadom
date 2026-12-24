// Примеры направлений для подставного режима. Каждое направление добавляет сюда одну строку со своим seed.ts.
import type { Data } from '@/core/db/local';
import { seed as circles } from './circles/seed';
import { seed as credits } from './credits/seed';
import { seed as feed } from './feed/seed';
import { messengerSeed } from './messenger/seed';
import { seed as music } from './music/seed';
import { seed as responses } from './responses/seed';
import { seed as safety } from './safety/seed';
import { seed as ties } from './ties/seed';

export const seeds: (() => Data)[] = [
  () => circles(),
  () => credits(),
  () => feed(),
  () => messengerSeed(),
  () => music(),
  () => responses(),
  () => safety(),
  () => ties(),
];
