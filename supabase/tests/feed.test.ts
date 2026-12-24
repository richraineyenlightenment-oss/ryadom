import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PEOPLE, THINGS, row, seed } from '../../src/core/data/seed';
import { createLocalDb } from '../../src/core/db/local';
import '../../src/features/feed/pick';
import { samePrint } from '../../src/features/feed/twins';
import { printOf, SIDE, toneOf } from '../../src/features/feed/tone';
import { testDb, type Row } from './harness';

let t: Awaited<ReturnType<typeof testDb>>;
beforeAll(async () => { t = await testDb(); }, 60_000);
afterAll(() => t.close());
type Db = typeof t;
const more = async (who: string, { anew = false, upto = 0, on = t }: { anew?: boolean; upto?: number; on?: Db } = {}) => (await on.as(who, 'select feed_more($1, $2) as n', [anew, upto]))[0].n as number;
const picks = (who: string, on: Db = t) => on.as(who, 'select thing_id as thing, why, topic_id as topic, place, cup from feed_picks where current order by place');
const end = async (who: string, on: Db = t) => Math.max(0, ...(await picks(who, on)).map((p) => p.place));
const hook = async (who: string, thing: string, on: Db = t) => (await on.as(who, 'select hook($1) as yes', [thing]))[0].yes as boolean;
const score = async (thing: string, on: Db = t) => (await on.admin('select s.* from feed_scores s join feed_roots r on r.root = s.root where r.thing_id = $1', [thing]))[0];
const stage = async (thing: string) => (await t.admin('select stage from things where id = $1', [thing]))[0].stage;
/** Поставить счёт вещи и пересчитать метку. */
const weigh = async (thing: string, [fs, fh, ns, nh]: number[]) => { await t.admin('update feed_scores s set fans_seen = $2, fans_hooked = $3, new_seen = $4, new_hooked = $5 from feed_roots r where r.root = s.root and r.thing_id = $1', [thing, fs, fh, ns, nh]); await t.admin('select private.restage((select root from feed_roots where thing_id = $1))', [thing]); return stage(thing); };

