// Примеры для показа очереди: люди и жалобы придуманы.
import { PEOPLE as P, THINGS as X, minutesAgo, row, uid } from '@/core/data/seed';
import type { Data } from '@/core/db/local';

export function seed(): Data {
  const reply = uid('r', 700), done = uid('d', 1);
  return {
    replies: [row('replies', { id: reply, thing_id: X.film, author_id: P.lev, body: 'Приходи, живу на третьем, код от подъезда скажу тут', created_at: minutesAgo(130) })],
    decisions: [row('decisions', { id: done, moderator_id: P.mykyta, about_id: P.ira, about_name: 'Ира', kind: 'thing', target_id: X.shroom, title: 'Гриб дышит', action: 'warn', rule: 'ai', words: 'Напиши в «Чем сделано», что движение сделала программа.', created_at: minutesAgo(1500), appeal_words: 'Движение нарисовано руками, двенадцать кадров. Могу показать листы.', appeal_at: minutesAgo(200) })],
    reports: [
      row('reports', { id: uid('j', 1), kind: 'reply', target_id: reply, about_id: P.lev, reporter_id: P.anya, reason: 'place', words: 'Тут почти адрес', urgency: 1, created_at: minutesAgo(25), snapshot: { title: 'Три кадра', body: 'Приходи, живу на третьем, код от подъезда скажу тут', thing: X.film } }),
      row('reports', { id: uid('j', 2), kind: 'thing', target_id: X.hum, about_id: P.lev, reporter_id: P.ira, reason: 'stolen', words: 'Кажется, этот гул уже был в чужой библиотеке звуков', urgency: 3, created_at: minutesAgo(300), snapshot: { title: 'Гул подъезда', body: 'Третий этаж, лифт стоит', files: [{ path: 'asset:things/hum', kind: 'image' }] } }),
    ],
    notices: [row('notices', { id: uid('q', 1), owner_id: P.matvey, kind: 'reply', from_id: P.ira, thing_id: X.jacket, data: { reply: uid('r', 1) }, created_at: minutesAgo(50) })],
  };
}
