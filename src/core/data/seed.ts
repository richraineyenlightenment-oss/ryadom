// Начальные данные подставного режима. Микита и Матвей настоящие, остальные придуманы для показа.
import type { Data } from '../db/local';
import type { Json, Row, Table } from '../db/types';
import { SCHEMA } from '../db/schema.gen';
import { LOOKS, STAGES } from '../../features/feed/seed';
import { seeds } from '../../features/seeds';

/** Постоянные id: p — люди, t — вещи, дальше буквы направлений. */
export const uid = (kind: string, n: number) => `00000000-0000-4000-8000-${(kind.charCodeAt(0).toString(16) + String(n).padStart(4, '0')).padStart(12, '0')}`;
export const PEOPLE = { matvey: uid('p', 1), mykyta: uid('p', 2), anya: uid('p', 3), lev: uid('p', 4), ira: uid('p', 5), sasha: uid('p', 6), fresh: uid('p', 7), sonya: uid('p', 8) } as const;
export const THINGS = { beat: uid('t', 1), jacket: uid('t', 2), sketch: uid('t', 3), detail: uid('t', 4), moth: uid('t', 5), dog: uid('t', 6), dusk: uid('t', 7), door: uid('t', 8), film: uid('t', 9), window: uid('t', 10), hum: uid('t', 11), puddle: uid('t', 12), shroom: uid('t', 13), patch: uid('t', 14), pad: uid('t', 15), bag: uid('t', 16), cup: uid('t', 17) } as const;
export const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();

/** Дополнить строку значениями по умолчанию, чтобы в примерах писать только важное. */
export function row<T extends Table>(table: T, part: Partial<Row<T>>): Row<T> {
  const out: Record<string, unknown> = {};
  for (const c of SCHEMA[table].columns as string[]) {
    const d = (SCHEMA[table].defaults as Record<string, 'now' | 'uuid' | 'me' | { value: Json }>)[c], v = (part as Record<string, unknown>)[c];
    if (v === undefined && (d === 'uuid' || d === 'me')) throw new Error(`Пример ${table}: нужен ${c}`);
    out[c] = v !== undefined ? v : d === undefined ? null : d === 'now' ? minutesAgo(60) : (d as { value: Json }).value;
  }
  return out as Row<T>;
}

