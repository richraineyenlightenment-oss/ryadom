// Примеры для показа. Берётся из core/data/seed только внутри функции: файлы ссылаются друг на друга.
import { PEOPLE, THINGS, minutesAgo, row, uid } from '@/core/data/seed';
import type { Data } from '@/core/db/local';

export const CREW_CLIP = '00000000-0000-4000-8000-000000790001';
export function seed(): Data {
  const { matvey, mykyta, anya, lev, ira, sonya } = PEOPLE, talk = uid('y', 101), film = uid('y', 2), filmTalk = uid('y', 102);
  const tie = (owner_id: string, person_id: string, kind: string, told = false) => row('ties', { owner_id, person_id, kind, told, created_at: minutesAgo(800) });
  return {
    ties: [tie(matvey, mykyta, 'friend'), tie(mykyta, matvey, 'friend'), tie(ira, matvey, 'friend'), tie(matvey, anya, 'inspires'), tie(matvey, lev, 'learn'), tie(anya, matvey, 'inspires', true), tie(lev, matvey, 'inspires'), tie(sonya, matvey, 'together'), tie(anya, mykyta, 'together')],
    talks: [row('talks', { id: talk, kind: 'circle', state: 'open', thing_id: THINGS.beat, created_by: matvey, last_at: minutesAgo(75) }), row('talks', { id: filmTalk, kind: 'circle', state: 'open', thing_id: THINGS.film, created_by: anya, last_at: minutesAgo(600) })],
    crews: [row('crews', { id: CREW_CLIP, name: 'Клип на «Гнилушки»', thing_id: THINGS.beat, talk_id: talk, created_by: matvey, created_at: minutesAgo(3000) }), row('crews', { id: film, name: 'Кино про дверь', thing_id: THINGS.film, talk_id: filmTalk, created_by: anya, created_at: minutesAgo(900) })],
    crew_members: [
      row('crew_members', { crew_id: CREW_CLIP, profile_id: matvey, part: 'моушн', ok: true, created_at: minutesAgo(3000) }), row('crew_members', { crew_id: CREW_CLIP, profile_id: mykyta, part: 'бит', ok: true, asked_by: matvey, created_at: minutesAgo(2900) }),
      row('crew_members', { crew_id: film, profile_id: anya, part: 'сценарий', ok: true, created_at: minutesAgo(900) }), row('crew_members', { crew_id: film, profile_id: lev, part: 'свет', ok: true, asked_by: anya, created_at: minutesAgo(880) }), row('crew_members', { crew_id: film, profile_id: matvey, asked_by: anya, created_at: minutesAgo(600) }),
    ],
    talk_members: [[talk, matvey], [talk, mykyta], [filmTalk, anya], [filmTalk, lev]].map(([talk_id, profile_id]) => row('talk_members', { talk_id, profile_id, accepted: true })),
    messages: [row('messages', { id: uid('y', 201), talk_id: talk, author_id: mykyta, body: 'Кусок с двенадцатой секунды держи пустым', created_at: minutesAgo(75) })],
    notices: [row('notices', { id: uid('y', 301), owner_id: matvey, kind: 'friend_ask', from_id: ira, created_at: minutesAgo(800) }), row('notices', { id: uid('y', 302), owner_id: matvey, kind: 'crew_ask', from_id: anya, data: { crew: film, title: 'Кино про дверь' }, created_at: minutesAgo(600) })],
  };
}
