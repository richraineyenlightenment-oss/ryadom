import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { testDb } from './harness';

let t: Awaited<ReturnType<typeof testDb>>, anya: string, lev: string, ira: string, out: string, fresh: string;
beforeAll(async () => { t = await testDb(); }, 60_000);
beforeEach(async () => {
  await t.admin('delete from auth.users');
  [anya, lev, ira, out] = [await t.person('anya'), await t.person('lev'), await t.person('ira'), await t.person('out')]; fresh = await t.person('fresh', 'newcomer');
});
afterAll(() => t.close());

const tie = async (who: string, person: string, kind: string, yes = true, told = false) => (await t.as(who, 'select set_tie($1, $2, $3, $4)', [person, kind, yes, told]))[0].set_tie as string;
const people = (who: string) => t.as(who, 'select * from my_people()'), seen = async (who: string, person: string) => (await people(who)).find((p) => p.person === person);
const told = async (who: string) => (await t.as(who, 'select kind from notices order by created_at')).map((n) => n.kind as string);
const talks = (a: string) => t.as(a, "select id, state, other_id from my_talks() where kind = 'direct'");
const talk = async (a: string, b: string) => (await talks(a)).find((x) => x.other_id === b);

describe('кем кого считаю, вижу только я', () => {
  it('чужие отметки не видны ни в таблице, ни в списке, ни поводом', async () => {
    for (const k of ['inspires', 'learn', 'teach', 'together']) expect(await tie(anya, lev, k)).toBe('set');
    expect(await t.as(anya, 'select kind from ties')).toHaveLength(4);
    expect(await t.as(lev, 'select * from ties')).toEqual([]); expect(await people(lev)).toEqual([]); expect(await told(lev)).toEqual([]);
    await expect(t.as(null, 'select * from ties')).rejects.toThrow(/permission denied/);
    await expect(t.as(null, 'select * from my_people()')).rejects.toThrow(/permission denied/);
  });
  it('в обход функции не записать и не стереть, служебное закрыто', async () => {
    await tie(anya, lev, 'friend');
    await expect(t.as(lev, "insert into ties (person_id, kind) values ($1, 'friend')", [anya])).rejects.toThrow(/permission denied/);
    await expect(t.as(anya, 'delete from ties')).rejects.toThrow(/permission denied/);
    await expect(t.as(anya, 'select * from private.tie_shut')).rejects.toThrow(/permission denied/);
    await expect(t.as(lev, 'select private.feed_followed($1)', [anya])).rejects.toThrow(/permission denied/);
    await expect(t.as(lev, 'select private.open_talk($1)', [anya])).rejects.toThrow(/permission denied/);
  });
  it('удаление строк не вещает на всех: таблиц нет в живых обновлениях', async () => {
    expect(await t.admin("select tablename from pg_publication_tables where tablename in ('ties', 'crews', 'crew_members')")).toEqual([]);
  });
  it('новичок, сам себя, незнакомый вид', async () => {
    await expect(tie(fresh, anya, 'inspires')).rejects.toThrow(/not_member/); await expect(tie(anya, fresh, 'inspires')).rejects.toThrow(/no_person/);
    await expect(tie(anya, anya, 'inspires')).rejects.toThrow(/no_person/); await expect(tie(anya, lev, 'enemy')).rejects.toThrow(/bad_kind/);
  });
});

describe('вдохновляют', () => {
  it('автор видит число, а имя только того, кто сам сказал', async () => {
    await tie(anya, lev, 'inspires'); await tie(ira, lev, 'inspires', true, true);
    expect(await t.as(lev, 'select * from my_audience()')).toEqual([{ total: 2, told: [ira] }]); expect(await told(lev)).toEqual(['inspires']);
    expect(await t.as(anya, 'select * from my_audience()')).toEqual([{ total: 0, told: [] }]);
    await tie(ira, lev, 'inspires', true, false);
    expect(await t.as(lev, 'select * from my_audience()')).toEqual([{ total: 2, told: [] }]); expect(await told(lev)).toEqual([]);
    await tie(ira, lev, 'inspires', false); expect((await t.as(lev, 'select total from my_audience()'))[0].total).toBe(1);
  });
  it('лента получает тех, кто вдохновляет и у кого учусь', async () => {
    await tie(anya, lev, 'inspires'); await tie(anya, lev, 'learn'); await tie(anya, ira, 'learn'); await tie(anya, out, 'together');
    expect((await t.admin('select private.feed_followed($1) as id', [anya])).map((x) => x.id).sort()).toEqual([lev, ira].sort());
  });
});

