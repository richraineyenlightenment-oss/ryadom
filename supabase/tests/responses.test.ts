import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testDb } from './harness';

let t: Awaited<ReturnType<typeof testDb>>, n = 0, anya: string, lev: string, ira: string;
beforeAll(async () => { t = await testDb(); [anya, lev, ira] = [await t.person('anya'), await t.person('lev'), await t.person('ira')]; }, 60_000);
afterAll(() => t.close());
const fresh = () => t.person(`man${++n}`);
const say = async (who: string, thing: string, over: Record<string, unknown> = {}) => {
  const row: Record<string, unknown> = { thing_id: thing, body: 'Вот тут', ...over }, k = Object.keys(row);
  return (await t.as(who, `insert into replies (${k.join(',')}) values (${k.map((_, i) => `$${i + 1}`).join(',')}) returning id`, Object.values(row).map((v) => (v && typeof v === 'object' ? JSON.stringify(v) : v))))[0].id as string;
};
const sees = async (who: string, id: string) => (await t.as(who, 'select id from replies where id = $1', [id])).length === 1;
const heed = (who: string, id: string, yes: boolean, words = '') => t.as(who, 'select heed($1, $2, $3)', [id, yes, words]);
const file = async (thing: string, kind: string, seconds: number | null = null) => (await t.admin("insert into thing_files (thing_id, kind, path, seconds) values ($1, $2, 'x', $3) returning id", [thing, kind, seconds]))[0].id as string;

describe('автор решает', () => {
  it('«просто делюсь» закрывает новые и прячет старые от посторонних, а потом всё возвращается', async () => {
    const id = await t.thing(anya), r = await say(lev, id, { tone: 'hit' }); expect(await sees(ira, r)).toBe(true);
    await t.as(anya, "update things set ear = 'share' where id = $1", [id]);
    await expect(say(ira, id)).rejects.toThrow('echo_closed');
    expect([await sees(anya, r), await sees(lev, r), await sees(ira, r)]).toEqual([true, true, false]);
    await t.as(anya, "update things set ear = 'read' where id = $1", [id]); expect(await sees(ira, r)).toBe(true);
  });
  it('чужой выбора не меняет, лишних значений нет', async () => {
    const id = await t.thing(anya); expect(await t.as(lev, "update things set ear = 'share' where id = $1 returning id", [id])).toEqual([]);
    await expect(t.as(anya, "update things set ear = 'loud' where id = $1", [id])).rejects.toThrow(/check/); await expect(t.as(anya, "update things set hope = 'praise' where id = $1", [id])).rejects.toThrow(/check/);
  });
  it('старое пожелание «только сильное» больше никого не останавливает', async () => {
    const id = await t.thing(anya, { hope: 'hit' }); await say(lev, id, { tone: 'weak' });
  });
  it('стих помещается', async () => { await t.thing(anya, { body: 'я'.repeat(6000) }); await expect(t.thing(anya, { body: 'я'.repeat(6001) })).rejects.toThrow(/things_body_check/); });
});

describe('«только автору»', () => {
  const show = (who: string | null, id: string, yes = true) => t.as(who, 'select show_reply($1, $2)', [id, yes]);
  it('ответ и «да, реально» не открывают, открывает только «Показать всем»', async () => {
    const id = await t.thing(anya), r = await say(lev, id, { tone: 'weak' }); await heed(anya, r, true, 'Согласна');
    expect([await sees(anya, r), await sees(lev, r), await sees(ira, r)]).toEqual([true, true, false]);
    await show(anya, r); expect(await sees(ira, r)).toBe(true); await show(anya, r, false); expect(await sees(ira, r)).toBe(false);
  });
  it('показать может только автор вещи', async () => {
    const id = await t.thing(anya), r = await say(lev, id, { tone: 'weak' }), open = await say(lev, id);
    for (const [who, x] of [[lev, r], [ira, r], [anya, open]]) await expect(show(who, x)).rejects.toThrow('no_reply');
    await expect(show(null, r)).rejects.toThrow(/permission denied/); await expect(t.as(anya, 'update replies set shown = true where id = $1', [r])).rejects.toThrow(/permission denied/);
    await expect(t.as(lev, "insert into replies (thing_id, body, shown) values ($1, 'x', true)", [id])).rejects.toThrow(/permission denied/);
  });
  it('место не обязательно', async () => {
    const poem = await t.thing(anya, { body: 'Снег идёт' }), pic = await t.thing(anya); await file(pic, 'image');
    for (const id of [poem, pic]) await say(lev, id, { tone: 'weak' });
  });
});

