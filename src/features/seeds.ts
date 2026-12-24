// Примеры направлений для подставного режима. Каждое направление добавляет сюда одну строку со своим seed.ts.
import type { Data } from '@/core/db/local';
import { messengerSeed } from './messenger/seed';

export const seeds: (() => Data)[] = [messengerSeed];