describe('друзья', () => {
  it('только когда согласны оба, тогда открыт разговор', async () => {
    expect(await tie(anya, lev, 'friend')).toBe('set');
    expect((await seen(anya, lev))!.friend).toBe('sent'); expect((await seen(lev, anya))!.friend).toBe('asked'); expect(await told(lev)).toEqual(['friend_ask']); expect(await talk(anya, lev)).toBeUndefined();
    expect(await tie(lev, anya, 'friend')).toBe('both');
    expect((await seen(anya, lev))!.friend).toBe('yes'); expect((await seen(lev, anya))!.friend).toBe('yes'); expect(await told(lev)).toEqual([]); expect(await told(anya)).toEqual(['friend_yes']);
    const x = (await talk(anya, lev))!; expect(x.state).toBe('open'); await t.as(lev, "insert into messages (talk_id, body) values ($1, 'Привет')", [x.id]);
  });
  it('отказ тихий: просивший видит то же, новых поводов нет, передумать можно', async () => {
    await tie(anya, lev, 'friend'); await tie(lev, anya, 'friend', false);
    expect((await seen(anya, lev))!.friend).toBe('sent'); expect(await people(lev)).toEqual([]); expect(await told(lev)).toEqual([]);
    await tie(anya, lev, 'friend', false); await tie(anya, lev, 'friend'); expect(await told(lev)).toEqual([]); expect(await people(lev)).toEqual([]);
    expect(await tie(lev, anya, 'friend')).toBe('both'); expect((await seen(anya, lev))!.friend).toBe('yes');
  });
  it('просьбу можно отменить, а повторами не достать', async () => {
    await tie(anya, lev, 'friend'); await tie(anya, lev, 'friend', false); expect(await people(lev)).toEqual([]); expect(await told(lev)).toEqual([]);
    await tie(anya, lev, 'friend'); expect(await told(lev)).toEqual([]); expect((await seen(lev, anya))!.friend).toBe('asked');
  });
  it('дружба заканчивается у обоих', async () => {
    await tie(anya, lev, 'friend'); await tie(lev, anya, 'friend'); await tie(lev, anya, 'friend', false);
    expect(await people(anya)).toEqual([]); expect(await people(lev)).toEqual([]);
  });
  it('закрытого от новых людей не позвать, пока он не говорит с тобой сам', async () => {
    await t.admin(`update accounts set settings = '{"privacy":{"talks":false}}' where id = $1`, [lev]);
    await expect(tie(anya, lev, 'friend')).rejects.toThrow(/talks_closed/); expect(await tie(anya, lev, 'inspires')).toBe('set');
    await tie(lev, anya, 'friend'); expect(await tie(anya, lev, 'friend')).toBe('both');
  });
  it('разговор, который закрыл другой, дружба сама не открывает', async () => {
    const [{ start_talk: id }] = await t.as(anya, "select start_talk($1, 'Привет')", [await t.thing(lev)]);
    await t.as(lev, 'select answer_talk($1, false)', [id]); await tie(lev, anya, 'together'); await tie(anya, lev, 'together');
    expect((await talk(anya, lev))!.state).toBe('closed');
    await tie(anya, lev, 'friend'); await tie(lev, anya, 'friend'); expect((await talk(anya, lev))!.state).toBe('open');
  });
  it('тридцать обращений в сутки, а ответить согласием можно всегда', async () => {
    await tie(lev, anya, 'friend');
    await t.admin("insert into private.tie_asks (owner_id, person_id, what) select $1, $2, 'x' || n from generate_series(1, 30) n", [anya, out]);
    await expect(tie(anya, ira, 'together')).rejects.toThrow(/too_many/); expect(await tie(anya, ira, 'inspires')).toBe('set'); expect(await tie(anya, lev, 'friend')).toBe('both');
  });
});

describe('совпало', () => {
  it('хочу вместе: узнают оба и только при взаимности', async () => {
    await tie(anya, lev, 'together'); expect((await seen(anya, lev))!.matched).toEqual([]);
    expect(await tie(lev, anya, 'together')).toBe('both'); expect((await seen(anya, lev))!.matched).toEqual(['together']); expect(await told(anya)).toEqual(['match']); expect((await talk(anya, lev))!.state).toBe('open');
    await tie(lev, anya, 'together', false); expect((await seen(anya, lev))!.matched).toEqual([]); expect((await seen(anya, lev))!.together).toBe(true);
  });
  it('учусь совпадает с учу, а не с учусь', async () => {
    await tie(anya, lev, 'learn'); expect(await tie(lev, anya, 'learn')).toBe('set'); expect((await seen(anya, lev))!.matched).toEqual([]);
    expect(await tie(lev, anya, 'teach')).toBe('both'); expect((await seen(anya, lev))!.matched).toEqual(['learn']); expect((await seen(lev, anya))!.matched).toEqual(['teach']);
    expect(await t.as(anya, "select data ->> 'tie' as tie from notices where kind = 'match'")).toEqual([{ tie: 'learn' }]);
  });
  it('в нескольких связях сразу', async () => { for (const k of ['inspires', 'together', 'friend']) await tie(anya, lev, k); expect(await seen(anya, lev)).toMatchObject({ friend: 'sent', inspires: true, together: true, learn: false }); });
});

