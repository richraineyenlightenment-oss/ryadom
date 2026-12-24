// Примеры для показа. Берётся из core/data/seed только внутри функции: файлы ссылаются друг на друга.
import { PEOPLE, THINGS, minutesAgo, row, uid } from '@/core/data/seed';
import type { Data } from '@/core/db/local';

export function seed(): Data {
  const { matvey, mykyta, anya, lev, ira } = PEOPLE, { film, patch, jacket, hum } = THINGS, note = uid('k', 5);
  const say = (n: number, by_id: string, about_id: string, body: string, open = minutesAgo(400)) => row('credits', { id: uid('k', n), thing_id: film, by_id, about_id, body, open_at: open, created_at: minutesAgo(500) });
  const step = (n: number, thing_id: string, by_id: string, sort: number, part: Partial<Parameters<typeof row<'thing_steps'>>[1]>) => row('thing_steps', { id: uid('k', 100 + n), thing_id, by_id, sort, created_at: minutesAgo(900 - n), ...part });
  return {
    thing_authors: [row('thing_authors', { thing_id: film, profile_id: lev, part: 'свет', ok: true }), row('thing_authors', { thing_id: film, profile_id: matvey, part: 'объём', ok: true }), row('thing_authors', { thing_id: patch, profile_id: matvey })],
    // Версии нарочно расходятся: так и должно быть видно.
    credits: [say(1, anya, anya, 'Придумала дверь и нарисовала три кадра'), say(2, lev, lev, 'Весь свет, и пауза во втором кадре тоже моя'), say(3, anya, lev, 'Поставил лампу. Паузу мы нашли вместе'), say(4, lev, anya, 'Кадры её, и она же переделала конец в последнюю ночь'), say(5, anya, matvey, 'Собрал дверь в объёме за один вечер', minutesAgo(-2 * 1440))],
    thing_steps: [
      step(1, jacket, mykyta, 1, { kind: 'image', path: 'asset:photos/sketch', body: 'Рисунок' }), step(2, jacket, mykyta, 2, { kind: 'text', body: 'Воротник переделан, на бумаге он держался лучше' }), step(3, jacket, mykyta, 3, { kind: 'image', path: 'asset:photos/jacket', body: 'Примерка' }),
      step(4, hum, lev, 1, { kind: 'text', body: 'Пришёл записать шаги, а лифт гудел громче' }), step(5, hum, lev, 2, { kind: 'audio', path: 'asset:sounds/hum-1', seconds: 32, body: 'Первая запись, телефон лежал на полу' }),
    ],
    notices: [row('notices', { id: uid('k', 201), owner_id: matvey, kind: 'credit', from_id: anya, thing_id: film, data: { credit: note }, created_at: minutesAgo(500) }), row('notices', { id: uid('k', 202), owner_id: matvey, kind: 'credit_ask', from_id: ira, thing_id: patch, created_at: minutesAgo(480) })],
  };
}