describe('порции', () => {
  it('идут одна за другой без повторов, потом уже виденное с самого давнего', async () => {
    const on = await testDb();
    try {
      const me = await on.person('reader'), all: string[] = [];
      for (let i = 0; i < 5; i++) { const a = await on.person(`many${i}`); for (let k = 0; k < 4; k++) all.push(await on.thing(a, { title: `${i}-${k}` })); }
      expect(await more(me, { on })).toBe(8); expect(await more(me, { upto: await end(me, on), on })).toBe(8); expect(await more(me, { upto: await end(me, on), on })).toBe(4);
      const list = await picks(me, on); expect(new Set(list.map((p) => p.thing)).size).toBe(20); expect(list.map((p) => p.place)).toEqual([...list.keys()].map((i) => i + 1));
      const first = await on.admin('select count(distinct author_id)::int as n from things where id = any($1)', [list.slice(0, 5).map((p) => p.thing)]); expect(first[0].n).toBe(5);
      expect(await more(me, { upto: 20, on })).toBe(0); // всё уже в списке: дальше экран ходит по кругу сам
      expect(await more(me, { anew: true, upto: 20, on })).toBe(8); const again = await picks(me, on); expect(again.map((p) => p.thing)).toEqual(list.slice(0, 8).map((p) => p.thing)); expect(again.every((p) => p.why === 'again')).toBe(true);
      const drop = await on.thing(await on.person('late')); await more(me, { anew: true, upto: 28, on }); expect((await picks(me, on))[0]).toMatchObject({ thing: drop, why: 'first' });
    } finally { await on.close(); }
  }, 60_000);
  it('недолистанное возвращается как новое и в счёт не идёт', async () => {
    const on = await testDb();
    try {
      const me = await on.person('viewer'); for (let i = 0; i < 6; i++) await on.thing(await on.person(`maker${i}`));
      await more(me, { on }); const was = await picks(me, on); await more(me, { anew: true, upto: was[1].place, on }); const now = await picks(me, on);
      expect(now.slice(0, 4).map((p) => p.thing).sort()).toEqual(was.slice(2).map((p) => p.thing).sort()); expect(now.slice(4).map((p) => p.why)).toEqual(['again', 'again']);
      expect(await Promise.all(was.map(async (p) => (await score(p.thing, on)).new_seen))).toEqual([1, 1, 0, 0, 0, 0]);
    } finally { await on.close(); }
  }, 60_000);
  it('времени показа нет ни в одной таблице ленты', async () => {
    expect((await t.admin("select column_name from information_schema.columns where table_schema = 'public' and table_name = 'feed_picks'")).map((c) => c.column_name).sort()).toEqual(['counted', 'cup', 'current', 'owner_id', 'place', 'thing_id', 'topic_id', 'why']);
  });
  it('свои первыми, причина названа, заблокированных нет', async () => {
    const [me, idol, friend, near, foe] = [await t.person('me1'), await t.person('idol1'), await t.person('friend1'), await t.person('near1'), await t.person('foe1')];
    const [z, a, b, c] = [await t.thing(idol), await t.thing(friend), await t.thing(near), await t.thing(foe)];
    await t.admin("insert into thing_topics values ($1, 'hum')", [b]); await t.admin("update things set stage = 'plain' where id = $1", [b]); await t.as(me, "insert into profile_topics (topic_id) values ('hum')");
    await t.as(me, "select set_tie($1, 'inspires', true, false)", [idol]); await t.as(me, "insert into marks (part, from_id) values ('font', $1)", [friend]); await t.as(foe, 'insert into blocks (blocked_id) values ($1)', [me]);
    await more(me); const day = await picks(me);
    expect(day.find((p) => p.thing === z)).toMatchObject({ why: 'follow', cup: 'fans' }); expect(day.find((p) => p.thing === a)).toMatchObject({ why: 'mark', cup: 'strangers' }); expect(day.find((p) => p.thing === b)).toMatchObject({ why: 'topic', topic: 'hum' }); expect(day.map((d) => d.thing)).not.toContain(c);
  });
  it('меньше такого: человек не приходит, тема не чаще одной на порцию', async () => {
    const [me, a, b] = [await t.person('me2'), await t.person('anna2'), await t.person('bob2')];
    const mine = [await t.thing(a), await t.thing(b)]; for (const x of mine) await t.admin("insert into thing_topics values ($1, 'play')", [x]);
    await t.as(me, "insert into feed_less (topic_id) values ('play')"); await t.as(me, 'insert into feed_less (person_id) values ($1)', [a]);
    const other = await t.thing(await t.person('cat2')); await t.admin("insert into thing_topics values ($1, 'play')", [other]);
    await more(me); const got = (await picks(me)).map((d) => d.thing); expect(got).not.toContain(mine[0]); expect([mine[1], other].filter((x) => got.includes(x)).length).toBeLessThanOrEqual(1);
  });
  it('много работ и громкое имя не занимают место новичка', async () => {
    const real = await testDb();
    try {
      const me = await real.person('viewer'), one = await real.thing(await real.person('novice'), { live_at: '2026-01-01' });
      for (let i = 0; i < 7; i++) { const a = await real.person(`veteran${i}`); for (let k = 0; k < 9; k++) await real.thing(a); await real.as(me, 'insert into marks (part, from_id) values ($1, $2) on conflict do nothing', ['color', a]); }
      await real.admin("update things set stage = 'praised' where id <> $1", [one]);
      await more(me, { on: real }); const day = await picks(me, real); expect(day).toHaveLength(8); expect(day.map((d) => d.thing)).toContain(one);
      expect((await real.admin('select count(distinct author_id)::int as n from things where id = any($1)', [day.map((d) => d.thing)]))[0].n).toBe(8);
      await real.as(me, "insert into profile_topics (topic_id) values ('hum')"); const [novice] = await real.admin('select author_id as id from things where id = $1', [one]);
      await real.admin("insert into thing_topics select id, 'play' from things where author_id <> $1", [novice.id]); await real.admin("insert into thing_topics select id, 'hum' from things");
      expect((await real.as(me, 'select person from kin()'))[0].person).toBe(novice.id);
      expect((await real.as(me, 'select * from fresh_names() as id')).map((r) => r.id)).toEqual([one]);
    } finally { await real.close(); }
  }, 60_000);
  it('старая непоказанная вещь идёт раньше свежей, которую уже показали', async () => {
    const on = await testDb();
    try {
      const me = await on.person('viewer'), old = await on.thing(await on.person('old'), { live_at: '2025-01-01' });
      for (let i = 0; i < 12; i++) { const x = await on.thing(await on.person(`author${i}`)); await on.admin('update feed_scores set new_seen = 5 where root = $1', [x]); }
      await more(me, { on }); expect((await picks(me, on))[0].thing).toBe(old);
    } finally { await on.close(); }
  }, 60_000);
  it('чужая лента, отметки и счёт не видны и не подделываются', async () => {
    const [me, spy] = [await t.person('me3'), await t.person('spy3')]; await more(me); const mine = await t.thing(me), alien = await t.thing(spy); await hook(me, alien);
    expect(await t.as(spy, 'select * from feed_picks where owner_id = $1', [me])).toEqual([]); expect(await t.as(spy, 'select * from feed_tastes where owner_id = $1', [me])).toEqual([]);
    expect(await t.as(spy, 'select * from feed_hooks')).toEqual([]); // автор видит число, но не имена
    expect(await t.as(spy, 'select hooks from thing_score($1)', [alien])).toEqual([{ hooks: 1 }]); expect(await t.as(me, 'select * from thing_score($1)', [alien])).toEqual([]);
    for (const table of ['feed_scores', 'feed_roots', 'feed_prints']) await expect(t.as(spy, `select * from ${table}`)).rejects.toThrow(/permission denied/);
    await expect(t.as(spy, 'insert into feed_hooks (thing_id) values ($1)', [mine])).rejects.toThrow(/permission denied/);
    await expect(t.as(me, "update things set stage = 'praised' where id = $1", [mine])).rejects.toThrow(/permission denied/); await expect(t.as(me, "insert into things (title, stage) values ('Я', 'praised')")).rejects.toThrow(/permission denied/);
    await expect(t.as(spy, 'insert into feed_less (owner_id, person_id) values ($1, $2)', [me, spy])).rejects.toThrow(/row-level security/);
    await expect(t.as(me, 'update feed_tastes set counted = 0')).rejects.toThrow(/permission denied/); await expect(t.as(me, 'delete from feed_picks')).rejects.toThrow(/permission denied/);
    await expect(t.as(null, 'select feed_more(true, 0)')).rejects.toThrow(/permission denied/); await expect(t.as(me, 'select private.restage($1)', [mine])).rejects.toThrow(/permission denied/);
    await t.as(me, 'update feed_tastes set reach = 2');
  });
});