describe('блокировка, пауза, удаление', () => {
  it('блокировка рвёт всё в обе стороны и не возвращает после', async () => {
    await tie(anya, lev, 'friend'); await tie(lev, anya, 'friend'); await tie(lev, anya, 'inspires', true, true);
    await t.as(anya, 'insert into blocks (blocked_id) values ($1)', [lev]);
    expect(await people(anya)).toEqual([]); expect(await people(lev)).toEqual([]); expect(await told(anya)).toEqual([]); expect((await t.as(anya, 'select total from my_audience()'))[0].total).toBe(0);
    await expect(tie(lev, anya, 'inspires')).rejects.toThrow(/no_person/);
    await t.as(anya, 'delete from blocks'); expect(await people(lev)).toEqual([]);
  });
  it('на паузе человека не видно, вернулся и всё на месте', async () => {
    await tie(anya, lev, 'inspires'); await t.admin("update profiles set status = 'suspended' where id = $1", [lev]); expect(await people(anya)).toEqual([]);
    await t.admin("update profiles set status = 'member' where id = $1", [lev]); expect(await people(anya)).toHaveLength(1);
  });
  it('удалённый аккаунт не оставляет следа, команда живёт дальше', async () => {
    await tie(anya, lev, 'friend'); await tie(lev, anya, 'friend');
    const [{ start_crew: c }] = await t.as(anya, "select start_crew('Кино')"); await t.as(anya, 'select ask_crew($1, $2)', [c, lev]); await t.as(lev, 'select answer_crew($1, true)', [c]);
    const [{ start_crew: alone }] = await t.as(anya, "select start_crew('Одна')"), [{ talk_id }] = await t.admin('select talk_id from crews where id = $1', [alone]);
    await t.admin('delete from auth.users where id = $1', [anya]);
    expect(await t.admin('select 1 from ties')).toEqual([]); expect(await t.admin('select 1 from private.tie_asks where person_id = $1 or owner_id = $1', [anya])).toEqual([]);
    expect(await t.as(lev, 'select created_by from crews')).toEqual([{ created_by: lev }]);
    expect(await t.admin('select 1 from crews where id = $1', [alone])).toEqual([]); expect(await t.admin('select 1 from talks where id = $1', [talk_id])).toEqual([]);
  });
});