type P = keyof typeof PEOPLE; type K = keyof typeof THINGS;
const who: [P, Partial<Row<'profiles'>>, Partial<Row<'worlds'>>, string[]][] = [
  ['matvey', { name: 'Матвей', city: 'Киев', can: 'моушн, 3D, реклама', near: 'предметы, которые хочется потрогать', focus: 'делаю моушн' }, { a: '#ff8a1c', b: '#ffe14a', edge: '#ff8a1c', name: 'Твой мир', fx: 'stamp', font: 'unbounded', shape: 30, tex: 'gloss', motif: 'drop', move: 'float', reach: ['spot', 'title', 'gel', 'bits'] }, ['hum', 'play']],
  ['mykyta', { name: 'Микита', city: 'Киев', can: 'биты, шитьё, фото', near: 'след руки, плакаты, лес', focus: 'шью' }, { a: '#e8e2d6', b: '#a08352', edge: '#0a0a0a', name: 'Второй слой', fx: 'glitch', font: 'commissioner', shape: 0, tex: 'glitch', motif: 'pixels', move: 'sway', reach: ['spot', 'title', 'gel', 'bits'], sound_thing_id: THINGS.beat }, ['seam', 'hum', 'alive']],
  ['anya', { name: 'Аня', can: 'сценарии', near: 'истории, где почти ничего не случилось' }, { a: '#ff4fb0', b: '#28c7ff', edge: '#ff4fb0', name: 'Бесконечная дверь', fx: 'trip', font: 'yeseva', shape: 34, tex: 'rainbow', motif: 'door', move: 'float', reach: ['spot', 'title', 'card', 'gel', 'bits'] }, ['quiet']],
  ['lev', { name: 'Лев', can: 'свет, камера, звук', near: 'пустые подъезды и четыре часа дня', takes_orders: true }, { a: '#f2c14e', b: '#235f5e', edge: '#235f5e', name: 'Подъезд', fx: 'lamp', font: 'handjet', shape: 3, tex: 'paint', motif: 'lamp', move: 'drift', reach: ['spot', 'title', 'bits'] }, ['quiet', 'hum']],
  ['ira', { name: 'Ира', can: 'иллюстрация, вышивка', near: 'грибы, нитки, игры' }, { a: '#3f7d2a', b: '#d8274a', edge: '#3f7d2a', name: 'Лес', fx: 'forest', font: 'pangolin', shape: 20, tex: 'moss', motif: 'leaf', move: 'breathe', reach: ['card', 'keys', 'bits'] }, ['play', 'seam']],
  // У Сони одна вещь, а меняет она почти всё: сколько менять, решает автор, а не число вещей.
  ['sonya', { name: 'Соня', can: 'лепить руками', near: 'кривые вещи, которые держать приятно' }, { a: '#c8693c', b: '#5d8f8a', edge: '#c8693c', name: 'Кривая чашка', fx: 'clay', font: 'pangolin', shape: 24, tex: 'gloss', motif: 'cup', move: 'sway', reach: ['back', 'title', 'card', 'gel', 'keys', 'bar', 'bits'] }, ['seam']],
  ['sasha', { name: 'Саша', can: 'сумки', status: 'applied' }, {}, ['seam']],
  ['fresh', { name: 'Новый', status: 'newcomer' }, {}, []],
];
interface T { by: P; on: string[]; art?: string; pic?: [string, 'cut' | 'print' | 'leaf' | 'raw'] | [string, 'cut' | 'print' | 'leaf' | 'raw', string][]; size?: [number, number]; t: Partial<Row<'things'>> & { title: string } }
const what: [K, T][] = [
  ['beat', { by: 'mykyta', on: ['hum', 'alive'], pic: ['things/beat', 'raw'], size: [692, 621], t: { title: 'Гнилушки', kind: 'sound', craft: 'бит', body: 'Бит. Включи и ничего не делай', want: 'together', how: 'Записал ночью, название пришло от грибов на фото', tools: 'Сделал сам, без ИИ', question: 'Кто сделает под это моушн?', poster: 'beat' } }],
  ['jacket', { by: 'mykyta', on: ['seam'], pic: [['photos/jacket-cut', 'cut', 'Сейчас'], ['photos/sketch', 'leaf', 'Рисунок'], ['photos/jacket', 'print', 'Примерка'], ['photos/jacket2', 'print', 'Деталь']], t: { title: 'Пиджак', craft: 'шитьё', body: 'Воротник пока бумажный', want: 'look', question: 'Оставить воротник таким резким?', poster: 'jacket' } }],
  ['sketch', { by: 'mykyta', on: ['seam'], pic: ['photos/sketch', 'leaf'], t: { title: 'Рисунок пиджака', craft: 'рисунок', body: 'С этого листа всё началось' } }],
  ['detail', { by: 'mykyta', on: ['seam'], pic: ['photos/jacket2', 'leaf'], t: { title: 'Полоска', craft: 'ткань', body: 'Меловая линия ещё не смыта' } }],
  ['moth', { by: 'mykyta', on: ['alive'], pic: ['photos/moth', 'print'], t: { title: 'Соседи', craft: 'фото', body: 'Двое на одном цветке, и никто не подвинулся', poster: 'moth' } }],
  ['dog', { by: 'mykyta', on: ['alive'], pic: ['photos/dog', 'print'], t: { title: 'Прогулка', craft: 'фото', body: 'Не в фокусе, зато бежит' } }],
  ['dusk', { by: 'mykyta', on: ['quiet', 'alive'], pic: ['photos/dusk', 'print'], t: { title: 'Закат', craft: 'фото', body: 'Солнце ушло за ёлки', ear: 'share' } }],
  ['door', { by: 'anya', on: ['quiet', 'hum'], t: { title: 'Не дошёл до двери', kind: 'idea', want: 'give', craft: 'идея', body: 'Кино на 12 секунд, в котором никто так и не дошёл до двери', how: 'Сама не сниму. Забирай, если твоё', poster: 'idea' } }],
  ['film', { by: 'anya', on: ['quiet', 'seam'], pic: ['things/film', 'raw'], size: [445, 876], t: { title: 'Три кадра', craft: 'раскадровка', body: 'Дверь подходит сама' } }],
  ['window', { by: 'lev', on: ['quiet'], pic: ['things/window', 'raw'], size: [768, 840], t: { title: 'Четыре часа', craft: 'свет', body: 'Свет, который держится девять минут' } }],
  ['hum', { by: 'lev', on: ['hum'], pic: ['things/hum', 'raw'], size: [762, 558], t: { title: 'Гул подъезда', kind: 'sound', craft: 'звук', body: 'Третий этаж, лифт стоит' } }],
  ['puddle', { by: 'lev', on: ['quiet', 'play', 'hum'], t: { title: 'Город в лужах', kind: 'idea', want: 'give', craft: 'идея', body: 'Снять весь город только в лужах', how: 'Руки заняты другим, а идея хорошая', poster: 'idea' } }],
  ['shroom', { by: 'ira', on: ['alive', 'play'], pic: ['things/shroom', 'raw'], size: [676, 735], t: { title: 'Гриб дышит', craft: 'рисунок', body: 'Дышит, если смотреть долго' } }],
  ['patch', { by: 'ira', on: ['play', 'seam'], pic: ['things/patch', 'raw'], size: [685, 672], t: { title: 'Нашивка', craft: 'вышивка', body: 'Вручается за недоделанное' } }],
  ['pad', { by: 'ira', on: ['play'], t: { title: 'Приём из книги', kind: 'idea', want: 'show', craft: 'приём', body: 'Том Сойер не просил красить забор. Он сделал вид, что это не каждому доверят.', how: 'Где у тебя обязанность, сделай привилегию', poster: 'pad' } }],
  ['cup', { by: 'sonya', on: ['seam'], pic: ['things/cup', 'raw'], size: [576, 515], t: { title: 'Первая чашка', craft: 'керамика', body: 'Кривая. Зато моя', how: 'Круг быстрый, руки пока медленные' } }],
  ['bag', { by: 'sasha', on: ['seam'], pic: ['photos/jacket2', 'leaf'], t: { title: 'Сумка из пальто', state: 'entry', craft: 'шитьё', body: 'Ручка пока на булавке', how: 'Бабушкино пальто не застёгивалось, а ткань жалко. Карман остался на месте.' } }],
];
const WAVE = [65, 57, 66, 60, 63, 63, 66, 75, 72, 73, 27, 70, 63, 76, 66, 69, 67, 67, 67, 67, 74, 40, 62, 65, 79, 69, 84, 69, 68, 90, 67, 62, 66, 68, 68, 59, 73, 69, 69, 67, 57, 65, 55, 16];