describe('оценка людьми', () => {
  it('в долю идёт только показ из ленты: друг, команда и пришедший по ссылке не считаются', async () => {
    const [me, author, pal, link, mate] = [await t.person('some_m6'), await t.person('some_a6'), await t.person('some_p6'), await t.person('some_l6'), await t.person('some_t6')], x = await t.thing(author);
    await t.admin("insert into ties (owner_id, person_id, kind) values ($1, $2, 'friend'), ($2, $1, 'friend')", [pal, author]); await t.admin('insert into thing_authors (thing_id, profile_id, ok) values ($1, $2, true)', [x, mate]);
    const show = async (who: string) => { for (let k = 0; k < 9; k++) { if ((await picks(who)).some((p) => p.thing === x)) return; await more(who, { upto: await end(who) }); } throw new Error('не показали'); };
    await show(me); await show(pal); const base = await score(x);
    expect(await hook(link, x)).toBe(true); expect(await hook(pal, x)).toBe(true); expect(await score(x)).toMatchObject({ new_seen: base.new_seen, new_hooked: 0, fans_hooked: 0 });
    expect(await hook(me, x)).toBe(true); expect(await score(x)).toMatchObject({ new_seen: base.new_seen + 1, new_hooked: 1 }); await more(me, { upto: await end(me) }); expect((await score(x)).new_seen).toBe(base.new_seen + 1);
    expect((await t.as(author, 'select hooks from thing_score($1)', [x]))[0].hooks).toBe(3); expect(await hook(me, x)).toBe(false); expect((await score(x)).new_hooked).toBe(0);
    await expect(hook(author, x)).rejects.toThrow(/own_thing/); await expect(hook(mate, x)).rejects.toThrow(/own_thing/); await expect(hook(await t.person('some_n6', 'newcomer'), x)).rejects.toThrow(/not_member/);
  }, 30_000);
  it('двадцать отметок в сутки', async () => {
    const me = await t.person('fan7'), a = await t.person('some_a7'), all = []; for (let i = 0; i < 21; i++) all.push(await t.thing(a));
    for (const x of all.slice(0, 20)) await hook(me, x); await expect(hook(me, all[20])).rejects.toThrow(/too_many_hooks/); await hook(me, all[0]); expect(await hook(me, all[20])).toBe(true);
  });
  it('пустое листание не топит чужую долю: не больше 400 показов в сутки от человека', async () => {
    const [me, a] = [await t.person('some_m8'), await t.person('some_a8')], x = await t.thing(a); await more(me); await t.admin("update feed_tastes set day = (now() at time zone 'utc')::date, counted = 400 where owner_id = $1", [me]);
    await t.admin("delete from feed_picks where owner_id = $1", [me]); await t.admin("insert into feed_picks (owner_id, thing_id, place, why, cup) values ($1, $2, 1, 'new', 'strangers')", [me, x]); await more(me, { upto: 1 }); expect((await score(x)).new_seen).toBe(0);
  });
  it('две чаши: слава сама по себе ничего не даёт и ничего не отнимает', async () => {
    const star = await t.person('mercury'), novice = await t.person('novice9'), x = await t.thing(star), y = await t.thing(novice); for (let i = 0; i < 3; i++) await t.thing(star);
    expect(await weigh(y, [0, 0, 19, 19])).toBe('new'); // первые двадцать показов метку не решают
    expect(await weigh(y, [0, 0, 30, 13])).toBe('rising'); expect(await weigh(y, [0, 0, 30, 4])).toBe('plain');
    expect(await weigh(x, [5000, 1500, 0, 0])).toBe('plain'); // много отметок, но доля обычная для подписчиков
    expect(await weigh(x, [5000, 1500, 100, 60])).toBe('praised'); // подписчики как обычно, незнакомых зацепило сильно
    const z = await t.thing(star); expect(await weigh(z, [5000, 4000, 0, 0])).toBe('praised'); // незнакомых почти не осталось: решают подписчики
    expect(await weigh(y, [0, 0, 100, 50])).toBe('praised'); expect(await weigh(y, [0, 0, 1000, 50])).toBe('praised'); // признание не отбирают
    expect((await t.as(novice, "select data ->> 'stage' as stage from notices where kind = 'stage' order by created_at")).map((n) => n.stage)).toEqual(['rising', 'praised']);
  });
});

