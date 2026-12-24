import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testDb } from './harness';

let t: Awaited<ReturnType<typeof testDb>>, anya: string, lev: string, ira: string, out: string, fresh: string, mod: string, circle: string, talk: string, work: string;
const later = "now() + interval '2 days'";
beforeAll(async () => {
  t = await testDb();
  [anya, lev, ira, out, mod] = await Promise.all(['anya', 'lev', 'ira', 'out', 'mod'].map((x) => t.person(x)));
  fresh = await t.person('fresh', 'newcomer');
  await t.admin('insert into public.moderators values ($1)', [mod]);
  [{ id: circle, talk_id: talk }] = await t.admin("select id, talk_id from circles where topic_id = 'seam'");
  for (const p of [anya, lev]) await t.as(p, 'select join_circle($1)', [circle]);
  work = await t.thing(anya);
}, 60_000);
afterAll(() => t.close());

describe('круг', () => {
  it('на старте три круга, новичок видит их, но не входит', async () => {
    expect(await t.as(fresh, 'select id from circles')).toHaveLength(3);
    expect(await t.as(fresh, 'select profile_id from circle_members where circle_id = $1', [circle])).toHaveLength(2);
    await expect(t.as(fresh, 'select join_circle($1)', [circle])).rejects.toThrow(/not_member/);
    await expect(t.as(null, 'select id from circles')).rejects.toThrow(/permission denied/);
  });
  it('в обход функции не войти и другого не вписать', async () => {
    await expect(t.as(out, 'insert into circle_members values ($1, $2)', [circle, out])).rejects.toThrow(/permission denied/);
    await expect(t.as(out, 'insert into talk_members (talk_id, profile_id) values ($1, $2)', [talk, out])).rejects.toThrow(/permission denied/);
  });
  it('вход открывает разговор, выход закрывает и уносит вещи с полки', async () => {
    await t.as(ira, 'select join_circle($1)', [circle]); await t.as(ira, 'select join_circle($1)', [circle]);
    await t.as(ira, "insert into messages (talk_id, body) values ($1, 'Привет')", [talk]);
    const mine = await t.thing(ira);
    await t.as(ira, 'insert into circle_things (circle_id, thing_id) values ($1, $2)', [circle, mine]);
    await t.as(ira, `insert into circle_meets (circle_id, title, place, starts_at) values ($1, 'Моя', 'Там', ${later})`, [circle]);
    expect(await t.as(out, 'select id from messages where talk_id = $1', [talk])).toEqual([]);
    await t.as(ira, 'select leave_circle($1)', [circle]);
    expect(await t.as(ira, 'select id from messages where talk_id = $1', [talk])).toEqual([]);
    await expect(t.as(ira, "insert into messages (talk_id, body) values ($1, 'Ещё')", [talk])).rejects.toThrow();
    expect(await t.admin('select 1 from circle_things where thing_id = $1', [mine])).toEqual([]);
    expect(await t.admin('select 1 from circle_meets where author_id = $1', [ira])).toEqual([]);
  });
  it('пятьдесят и не больше, ведущие узнают', async () => {
    const [{ id }] = await t.admin("select id from circles where topic_id = 'hum'");
    for (let i = 0; i < 49; i++) await t.admin('insert into circle_members values ($1, $2)', [id, await t.person(`many${i}`)]);
    await t.as(lev, 'select join_circle($1)', [id]);
    await expect(t.as(anya, 'select join_circle($1)', [id])).rejects.toThrow(/circle_full/);
    expect(await t.as(mod, "select 1 from notices where kind = 'circle_full'")).toHaveLength(1);
  });
  it('открывает, переименовывает и убирает только модератор', async () => {
    await expect(t.as(lev, "select open_circle('play')")).rejects.toThrow(/not_moderator/);
    const [{ open_circle: made }] = await t.as(mod, "select open_circle('play', ' Настолки ', '')");
    expect(await t.as(lev, 'select name from circles where id = $1', [made])).toEqual([{ name: 'Настолки' }]);
    expect(await t.as(lev, "update circles set name = 'Моё' where id = $1 returning id", [made])).toEqual([]);
    const [{ talk_id }] = await t.admin('select talk_id from circles where id = $1', [made]);
    await t.as(mod, 'delete from circles where id = $1', [made]);
    expect(await t.admin('select 1 from talks where id = $1', [talk_id])).toEqual([]);
  });
});

describe('полка', () => {
  const put = 'insert into circle_things (circle_id, thing_id) values ($1, $2)';
  it('только своя вещь, только показанная, только в своём круге', async () => {
    await expect(t.as(lev, put, [circle, work])).rejects.toThrow(/row-level/);
    await expect(t.as(out, put, [circle, await t.thing(out)])).rejects.toThrow(/row-level/);
    await expect(t.as(anya, put, [circle, await t.thing(anya, { state: 'draft' })])).rejects.toThrow(/row-level/);
    await t.as(anya, put, [circle, work]);
    expect(await t.as(fresh, 'select thing_id from circle_things where circle_id = $1', [circle])).toEqual([{ thing_id: work }]);
  });
  it('чужую вещь с полки снимает только модератор', async () => {
    expect(await t.as(lev, 'delete from circle_things where thing_id = $1 returning 1', [work])).toEqual([]);
    expect(await t.as(mod, 'delete from circle_things where thing_id = $1 returning 1', [work])).toHaveLength(1);
  });
});