describe('команда', () => {
  const start = async (who: string, thing: string | null = null) => (await t.as(who, "select start_crew('Клип', $1)", [thing]))[0].start_crew as string;
  const ask = (who: string, c: string, p: string) => t.as(who, 'select ask_crew($1, $2)', [c, p]), answer = (who: string, c: string, yes = true) => t.as(who, 'select answer_crew($1, $2)', [c, yes]), leave = (who: string, c: string, p: string | null = null) => t.as(who, 'select leave_crew($1, $2)', [c, p]);
  const room = async (c: string) => (await t.admin('select talk_id from crews where id = $1', [c]))[0].talk_id as string;

  it('позванный видит команду, но в комнату попадает после согласия', async () => {
    const c = await start(anya), r = await room(c); await ask(anya, c, lev);
    expect(await t.as(lev, 'select name from crews')).toHaveLength(1); expect(await told(lev)).toEqual(['crew_ask']); expect(await t.as(lev, 'select id from talks')).toEqual([]); expect(await people(lev)).toEqual([]);
    expect(await t.as(out, 'select id from crews')).toEqual([]); expect(await t.as(out, 'select * from crew_members')).toEqual([]);
    await expect(t.as(lev, "insert into messages (talk_id, body) values ($1, 'Я тут')", [r])).rejects.toThrow();
    await answer(lev, c); await t.as(lev, "insert into messages (talk_id, body) values ($1, 'Я тут')", [r]);
    expect((await seen(anya, lev))!.crew).toBe(true); expect(await told(anya)).toEqual(['crew_yes', 'message']); expect(await told(lev)).toEqual([]);
  });
  it('сам себя не впишешь, чужому не ответишь, чужую строку не поправишь', async () => {
    const c = await start(anya); await ask(anya, c, lev);
    await expect(t.as(out, 'insert into crew_members (crew_id, profile_id, ok) values ($1, $2, true)', [c, out])).rejects.toThrow(/permission denied/);
    await expect(t.as(lev, 'update crew_members set ok = true')).rejects.toThrow(/permission denied/);
    await expect(answer(out, c)).rejects.toThrow(/no_crew/); await expect(ask(lev, c, ira)).rejects.toThrow(/no_crew/); await expect(ask(out, c, ira)).rejects.toThrow(/no_crew/);
    expect(await t.as(lev, "update crews set name = 'Моё' returning id")).toEqual([]); expect(await t.as(lev, "update crew_members set part = 'свет' returning part")).toEqual([]);
    await answer(lev, c); expect(await t.as(lev, "update crew_members set part = 'свет' returning profile_id")).toEqual([{ profile_id: lev }]);
  });
  it('отказ убирает приглашение, и месяц не зовёт никто', async () => {
    const c = await start(anya); await ask(anya, c, ira); await answer(ira, c); await ask(anya, c, lev); await answer(lev, c, false);
    expect(await t.as(lev, 'select id from crews')).toEqual([]); await expect(ask(anya, c, lev)).rejects.toThrow(/asked_before/); await expect(ask(ira, c, lev)).rejects.toThrow(/asked_before/);
    await ask(anya, c, out); await leave(anya, c, out); expect(await told(out)).toEqual([]); await ask(anya, c, out);
  });
  it('убрать человека может только тот, кто ведёт; ушёл, и комната закрыта', async () => {
    const c = await start(anya), r = await room(c); for (const p of [lev, ira]) { await ask(anya, c, p); await answer(p, c); }
    await expect(leave(lev, c, ira)).rejects.toThrow(/no_crew/); await expect(leave(out, c, ira)).rejects.toThrow(/no_crew/);
    await leave(anya, c, ira); expect(await t.as(ira, 'select id from talks where id = $1', [r])).toEqual([]);
    await leave(anya, c); expect(await t.as(lev, 'select created_by from crews')).toEqual([{ created_by: lev }]);
    await leave(lev, c); expect(await t.admin('select 1 from crews')).toEqual([]); expect(await t.admin('select 1 from talks where id = $1', [r])).toEqual([]);
  });
  it('вещь стоит наверху комнаты, чужой черновик не привязать', async () => {
    const draft = await t.thing(out, { state: 'draft' }), mine = await t.thing(anya), c = await start(anya);
    await expect(start(anya, draft)).rejects.toThrow(/no_thing/); await expect(t.as(anya, 'update crews set thing_id = $1', [draft])).rejects.toThrow(/no_thing/);
    await t.as(anya, 'update crews set thing_id = $1', [mine]); expect(await t.as(anya, 'select thing_id from talks where id = $1', [await room(c)])).toEqual([{ thing_id: mine }]);
  });
  it('двенадцать и не больше, заблокированного не позвать', async () => {
    const c = await start(anya); await t.as(lev, 'insert into blocks (blocked_id) values ($1)', [anya]); await expect(ask(anya, c, lev)).rejects.toThrow(/no_person/);
    for (let i = 0; i < 11; i++) await t.admin('insert into crew_members (crew_id, profile_id, ok) values ($1, $2, true)', [c, await t.person(`many${i}`)]);
    await expect(ask(anya, c, ira)).rejects.toThrow(/crew_full/);
  });
});

describe('соавторы вещи', () => {
  it('неподтверждённого видят только автор и сам приглашённый, подтверждённый становится командой', async () => {
    const x = await t.thing(anya); await t.as(anya, "insert into thing_authors (thing_id, profile_id, part) values ($1, $2, 'свет')", [x, lev]);
    const see = async (who: string | null) => (await t.as(who, 'select 1 from thing_authors where thing_id = $1', [x])).length;
    expect([await see(anya), await see(lev), await see(ira), await see(null)]).toEqual([1, 1, 0, 0]); expect(await people(anya)).toEqual([]);
    const team = async (p: string) => (await t.admin('select private.on_team($1, $2) as ok', [x, p]))[0].ok; expect([await team(anya), await team(lev)]).toEqual([true, false]);
    await t.as(lev, 'update thing_authors set ok = true where thing_id = $1', [x]);
    expect([await see(ira), await see(null)]).toEqual([1, 1]); expect(await team(lev)).toBe(true); expect((await seen(anya, lev))!.crew).toBe(true); expect((await seen(lev, anya))!.crew).toBe(true);
  });
});