describe('повторы', () => {
  const pic = (print: string, over: Row = {}) => ({ kind: 'image', path: 'x', meta: JSON.stringify({ print }), ...over });
  const put = async (author: string, file: Row, over: Row = {}) => { const id = await t.thing(author, { state: 'draft', ...over }), row = { thing_id: id, ...file }, keys = Object.keys(row); await t.admin(`insert into thing_files (${keys.join(',')}) values (${keys.map((_, i) => `$${i + 1}`).join(',')})`, Object.values(row)); await t.admin("update things set state = 'live' where id = $1", [id]); return id; };
  const root = async (x: string) => (await t.admin('select root from feed_roots where thing_id = $1', [x]))[0].root;
  it('пережатая копия продолжает счёт и метку, даже если первую удалили', async () => {
    const a = await t.person('twin1'), me = await t.person('eye1'), one = await put(a, pic('0f3355aa0f3355aa')); await weigh(one, [0, 0, 100, 60]);
    const two = await put(a, pic('0f3355aa0f3355ab')); expect(await root(two)).toBe(one); expect(await stage(two)).toBe('praised'); expect((await t.as(a, 'select twin, shown from thing_score($1)', [two]))[0]).toEqual({ twin: one, shown: 100 });
    for (let i = 0; i < 12; i++) await more(me, { upto: await end(me) }); expect((await picks(me)).filter((p) => p.thing === one || p.thing === two).map((p) => p.thing)).toEqual([two]);
    await t.admin('delete from things where id = any($1)', [[one, two]]); expect(await root(await put(a, pic('0f3355aa0f3355aa')))).toBe(one);
  }, 30_000);
  it('правка, другая картинка и почти пустая картинка не повтор', async () => {
    const a = await t.person('twin2'), one = await put(a, pic('ff00ff00ff00ff00')), two = await put(a, pic('ff00ff0000ff00ff')); expect(await root(two)).toBe(two); expect(await root(one)).toBe(one);
    expect(await root(await put(a, pic('0000000000000000')))).not.toBe(await root(await put(a, pic('0000000000000000'))));
  });
  it('подменить картинку после выхода не поможет', async () => {
    const a = await t.person('twin3'), one = await put(a, pic('123456789abcdef0')), two = await put(a, pic('fedcba9876543210')); await t.admin(`update thing_files set meta = '{"print":"123456789abcdef0"}' where thing_id = $1`, [two]); expect(await root(two)).toBe(one);
  });
  it('звук сверяется по длине и волне, текст по словам', async () => {
    const a = await t.person('twin4'), wave = Array.from({ length: 44 }, (_, i) => (i * 37) % 100), sound = (w: number[], seconds: number) => ({ kind: 'audio', path: 's', seconds, meta: JSON.stringify({ wave: w }) });
    const one = await put(a, sound(wave, 61)); expect(await root(await put(a, sound(wave.map((v) => Math.min(100, v + 1)), 61.1)))).toBe(one); expect(await root(await put(a, sound(wave, 75)))).not.toBe(one); expect(await root(await put(a, sound([...wave].reverse(), 61)))).not.toBe(one);
    const words = 'Дверь открылась сама, и за ней снова была дверь, только меньше', poem = await t.thing(a, { body: words }); expect(await root(await t.thing(a, { body: `${words.toUpperCase()}!!` }))).toBe(poem);
  });
  it('копию у другого автора видит модератор, сама она не прячется', async () => {
    const [a, thief] = [await t.person('owner5'), await t.person('thief5')], one = await put(a, pic('5a5a3c3c99990f0f'), { live_at: '2026-01-01' }), copy = await put(thief, pic('5a5a3c3c99990f0f'));
    expect(await root(copy)).toBe(copy); expect((await t.admin('select state from things where id = $1', [copy]))[0].state).toBe('live');
    expect(await t.admin("select target_id, about_id, reason::text, reporter_id, snapshot ->> 'same_as' as same from reports where reason = 'stolen' and target_id = any($1)", [[one, copy]])).toEqual([{ target_id: copy, about_id: thief, reason: 'stolen', reporter_id: null, same: one }]);
  });
  it('телефон и база сравнивают одинаково', async () => {
    const wave = Array.from({ length: 20 }, (_, i) => i * 5).join(','), near = wave.replace('5,10', '15,20');
    for (const [kind, a, x, b, y] of [['image', '0f0f0f0f0f0f0f0f', null, '0f0f0f0f0f0f0f00', null], ['image', '0f0f0f0f0f0f0f0f', null, '0f0f0f0f0f0f0ff0', null], ['audio', wave, 10, near, 10.2], ['audio', wave, 10, wave, 11], ['audio', wave, 10, `${wave},7`, 10], ['text', 'а', null, 'б', null]] as const)
      expect(samePrint({ kind, print: a, seconds: x }, { kind, print: b, seconds: y }), `${kind} ${b}`).toBe((await t.admin('select private.same_print($1, $2, $3, $4, $5, 5) as same', [kind, a, x, b, y]))[0].same);
  });
});

