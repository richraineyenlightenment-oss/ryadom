import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PEOPLE, THINGS, row, seed } from '../../src/core/data/seed';
import { createLocalDb } from '../../src/core/db/local';
import { dayOf } from '../../src/features/feed/pick';
import { testDb, type Row } from './harness';

let t: Awaited<ReturnType<typeof testDb>>;
beforeAll(async () => { t = await testDb(); }, 60_000);
afterAll(() => t.close());
const today = (who: string) => t.as(who, 'select * from today()');
const nextDay = (who: string) => t.admin("update feed_tastes set day = day - 1 where owner_id = $1", [who]);

describe('день', () => {
  it('до восьми вещей, не больше двух от одного, и второй страницы нет', async () => {
    const me = await t.person('reader');
    for (let i = 0; i < 6; i++) { const a = await t.person(`many${i}`); for (let k = 0; k < 4; k++) await t.thing(a, { title: `${i}-${k}` }); }
    const day = await today(me); expect(day).toHaveLength(8);
    const by = await t.admin('select author_id, count(*)::int as n from things where id = any($1) group by 1', [day.map((d) => d.thing)]); expect(Math.max(...by.map((b) => b.n))).toBeLessThanOrEqual(2);
    expect(await today(me)).toEqual(day);
    await nextDay(me); const next = await today(me); expect(next).toHaveLength(8); expect(next.filter((n) => day.some((d) => d.thing === n.thing))).toEqual([]);
  });
  it('хранится только последний день, прошлые вещи без даты', async () => {
    expect((await t.admin("select column_name from information_schema.columns where table_schema = 'public' and table_name = 'feed_picks'")).map((c) => c.column_name).sort()).toEqual(['current', 'owner_id', 'place', 'thing_id', 'topic_id', 'why']);
  });
  it('свои первыми, причина названа, заблокированных нет', async () => {
    const [me, friend, near, foe] = [await t.person('me1'), await t.person('friend1'), await t.person('near1'), await t.person('foe1')];
    const [a, b, c] = [await t.thing(friend), await t.thing(near), await t.thing(foe)];
    await t.admin("insert into thing_topics values ($1, 'hum')", [b]); await t.as(me, "insert into profile_topics (topic_id) values ('hum')");
    await t.as(me, "insert into marks (part, from_id) values ('font', $1)", [friend]); await t.as(foe, 'insert into blocks (blocked_id) values ($1)', [me]);
    const day = await today(me); expect(day.slice(0, 2)).toEqual([{ thing: a, why: 'mark', topic: null }, { thing: b, why: 'topic', topic: 'hum' }]); expect(day.map((d) => d.thing)).not.toContain(c);
  });
  it('меньше такого: человек не приходит, тема не чаще одной', async () => {
    const [me, a, b] = [await t.person('me2'), await t.person('anna2'), await t.person('bob2')];
    const mine = [await t.thing(a), await t.thing(b)]; for (const x of mine) await t.admin("insert into thing_topics values ($1, 'play')", [x]);
    await t.as(me, "insert into feed_less (topic_id) values ('play')"); await t.as(me, 'insert into feed_less (person_id) values ($1)', [a]);
    const c = await t.person('cat2'), other = await t.thing(c); await t.admin("insert into thing_topics values ($1, 'play')", [other]);
    const got = (await today(me)).map((d) => d.thing); expect(got).not.toContain(mine[0]); expect([mine[1], other].filter((x) => got.includes(x))).toHaveLength(1);
  });
  it('много работ не даёт больше места: новичок с одной вещью проходит раньше чужой второй', async () => {
    const real = await testDb();
    try {
      const me = await real.person('viewer'), one = await real.thing(await real.person('novice'), { live_at: '2026-01-01' });
      for (let i = 0; i < 7; i++) { const a = await real.person(`veteran${i}`); for (let k = 0; k < 9; k++) await real.thing(a); await real.as(me, 'insert into marks (part, from_id) values ($1, $2) on conflict do nothing', ['color', a]); }
      const day = await real.as(me, 'select * from today()'); expect(day).toHaveLength(8); expect(day.map((d) => d.thing)).toContain(one);
      expect((await real.admin('select count(distinct author_id)::int as n from things where id = any($1)', [day.map((d) => d.thing)]))[0].n).toBe(8);
      await real.as(me, "insert into profile_topics (topic_id) values ('hum')"); const [novice] = await real.admin('select author_id as id from things where id = $1', [one]);
      await real.admin("insert into thing_topics select id, 'play' from things where author_id <> $1", [novice.id]); await real.admin("insert into thing_topics select id, 'hum' from things");
      expect((await real.as(me, 'select person from kin()'))[0].person).toBe(novice.id);
    } finally { await real.close(); }
  }, 60_000);
  it('чужой день не виден и не подделывается', async () => {
    const [me, spy] = [await t.person('me3'), await t.person('spy3')]; await today(me);
    expect(await t.as(spy, 'select * from feed_picks where owner_id = $1', [me])).toEqual([]);
    expect(await t.as(spy, 'select * from feed_tastes where owner_id = $1', [me])).toEqual([]);
    await expect(t.as(spy, 'insert into feed_less (owner_id, person_id) values ($1, $2)', [me, spy])).rejects.toThrow(/row-level security/);
    await expect(t.as(me, 'update feed_tastes set day = null')).rejects.toThrow(/permission denied/);
    await expect(t.as(me, 'delete from feed_picks')).rejects.toThrow(/permission denied/);
    await expect(t.as(null, 'select * from today()')).rejects.toThrow(/permission denied/);
    await t.as(me, 'update feed_tastes set reach = 2');
  });
  it('новый день в шесть утра по часам человека', () => {
    expect(dayOf('2026-12-24T03:30:00Z', 'Europe/Kyiv')).toBe('2026-12-23'); expect(dayOf('2026-12-24T04:30:00Z', 'Europe/Kyiv')).toBe('2026-12-24'); expect(dayOf('2026-12-24T04:30:00Z', 'Нигде')).toBe('2026-12-24');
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
  it('день и единомышленники одинаковы для всех людей и дальности', async () => {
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
        await local.insert('feed_tastes', { owner_id: me, reach }); await real.admin('delete from feed_picks where owner_id = $1', [me]);
        await real.admin('insert into feed_tastes (owner_id, reach) values ($1, $2) on conflict (owner_id) do update set reach = $2, day = null', [me, reach]);
        expect(await local.rpc('today', {}), `${reach} ${me}`).toEqual(await real.as(me, 'select * from today()'));
        for (const topic of [null, 'hum', 'seam']) expect(await local.rpc('kin', { topic }), `${topic} ${me}`).toEqual((await real.as(me, 'select * from kin($1)', [topic])).map((k) => ({ ...k })));
      }
      expect((await real.as(PEOPLE.matvey, 'select * from today()')).length).toBe(8);
    } finally { await real.close(); }
  }, 60_000);
});