function core(): Data {
  const files = what.flatMap(([k, t], i) => {
    const list = !t.pic ? [] : typeof t.pic[0] === 'string' ? [[...(t.pic as [string, string]), '']] : (t.pic as [string, string, string][]);
    return list.map(([path, look, label], n) => row('thing_files', { id: uid('f', i * 10 + n + 1), thing_id: THINGS[k], path: `asset:${path}`, label, sort: n, width: t.size?.[0] ?? null, height: t.size?.[1] ?? null, meta: { look, ...LOOKS[path] } }));
  });
  files.push(row('thing_files', { id: uid('f', 900), thing_id: THINGS.beat, kind: 'audio', path: 'asset:sounds/beat', label: 'Версия 1', sort: 9, meta: { wave: WAVE } }));
  const talk = uid('k', 1);
  return {
    topics: [['seam', 'Роблять руками', 'Делают руками'], ['alive', 'Природа', 'Природа'], ['quiet', 'Кіно', 'Кино'], ['hum', 'Звук', 'Звук'], ['play', 'Ігри', 'Игры']].map(([id, name_uk, name_ru], i) => ({ id, name_uk, name_ru, sort: i + 1 })),
    profiles: who.map(([k, p]) => row('profiles', { id: PEOPLE[k], handle: k, status: 'member', ...p })),
    accounts: who.map(([k]) => row('accounts', { id: PEOPLE[k], ...(k === 'fresh' ? {} : { age_ok_at: minutesAgo(9000), rules_ok_at: minutesAgo(9000) }) })),
    worlds: who.map(([k, , w]) => row('worlds', { id: PEOPLE[k], ...w })),
    moderators: [{ id: PEOPLE.matvey }, { id: PEOPLE.mykyta }],
    profile_topics: who.flatMap(([k, , , on]) => on.map((topic_id, i) => ({ profile_id: PEOPLE[k], topic_id, makes: i === 0 }))),
    things: what.map(([k, { by, t }], i) => row('things', { id: THINGS[k], author_id: PEOPLE[by], state: 'live', created_at: minutesAgo(100 + i * 170), live_at: t.state === 'entry' ? null : minutesAgo(90 + i * 170), stage: STAGES[k] ?? 'new', ...t })),
    thing_topics: what.flatMap(([k, t]) => t.on.map((topic_id) => ({ thing_id: THINGS[k], topic_id }))),
    thing_files: files,
    replies: [row('replies', { id: uid('r', 1), thing_id: THINGS.jacket, author_id: PEOPLE.ira, body: 'Оставь. Бумага делает его острым, ткань всё смягчит', helped: true, created_at: minutesAgo(50) }), row('replies', { id: uid('r', 2), thing_id: THINGS.beat, author_id: PEOPLE.lev, body: 'Здесь можно впустить гул подъезда', anchor: { file: uid('f', 900), t: 12 }, created_at: minutesAgo(40) })],
    talks: [row('talks', { id: talk, state: 'open', thing_id: THINGS.beat, created_by: PEOPLE.matvey, last_at: minutesAgo(30) })],
    talk_members: [PEOPLE.matvey, PEOPLE.mykyta].map((profile_id) => row('talk_members', { talk_id: talk, profile_id, accepted: true })),
    messages: [row('messages', { id: uid('m', 1), talk_id: talk, author_id: PEOPLE.matvey, body: 'Привет. Послушал «Гнилушки», хочу сделать под них моушн', created_at: minutesAgo(35) }), row('messages', { id: uid('m', 2), talk_id: talk, author_id: PEOPLE.mykyta, body: 'Если зацепит, бери любой кусок. Стемы скину', created_at: minutesAgo(30) })],
  };
}

/** Порядок таблиц важен: сначала то, на что ссылаются. */
export function seed(): Data {
  const out: Record<string, unknown[]> = {};
  for (const part of [core(), ...seeds.map((s) => s())]) for (const [t, list] of Object.entries(part)) out[t] = [...(out[t] ?? []), ...(list as unknown[])];
  return out as Data;
}
