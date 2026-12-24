// Примеры откликов всех видов. У тестера (профиль Матвея) своя проба: на ней видно сторону автора.
import { PEOPLE, THINGS, minutesAgo, row, uid } from '@/core/data/seed';
import type { Data } from '@/core/db/local';

/** Не uid('t', …): номера core/data/seed.ts заняты. */
export const PROBE = '00000000-0000-4000-8000-000000720101', POEM = '00000000-0000-4000-8000-000000720102';
export function seed(): Data {
  const { matvey, mykyta, anya, lev, ira, sonya } = PEOPLE, echo = (n: number, part: Parameters<typeof row<'replies'>>[1]) => row('replies', { id: uid('r', n), ...part });
  const probe = 'Это пробный текст.\nПод ним чужие отклики.\nНажми «Да, реально» или ответь словами.', poem = 'Свет выключили в шесть.\nЧайник остыл к семи.\nЯ записала по памяти,\nкак тикают батареи.\n\nУтром включили свет.\nБатареи молчат.';
  const spot = (body: string, q: string) => ({ from: body.indexOf(q), q });
  return {
    things: [
      row('things', { id: PROBE, author_id: matvey, title: 'Проба откликов', craft: 'текст', body: probe, state: 'live', ear: 'answer', poster: 'calm', created_at: minutesAgo(9100), live_at: minutesAgo(9000) }),
      row('things', { id: POEM, author_id: anya, title: 'Без света', craft: 'стих', body: poem, state: 'live', ear: 'answer', hope: 'weak', poster: 'calm', created_at: minutesAgo(9200), live_at: minutesAgo(9150) }),
    ],
    replies: [
      echo(701, { thing_id: PROBE, author_id: ira, tone: 'weak', body: 'Звучит как инструкция. Хочется, чтобы текст был живее', anchor: spot(probe, 'Нажми «Да, реально» или ответь словами.'), created_at: minutesAgo(90) }),
      echo(702, { thing_id: PROBE, author_id: lev, tone: 'hit', body: 'Коротко, сразу понятно, куда попал', anchor: spot(probe, 'Это пробный текст.'), created_at: minutesAgo(80) }),
      echo(703, { thing_id: POEM, author_id: lev, tone: 'hit', body: 'Батареи тикают, а потом молчат. Из-за этого возвращаешься в начало', anchor: spot(poem, 'Я записала по памяти,\nкак тикают батареи.'), helped: true, created_at: minutesAgo(70) }),
      echo(704, { thing_id: POEM, author_id: sonya, tone: 'weak', body: 'Чайник тут как у всех, мимо него проходишь', anchor: spot(poem, 'Чайник остыл к семи.'), answer: 'Да, он для ритма. Поищу другое', answered_at: minutesAgo(50), created_at: minutesAgo(60) }),
      echo(705, { thing_id: THINGS.jacket, author_id: ira, tone: 'hit', body: 'Полоска держит всю спину', anchor: { file: uid('f', 14), x: 0.5, y: 0.45, r: 0.2 }, created_at: minutesAgo(45) }),
      echo(706, { thing_id: THINGS.hum, author_id: mykyta, tone: 'hit', body: 'Весь этот кусок можно взять в бит', anchor: { file: uid('s', 2), t: 14, to: 20 }, helped: true, created_at: minutesAgo(30) }),
    ],
  };
}
