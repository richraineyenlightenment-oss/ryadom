import type { Data } from '@/core/db/local';
import { PEOPLE, THINGS, minutesAgo, row, uid } from '@/core/data/seed';

// Гул синтезирован для показа. Песня настоящая: ONUKA, Time (адрес со страницы Shazam). Ставит её на полку придуманная Аня.
const WAVES = [[33, 69, 90, 95, 96, 98, 97, 96, 97, 99, 98, 100, 98, 98, 97, 97, 96, 97, 98, 97, 96, 98, 98, 99, 97, 96, 97, 97, 97, 97, 97, 98, 99, 97, 99, 98, 100, 98, 91, 79, 65, 49, 31, 10], [25, 53, 67, 72, 72, 74, 73, 72, 73, 74, 73, 75, 74, 74, 78, 76, 90, 100, 99, 99, 99, 100, 100, 99, 99, 99, 99, 100, 99, 94, 79, 80, 75, 73, 74, 74, 75, 73, 68, 59, 49, 37, 24, 8]];
export const seed = (): Data => ({
  thing_files: ['Лифт стоит', 'Лифт поехал'].map((label, i) => row('thing_files', { id: uid('s', i + 1), thing_id: THINGS.hum, kind: 'audio', path: `asset:sounds/hum-${i + 1}`, label, sort: 9 + i, seconds: 32, meta: { wave: WAVES[i], own: true } })),
  replies: [row('replies', { id: uid('s', 11), thing_id: THINGS.hum, author_id: PEOPLE.anya, body: 'Вот здесь кто-то уехал, и стало пусто', anchor: { file: uid('s', 2), t: 23 }, created_at: minutesAgo(20) })],
  songs: [row('songs', { id: uid('s', 21), owner_id: PEOPLE.anya, service: 'apple', url: 'https://music.apple.com/us/song/1650328610', title: 'Time', artist: 'ONUKA', why: 'Под неё дверь подходит сама', created_at: minutesAgo(300) })],
});
