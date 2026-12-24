import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testDb } from './harness';

let t: Awaited<ReturnType<typeof testDb>>, anya: string, lev: string, out: string, mod: string, circle: string, talk: string, meet: string, wave: string;
const report = (who: string, kind: string, id: string, reason = 'other', extra: string | null = null) => t.as(who, 'select report($1, $2, $3::report_reason, $4, $5)', [kind, id, reason, '', extra]);
const open = async (kind: string) => (await t.as(mod, "select * from reports where kind = $1 and state = 'open'", [kind]))[0];
beforeAll(async () => {
  t = await testDb();
  [anya, lev, out, mod] = await Promise.all(['anya', 'lev', 'out', 'mod'].map((x) => t.person(x)));
  await t.admin('insert into public.moderators values ($1)', [mod]);
  [{ id: circle, talk_id: talk }] = await t.admin("select id, talk_id from circles where topic_id = 'seam'");
  for (const p of [anya, lev]) await t.as(p, 'select join_circle($1)', [circle]);
  await t.as(lev, "insert into messages (talk_id, body) values ($1, 'Привет')", [talk]);
  [{ id: meet }] = await t.as(lev, "insert into circle_meets (circle_id, title, place, starts_at) values ($1, 'Шьём', 'Киев', now() + interval '2 days') returning id", [circle]);
  [{ id: wave }] = await t.as(lev, "select sit_down($1, 'шью') as id", [circle]);
  await t.as(lev, "update wave_people set made = 'Шов', photo = $2 where wave_id = $1", [wave, `${lev}/x.jpg`]);
  await t.admin("insert into storage.objects (bucket_id, name) values ('things', $1), ('things', $2)", [`${lev}/x.jpg`, `${lev}/тайное.jpg`]);
}, 60_000);
afterAll(() => t.close());

it('функцию жалобы нельзя вызвать напрямую', async () => {
  for (const who of [null, anya, mod]) await expect(t.as(who, "select private.report_circle('circle', $1, null)", [circle])).rejects.toThrow(/permission denied/);
});

describe('показанное рядом', () => {
  const photos = async (who: string) => (await t.as(who, "select name from storage.objects where bucket_id = 'things'")).map((x) => x.name);
  it('жалуется только тот, кто видит, и не на себя', async () => {
    await expect(report(out, 'beside', lev, 'other', wave)).rejects.toThrow(/no_target/);
    await expect(report(anya, 'beside', lev)).rejects.toThrow(/no_target/);
    await expect(report(lev, 'beside', lev, 'other', wave)).rejects.toThrow(/no_target/);
  });
  it('модератор видит строку и фото по жалобе и может убрать', async () => {
    expect(await t.as(mod, 'select 1 from wave_people')).toEqual([]); expect(await photos(mod)).toEqual([]);
    await report(anya, 'beside', lev, 'abuse', wave);
    expect(await open('beside')).toMatchObject({ about_id: lev, snapshot: { title: 'lev', body: 'шью · Шов', wave, files: [{ path: `${lev}/x.jpg`, kind: 'image' }] } });
    expect(await photos(mod)).toEqual([`${lev}/x.jpg`]); expect(await photos(out)).toEqual([]);
    expect(await t.as(mod, 'delete from wave_people where wave_id = $1 and profile_id = $2 returning 1', [wave, lev])).toHaveLength(1);
    expect(await photos(mod)).toEqual([`${lev}/x.jpg`]);
    await t.as(mod, "select decide($1, 'warn', 'abuse', 'Так нельзя')", [(await open('beside')).id]);
    expect(await photos(mod)).toEqual([]);
  });
});

describe('встреча', () => {
  it('срочная жалоба прячет сразу, «оставить» возвращает', async () => {
    await expect(report(out, 'meet', meet)).rejects.toThrow(/no_target/);
    await report(anya, 'meet', meet, 'place');
    const r = await open('meet'); expect(r).toMatchObject({ about_id: lev, hidden: true, snapshot: { title: 'Шьём', body: 'Киев' } });
    const seen = async (who: string) => (await t.as(who, 'select 1 from circle_meets where id = $1', [meet])).length;
    expect([await seen(anya), await seen(lev), await seen(mod)]).toEqual([0, 1, 1]);
    await expect(t.as(anya, 'insert into meet_people (meet_id) values ($1)', [meet])).rejects.toThrow(/row-level/);
    await t.as(mod, "select decide($1, 'keep', 'place', '')", [r.id]);
    expect(await seen(anya)).toBe(1);
  });
});

describe('круг', () => {
  it('спрятанный закрыт весь и возвращается целым', async () => {
    const seen = async () => { const n = async (sql: string, id: string) => (await t.as(anya, sql, [id])).length; return [await n('select 1 from circles where id = $1', circle), await n('select 1 from talks where id = $1', talk), await n('select 1 from messages where talk_id = $1', talk), await n('select 1 from circle_meets where circle_id = $1', circle)]; };
    expect(await seen()).toEqual([1, 1, 1, 1]);
    await report(out, 'circle', circle);
    const r = await open('circle'); expect(r).toMatchObject({ about_id: null, snapshot: { title: 'Роблять руками' } });
    await t.as(mod, "select decide($1, 'hide', 'other', 'Разбираемся')", [r.id]);
    expect(await seen()).toEqual([0, 0, 0, 0]);
    await expect(t.as(anya, "insert into messages (talk_id, body) values ($1, 'Эй')", [talk])).rejects.toThrow(/row-level/);
    await expect(t.as(anya, 'select sit_down($1)', [circle])).rejects.toThrow(/not_in_circle/);
    await expect(t.as(out, 'select join_circle($1)', [circle])).rejects.toThrow(/no_circle/);
    await expect(report(out, 'circle', circle)).rejects.toThrow(/no_target/);
    expect(await t.as(mod, 'select 1 from circles where id = $1', [circle])).toHaveLength(1);
    await t.admin("select private.release('circle', $1)", [circle]);
    expect(await seen()).toEqual([1, 1, 1, 1]);
  });
  it('личные разговоры политика не задевает', async () => {
    const thing = await t.thing(lev), [{ id }] = await t.as(anya, "select start_talk($1, 'Привет') as id", [thing]);
    expect(await t.as(lev, 'select 1 from messages where talk_id = $1', [id])).toHaveLength(1);
  });
});
