// Этот файл и core/data/seed.ts ссылаются друг на друга, поэтому всё, что берётся оттуда, вызывается только внутри seed().
import { PEOPLE, THINGS, minutesAgo, row, uid } from '@/core/data/seed';
import type { Data } from '@/core/db/local';

/** Те же id, что в миграции: три круга на старте. */
export const CIRCLES = { seam: '00000000-0000-4000-8000-0000006c0001', quiet: '00000000-0000-4000-8000-0000006c0002', hum: '00000000-0000-4000-8000-0000006c0003' } as const;
type C = keyof typeof CIRCLES; type P = keyof typeof PEOPLE; type K = keyof typeof THINGS;
const crew: Record<C, P[]> = { seam: ['mykyta', 'ira', 'matvey'], quiet: ['anya', 'lev'], hum: ['lev', 'mykyta', 'matvey', 'anya'] };
const shelf: Record<C, K[]> = { seam: ['jacket', 'patch', 'detail', 'sketch'], quiet: ['window', 'film', 'door'], hum: ['beat', 'hum', 'puddle'] };
const said: [C, P, string, number][] = [
  ['seam', 'ira', 'Нашла нитки, которые светятся. Не знаю зачем, но взяла', 300], ['seam', 'mykyta', 'Воротник держится на бумаге третий день', 190],
  ['quiet', 'lev', 'В 16:09 в подъезде опять был тот свет', 240], ['quiet', 'anya', 'Дописала сцену, где никто не входит', 120],
  ['hum', 'lev', 'Записал лифт, который стоит. Он тоже звучит', 200], ['hum', 'mykyta', 'Это ровно до-диез', 170],
];
const inDays = (days: number, hour: number) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(hour, 0, 0, 0); return d.toISOString(); };

export function seed(): Data {
  const talk: Record<C, string> = { seam: uid('l', 101), quiet: uid('l', 102), hum: uid('l', 103) };
  const all = Object.keys(CIRCLES) as C[], now = uid('w', 1), past = uid('w', 2), roof = uid('e', 1), sew = uid('e', 2);
  return {
    talks: all.map((c) => row('talks', { id: talk[c], kind: 'circle', state: 'open', created_by: null, last_at: minutesAgo(Math.min(...said.filter((s) => s[0] === c).map((s) => s[3]))) })),
    circles: all.map((c) => row('circles', { id: CIRCLES[c], topic_id: c, talk_id: talk[c] })),
    circle_members: all.flatMap((c) => crew[c].map((p, i) => row('circle_members', { circle_id: CIRCLES[c], profile_id: PEOPLE[p], joined_at: minutesAgo(9000 - i * 700) }))),
    talk_members: all.flatMap((c) => crew[c].map((p) => row('talk_members', { talk_id: talk[c], profile_id: PEOPLE[p], accepted: true }))),
    messages: said.map(([c, p, body, m], i) => row('messages', { id: uid('l', 201 + i), talk_id: talk[c], author_id: PEOPLE[p], body, created_at: minutesAgo(m) })),
    circle_things: all.flatMap((c) => shelf[c].map((k, i) => row('circle_things', { circle_id: CIRCLES[c], thing_id: THINGS[k], created_at: minutesAgo(400 + i * 300) }))),
    circle_meets: [
      row('circle_meets', { id: roof, circle_id: CIRCLES.hum, author_id: PEOPLE.lev, title: 'Слушаем двор', place: 'Киев, вход у фонтана', note: 'Приноси то, чем пишешь звук, хоть телефон', starts_at: inDays(2, 14) }),
      row('circle_meets', { id: sew, circle_id: CIRCLES.seam, author_id: PEOPLE.ira, title: 'Шьём и слушаем', place: 'Киев, мастерская Иры', note: 'Приноси недоделанное', starts_at: inDays(3, 16) }),
    ],
    meet_people: ([[roof, 'lev'], [roof, 'mykyta'], [sew, 'ira'], [sew, 'mykyta']] as [string, P][]).map(([meet_id, p]) => row('meet_people', { meet_id, profile_id: PEOPLE[p] })),
    waves: [row('waves', { id: now, starts_at: minutesAgo(8), ends_at: minutesAgo(-17) }), row('waves', { id: past, starts_at: minutesAgo(205), ends_at: minutesAgo(180) })],
    wave_people: [
      row('wave_people', { wave_id: now, profile_id: PEOPLE.ira, doing: 'рисует', came_at: minutesAgo(8) }), row('wave_people', { wave_id: now, profile_id: PEOPLE.lev, doing: 'собирает свет', came_at: minutesAgo(7) }), row('wave_people', { wave_id: now, profile_id: PEOPLE.mykyta, doing: 'шьёт', came_at: minutesAgo(4) }),
      row('wave_people', { wave_id: past, profile_id: PEOPLE.ira, doing: 'вышивает', made: 'Гриб получил вторую ножку', photo: 'asset:things/shroom', came_at: minutesAgo(205) }), row('wave_people', { wave_id: past, profile_id: PEOPLE.anya, doing: 'пишет', made: 'Полстраницы. Дверь пока закрыта', came_at: minutesAgo(204) }),
    ],
  };
}
