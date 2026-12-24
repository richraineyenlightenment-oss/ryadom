// Примеры для показа. Все, кроме Микиты и Матвея, придуманы.
import type { Data } from '@/core/db/local';
import { PEOPLE, THINGS, minutesAgo, row, uid } from '@/core/data/seed';

const m = (n: number) => uid('n', n);
export function messengerSeed(): Data {
  const jacket = uid('k', 20), lev = uid('k', 21), anya = uid('k', 22);
  const talk = (id: string, thing: string, a: string, b: string, state: 'asked' | 'open', at: number) => ({ talk: row('talks', { id, state, thing_id: thing, created_by: a, created_at: minutesAgo(at + 60), last_at: minutesAgo(at) }), members: [row('talk_members', { talk_id: id, profile_id: a, accepted: true }), row('talk_members', { talk_id: id, profile_id: b, accepted: state === 'open' })] });
  const all = [talk(jacket, THINGS.jacket, PEOPLE.anya, PEOPLE.mykyta, 'open', 210), talk(lev, THINGS.beat, PEOPLE.lev, PEOPLE.mykyta, 'asked', 400), talk(anya, THINGS.door, PEOPLE.matvey, PEOPLE.anya, 'open', 1500)];
  return {
    talks: all.map((x) => x.talk), talk_members: all.flatMap((x) => x.members),
    messages: [
      row('messages', { id: m(1), talk_id: uid('k', 1), author_id: PEOPLE.matvey, body: 'Вот здесь хочу, чтобы всё замерло', anchor: { file: uid('f', 900), t: 12 }, created_at: minutesAgo(28) }),
      row('messages', { id: m(2), talk_id: uid('k', 1), author_id: PEOPLE.mykyta, body: 'Да, там как раз провал', quote_id: m(1), created_at: minutesAgo(26) }),
      row('messages', { id: m(3), talk_id: jacket, author_id: PEOPLE.anya, body: 'Полоску не смывай, она держит весь рукав', anchor: { file: uid('f', 14), x: 0.46, y: 0.38 }, created_at: minutesAgo(215) }),
      row('messages', { id: m(4), talk_id: jacket, author_id: PEOPLE.mykyta, body: 'Тогда оставлю и прошью поверх', created_at: minutesAgo(210) }),
      row('messages', { id: m(5), talk_id: lev, author_id: PEOPLE.lev, body: 'Хочу снять под это пустой подъезд. Можно?', created_at: minutesAgo(400) }),
      row('messages', { id: m(6), talk_id: anya, author_id: PEOPLE.matvey, body: 'Забираю дверь. Сделаю её объёмной', created_at: minutesAgo(1560) }),
      row('messages', { id: m(7), talk_id: anya, author_id: PEOPLE.anya, body: 'Только пусть он правда не дойдёт', created_at: minutesAgo(1500) }),
    ],
  };
}