it('место должно быть настоящим', async () => {
  const id = await t.thing(anya, { body: 'Раз 🙂\nдва' }), other = await t.thing(anya), pic = await file(id, 'image'), snd = await file(id, 'audio', 30), alien = await file(other, 'image'), who = await fresh();
  for (const a of [{ file: pic, x: 0.2, y: 1 }, { file: pic, x: 0.2, y: 0.4, r: 0.2 }, { file: snd, t: 0 }, { file: snd, t: 3, to: 9.5 }, { from: 0, q: '🙂\nдва' }]) await say(who, id, { anchor: a });
  const bad = [{}, [], 5, 'x', { file: alien, x: 0, y: 0 }, { file: pic, t: 3 }, { file: snd, x: 0, y: 0 }, { file: pic, x: 2, y: 0 }, { file: pic, x: 0 }, { file: pic, x: '0', y: 0 }, { file: pic, x: 0, y: 0, r: 0.9 }, { file: snd, t: 9, to: 3 }, { file: snd, t: 99 }, { file: snd, t: 1, why: 'обойти' }, { from: 0, q: 'три' }, { from: 0, q: '' }, { from: 0, q: '\n' }, { q: 'два' }, { from: 0, q: 'два', note: 'x' }];
  for (const a of bad) await expect(t.as(ira, "insert into replies (thing_id, body, anchor) values ($1, 'x', $2::text::jsonb)", [id, JSON.stringify(a)]), JSON.stringify(a)).rejects.toThrow('bad_place');
});

it('не больше десяти на вещь и шестидесяти в сутки, а повтор из очереди это дубль', async () => {
  const who = await fresh(), id = await t.thing(anya), first = await say(who, id); for (let i = 0; i < 9; i++) await say(who, id);
  await expect(say(who, id)).rejects.toThrow('too_many'); await expect(say(who, id, { id: first })).rejects.toThrow(/duplicate key/);
  for (let k = 0; k < 5; k++) { const next = await t.thing(lev); for (let i = 0; i < 10; i++) await say(who, next); }
  await expect(say(who, await t.thing(ira))).rejects.toThrow('too_many');
});

describe('ответ автора', () => {
  const echoes = (who: string, id: string) => t.as(who, "select data, seen_at from notices where kind = 'echo' and data ->> 'reply' = $1", [id]);
  it('пишет только автор вещи и только через heed', async () => {
    const id = await t.thing(anya), r = await say(lev, id), own = await say(anya, id);
    for (const [who, x] of [[ira, r], [lev, r], [anya, own]]) await expect(heed(who, x, true)).rejects.toThrow('no_reply');
    await expect(t.as(anya, "update replies set answer = 'x' where id = $1", [r])).rejects.toThrow(/permission denied/); await expect(t.as(lev, "insert into replies (thing_id, body, answer) values ($1, 'x', 'сам себе')", [id])).rejects.toThrow(/permission denied/);
    await expect(t.as(lev, "insert into replies (thing_id, body, helped) values ($1, 'x', false)", [id])).rejects.toThrow(/permission denied/); // поэтому очередь не шлёт значения по умолчанию
    await expect(heed(anya, r, false, 'я'.repeat(501))).rejects.toThrow('too_long'); await expect(t.as(null, 'select heed($1, true)', [r])).rejects.toThrow(/permission denied/);
  });
  it('повод один, новый приходит только с новым', async () => {
    const id = await t.thing(anya), r = await say(lev, id); await heed(anya, r, true); await heed(anya, r, false); expect(await echoes(lev, r)).toEqual([]);
    await heed(anya, r, true); await heed(anya, r, true, 'Спасибо'); expect((await echoes(lev, r)).map((x) => x.data)).toEqual([{ reply: r, yes: true, words: 'Спасибо' }]);
    await t.as(lev, "update notices set seen_at = now() where kind = 'echo'"); await heed(anya, r, true, 'Спасибо'); expect(await echoes(lev, r)).toHaveLength(1); await heed(anya, r, true, 'Переделала'); expect(await echoes(lev, r)).toHaveLength(2);
  });
  it('спрятанному по жалобе не ответить, злые слова видит модератор', async () => {
    const id = await t.thing(anya), r = await say(lev, id); await t.admin("insert into held (kind, target_id) values ('reply', $1)", [r]); await expect(heed(anya, r, true)).rejects.toThrow('no_reply');
    const bad = await say(lev, id, { body: 'Лучше сдохни' }); expect(await t.admin('select reason from reports where target_id = $1', [bad])).toEqual([{ reason: 'abuse' }]); expect(await sees(anya, bad)).toBe(true);
  });
});

it('«помогли» считает вещи, а не нажатия, и не считает свои', async () => {
  const [who, a] = [await fresh(), await fresh()], times = async (by: string) => (await t.as(by, 'select helped_times($1) as n', [who]))[0].n;
  const one = await t.thing(a), two = await t.thing(a); for (const id of [one, one, two]) await heed(a, await say(who, id), true); expect(await times(ira)).toBe(2);
  const team = await t.thing(a); await t.admin('insert into thing_authors (thing_id, profile_id, ok) values ($1, $2, true)', [team, who]); await heed(a, await say(who, team), true); expect(await times(ira)).toBe(2);
  await t.as(ira, 'insert into blocks (blocked_id) values ($1)', [who]); expect(await times(ira)).toBe(0); expect(await times(who)).toBe(2);
  await expect(t.as(null, 'select helped_times($1)', [who])).rejects.toThrow(/permission denied/);
});