describe('цвет и отпечаток', () => {
  const paint = (at: (x: number, y: number) => number[]) => Array.from({ length: SIDE * SIDE }, (_, i) => [...at(i % SIDE, Math.floor(i / SIDE)), 255]).flat();
  it('названия цветов и устойчивый отпечаток', () => {
    expect([[220, 30, 30], [240, 140, 40], [60, 130, 220], [120, 85, 55], [240, 238, 230], [20, 20, 25], [245, 150, 190]].map(([r, g, b]) => toneOf(r, g, b))).toEqual(['red', 'orange', 'blue', 'brown', 'light', 'dark', 'pink']);
    const art = (x: number, y: number) => { const v = 128 + 90 * Math.sin(x * 0.9 + y * 0.7); return [v, v, v]; }, one = printOf(paint(art)), dim = printOf(paint((x, y) => art(x, y).map((v) => v * 0.93 + 4))), other = printOf(paint((x, y) => art(15 - x, y)));
    expect(samePrint({ kind: 'image', print: one, seconds: null }, { kind: 'image', print: dim, seconds: null })).toBe(true); expect(samePrint({ kind: 'image', print: one, seconds: null }, { kind: 'image', print: other, seconds: null })).toBe(false);
  });
});

describe('публикация', () => {
  it('три вещи в сутки, правка старой не считается', async () => {
    const me = await t.person('maker4'), put = async () => { const [{ id }] = await t.as(me, "insert into things (title) values ('Проба') returning id"); await t.as(me, 'select publish($1)', [id]); return id; };
    const first = await put(); await put(); await put(); await expect(put()).rejects.toThrow(/too_many_today/);
    await expect(t.as(me, "insert into things (title, state) values ('Мимо', 'live')")).rejects.toThrow(/too_many_today/);
    await t.as(me, "update things set title = 'Поправил' where id = $1", [first]);
  });
  it('чужой черновик не выпустить, новичок не выпускает', async () => {
    const [me, other, fresh] = [await t.person('me5'), await t.person('other5'), await t.person('fresh5', 'newcomer')], draft = await t.thing(other, { state: 'draft' }), own = await t.thing(fresh, { state: 'draft' });
    await expect(t.as(me, 'select publish($1)', [draft])).rejects.toThrow(/no_thing/); await expect(t.as(fresh, 'select publish($1)', [own])).rejects.toThrow();
  });
  it('автор идеи узнаёт, что из неё выросло, один раз', async () => {
    const [giver, taker] = [await t.person('giver'), await t.person('taker')], idea = await t.thing(giver, { want: 'give' });
    const [{ id }] = await t.as(taker, "insert into things (title, from_thing_id) values ('Выросло', $1) returning id", [idea]);
    expect(await t.as(giver, "select 1 from notices where kind = 'grown'")).toEqual([]);
    await t.as(taker, 'select publish($1)', [id]); await t.as(taker, "update things set title = 'Выросло ещё' where id = $1", [id]);
    expect(await t.as(giver, "select thing_id, from_id from notices where kind = 'grown'")).toEqual([{ thing_id: id, from_id: taker }]);
  });
});