describe('встречи', () => {
  it('адрес видит только круг, круг узнаёт о встрече', async () => {
    const [{ id }] = await t.as(lev, `insert into circle_meets (circle_id, title, place, starts_at) values ($1, 'Шьём', 'Киев', ${later}) returning id`, [circle]);
    expect(await t.as(out, 'select id from circle_meets')).toEqual([]);
    expect(await t.as(anya, "select data->>'title' as title from notices where kind = 'circle_meet' and from_id = $1", [lev])).toEqual([{ title: 'Шьём' }]);
    expect(await t.as(lev, 'select profile_id from meet_people where meet_id = $1', [id])).toEqual([{ profile_id: lev }]);
    await t.as(anya, 'insert into meet_people (meet_id) values ($1)', [id]);
    await expect(t.as(out, 'insert into meet_people (meet_id) values ($1)', [id])).rejects.toThrow(/row-level/);
    await expect(t.as(anya, 'insert into meet_people (meet_id, profile_id) values ($1, $2)', [id, out])).rejects.toThrow(/row-level/);
    expect(await t.as(anya, 'delete from circle_meets where id = $1 returning 1', [id])).toEqual([]);
  });
  it('не в прошлом и не от чужого имени', async () => {
    await expect(t.as(lev, "insert into circle_meets (circle_id, title, place, starts_at) values ($1, 'a', 'b', now() - interval '1 hour')", [circle])).rejects.toThrow(/row-level/);
    await expect(t.as(lev, `insert into circle_meets (circle_id, author_id, title, place, starts_at) values ($1, $2, 'a', 'b', ${later})`, [circle, anya])).rejects.toThrow(/row-level/);
  });
});

describe('25 минут рядом', () => {
  const sit = async (who: string, where: string | null, doing = '') => (await t.as(who, 'select sit_down($1, $2) as id', [where, doing]))[0].id as string;
  it('садятся вместе, сидят в одном месте', async () => {
    const a = await sit(anya, null, 'пишу'), b = await sit(lev, null);
    expect(b).toBe(a);
    const c = await sit(lev, circle); expect(c).not.toBe(a);
    expect(await t.as(anya, 'select profile_id from wave_people where wave_id = $1', [a])).toEqual([{ profile_id: anya }]);
    expect(await t.as(out, 'select profile_id from wave_people where wave_id = $1', [c])).toEqual([]);
    await expect(t.as(out, 'select sit_down($1)', [circle])).rejects.toThrow(/not_in_circle/);
    await expect(t.as(fresh, 'select sit_down()')).rejects.toThrow(/not_member/);
  });
  it('под конец начинается новая, старое не копится', async () => {
    const a = await sit(anya, null);
    await t.admin("update waves set ends_at = now() + interval '3 minutes' where id = $1", [a]);
    const b = await sit(ira, null); expect(b).not.toBe(a);
    await t.admin("update waves set ends_at = now() - interval '8 days' where id = $1", [a]);
    await sit(ira, null); expect(await t.admin('select 1 from waves where id = $1', [a])).toEqual([]);
  });
  it('показывает каждый только за себя и только своё фото', async () => {
    const a = await sit(anya, null);
    await t.as(anya, "update wave_people set made = 'Страница', photo = $2 where wave_id = $1", [a, `${anya}/x.jpg`]);
    await expect(t.as(anya, 'update wave_people set photo = $2 where wave_id = $1', [a, `${lev}/x.jpg`])).rejects.toThrow(/row-level/);
    expect(await t.as(lev, "update wave_people set made = 'взлом' where wave_id = $1 and profile_id = $2 returning 1", [a, anya])).toEqual([]);
    await t.admin("insert into storage.objects (bucket_id, name) values ('things', $1), ('things', $2)", [`${anya}/x.jpg`, `${anya}/тайное.jpg`]);
    expect(await t.as(lev, "select name from storage.objects where bucket_id = 'things'")).toEqual([{ name: `${anya}/x.jpg` }]);
    expect(await t.as(fresh, "select name from storage.objects where bucket_id = 'things'")).toEqual([]);
  });
  it('блокировка убирает друг друга с поляны, из круга и со встреч', async () => {
    const a = await sit(anya, null); await sit(lev, null);
    await t.as(lev, `insert into circle_meets (circle_id, title, place, starts_at) values ($1, 'Ещё', 'Киев', ${later})`, [circle]);
    await t.as(anya, 'insert into blocks (blocked_id) values ($1)', [lev]);
    expect(await t.as(anya, 'select 1 from wave_people where wave_id = $1 and profile_id = $2', [a, lev])).toEqual([]);
    expect(await t.as(lev, 'select 1 from wave_people where wave_id = $1 and profile_id = $2', [a, anya])).toEqual([]);
    expect(await t.as(anya, 'select 1 from circle_members where profile_id = $1', [lev])).toEqual([]);
    expect(await t.as(anya, 'select 1 from circle_meets where author_id = $1', [lev])).toEqual([]);
    await t.as(anya, 'delete from blocks where blocked_id = $1', [lev]);
  });
});