describe('подставной режим совпадает с сервером', () => {
  it('порции, разделы и единомышленники одинаковы для всех людей и дальности', async () => {
    const real = await testDb();
    try {
      const data = seed() as Record<string, Row[]>, ids = Object.values(PEOPLE);
      data.marks = [row('marks', { owner_id: PEOPLE.lev, part: 'font', from_id: PEOPLE.ira })]; data.saves = [row('saves', { owner_id: PEOPLE.anya, thing_id: THINGS.hum })];
      data.feed_less = [row('feed_less', { id: '00000000-0000-4000-8000-0000000000aa', owner_id: PEOPLE.ira, topic_id: 'quiet' }), row('feed_less', { id: '00000000-0000-4000-8000-0000000000ab', owner_id: PEOPLE.lev, person_id: PEOPLE.anya })];
      for (const id of ids) await real.admin('insert into auth.users (id) values ($1)', [id]);
      await real.pg.exec('set session_replication_role = replica; truncate public.topics, public.profiles cascade');
      for (const [table, rows] of Object.entries(data)) for (const r of rows) { const k = Object.keys(r); await real.admin(`insert into public.${table} (${k.join(',')}) values (${k.map((_, i) => `$${i + 1}`).join(',')})`, Object.values(r).map((v) => (v && typeof v === 'object' && !Array.isArray(v) ? JSON.stringify(v) : v))); }
      await real.pg.exec('set session_replication_role = origin');
      for (const reach of [0, 1, 2]) for (const me of ids) {
        const local = createLocalDb({ seed: () => data as any, me: () => me });
        await local.remove('feed_tastes', { owner_id: me }); await local.remove('feed_picks', { owner_id: me }); await local.insert('feed_tastes', { owner_id: me, reach }); await real.admin('delete from feed_picks where owner_id = $1', [me]);
        await real.admin('insert into feed_tastes (owner_id, reach) values ($1, $2) on conflict (owner_id) do update set reach = $2, day = null', [me, reach]);
        for (const [anew, step] of [[true, 0], [false, 9], [false, 9], [true, 3], [false, 9]] as const) {
          const mine = await local.list('feed_picks', { where: { owner_id: me, current: true }, order: [['place', 'asc']] }), upto = step === 9 ? (mine.at(-1)?.place ?? 0) : (mine[step - 1]?.place ?? 0);
          expect(await local.rpc('feed_more', { anew, upto }), `${reach} ${me}`).toBe(await more(me, { anew, upto, on: real }));
          expect((await local.list('feed_picks', { where: { owner_id: me, current: true }, order: [['place', 'asc']] })).map((p) => ({ thing: p.thing_id, why: p.why, topic: p.topic_id, place: p.place, cup: p.cup })), `${reach} ${me}`).toEqual(await picks(me, real));
        }
        expect(await local.rpc('fresh_names', {})).toEqual((await real.as(me, 'select * from fresh_names() as id')).map((r) => r.id));
        for (const [tone, topics] of [['brown', []], [null, ['quiet', 'play']], ['light', ['seam']], [null, []]] as [string | null, string[]][]) expect(await local.rpc('vibe', { tone, topics })).toEqual((await real.as(me, 'select * from vibe($1, $2) as id', [tone, topics])).map((r) => r.id));
        for (const topic of [null, 'hum', 'seam']) expect(await local.rpc('kin', { topic }), `${topic} ${me}`).toEqual((await real.as(me, 'select * from kin($1)', [topic])).map((k) => ({ ...k })));
      }
    } finally { await real.close(); }
  }, 60_000);
});
