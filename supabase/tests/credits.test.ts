import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testDb } from './harness';

let t: Awaited<ReturnType<typeof testDb>>, n = 0;
beforeAll(async () => { t = await testDb(); }, 60_000);
afterAll(() => t.close());
const people = async (count: number) => { n++; return Promise.all(Array.from({ length: count }, (_, i) => t.person(`cr${n}x${i}`))); };
const ask = (who: string, thing: string, person: string) => t.as(who, 'insert into thing_authors (thing_id, profile_id) values ($1, $2)', [thing, person]);
const answer = (who: string, thing: string, yes = true, part = '') => t.as(who, 'select answer_author($1, $2, $3)', [thing, yes, part]);
const write = async (who: string, thing: string, about: string, body: string) => (await t.as(who, 'select write_credit($1, $2, $3) as id', [thing, about, body]))[0].id as string;
const sees = async (who: string | null, id: string) => (await t.as(who, 'select 1 from credits where id = $1', [id])).length === 1;
/** Вещь a с подтверждённым соавтором b. */
const joint = async (a: string, b: string) => { const x = await t.thing(a); await ask(a, x, b); await answer(b, x, true, 'свет'); return x; };
const kinds = async (who: string) => (await t.as(who, 'select kind from notices order by created_at')).map((x) => x.kind);

describe('подпись под вещью', () => {
  it('появляется только после согласия, автор узнаёт', async () => {
    const [a, b, c] = await people(3), x = await t.thing(a); await ask(a, x, b);
    const seen = async (who: string | null) => (await t.as(who, 'select 1 from thing_authors where thing_id = $1', [x])).length;
    expect([await seen(c), await seen(null), await seen(b)]).toEqual([0, 0, 1]); expect(await kinds(b)).toEqual(['credit_ask']);
    await answer(b, x, true, 'свет'); expect([await seen(c), await seen(null)]).toEqual([1, 1]); expect(await kinds(b)).toEqual([]); expect(await kinds(a)).toEqual(['credit_yes']);
  });
  it('за другого не согласиться, чужую вещь не подписать, черновик не подписать', async () => {
    const [a, b, c] = await people(3), x = await t.thing(a), draft = await t.thing(a, { state: 'draft' }); await ask(a, x, b);
    expect(await t.as(a, 'update thing_authors set ok = true where thing_id = $1 returning 1', [x])).toEqual([]);
    await expect(answer(c, x)).rejects.toThrow(/no_credit/); await expect(ask(c, x, c)).rejects.toThrow(); await expect(ask(a, draft, b)).rejects.toThrow(/no_thing/);
    await expect(t.as(a, 'insert into thing_authors (thing_id, profile_id, ok) values ($1, $2, true)', [x, c])).rejects.toThrow(/permission denied/);
  });
  it('отказ тихий и окончательный, даже если строку убрать напрямую', async () => {
    const [a, b, c] = await people(3), x = await t.thing(a); await ask(a, x, b); await answer(b, x, false); await ask(a, x, c); await t.as(c, 'delete from thing_authors where thing_id = $1', [x]);
    expect(await kinds(a)).toEqual([]); for (const p of [b, c]) await expect(ask(a, x, p)).rejects.toThrow(/refused/);
  });
  it('своё приглашение можно отозвать и повторить, второй раз человека не дёргаем', async () => {
    const [a, b] = await people(2), x = await t.thing(a); await ask(a, x, b); await t.as(a, 'delete from thing_authors where thing_id = $1', [x]); expect(await kinds(b)).toEqual([]);
    await ask(a, x, b); expect(await kinds(b)).toEqual([]);
  });
  it('подтверждённого автор не убирает, сам он уходит вместе со словами', async () => {
    const [a, b, c] = await people(3), x = await joint(a, b); await ask(a, x, c); await answer(c, x);
    const about = await write(a, x, b, 'Поставил лампу'), own = await write(b, x, b, 'Весь свет'), other = await write(a, x, c, 'Держал кабель');
    expect(await t.as(a, 'delete from thing_authors where thing_id = $1 returning 1', [x])).toEqual([]);
    await expect(t.as(b, 'update thing_authors set ok = false where thing_id = $1', [x])).rejects.toThrow(/forbidden/);
    await t.as(b, 'delete from thing_authors where thing_id = $1', [x]);
    expect((await t.admin('select id from credits where id = any($1)', [[about, own, other]])).map((r) => r.id)).toEqual([other]);
  });
});

describe('слова о вкладе', () => {
  it('о себе видно сразу, о другом через три дня', async () => {
    const [a, b, c] = await people(3), x = await joint(a, b), own = await write(a, x, a, 'Написал бит'), about = await write(a, x, b, 'Пришёл в конце');
    expect([await sees(c, own), await sees(null, own)]).toEqual([true, true]);
    expect([await sees(a, about), await sees(b, about), await sees(c, about), await sees(null, about)]).toEqual([true, true, false, false]); expect(await kinds(b)).toContain('credit');
    await t.admin("update credits set open_at = now() - interval '1 second' where id = $1", [about]); expect([await sees(c, about), await sees(null, about)]).toEqual([true, true]);
  });
  it('раньше срока открывает только тот, о ком написали; правка начинает срок заново', async () => {
    const [a, b, c] = await people(3), x = await joint(a, b), id = await write(a, x, b, 'Свет');
    for (const p of [a, c]) await expect(t.as(p, 'select open_credit($1)', [id])).rejects.toThrow(/no_credit/);
    await t.as(b, 'select open_credit($1)', [id]); expect(await sees(c, id)).toBe(true);
    expect(await write(a, x, b, 'Свет')).toBe(id); expect(await sees(c, id)).toBe(true);
    expect(await write(a, x, b, 'Почти ничего')).toBe(id); expect(await sees(c, id)).toBe(false); expect((await kinds(b)).filter((k) => k === 'credit')).toHaveLength(1);
  });
  it('пишет только команда и только о команде, мимо функции нельзя', async () => {
    const [a, b, c, d] = await people(4), x = await joint(a, b); await ask(a, x, d);
    for (const [who, about] of [[c, a], [a, c], [d, a], [a, d]]) await expect(write(who, x, about, 'Слова')).rejects.toThrow(/no_person/);
    await expect(write(a, x, b, '  ')).rejects.toThrow(/need_words/);
    await expect(t.as(a, 'insert into credits (thing_id, by_id, about_id, body) values ($1, $2, $3, $4)', [x, b, a, 'Подделка'])).rejects.toThrow(/permission denied/);
    const id = await write(a, x, b, 'Свет'); await expect(t.as(a, 'update credits set open_at = now()')).rejects.toThrow(/permission denied/);
    await expect(t.as(b, 'select drop_credit($1)', [id])).rejects.toThrow(/no_credit/); await t.as(a, 'select drop_credit($1)', [id]); expect(await sees(a, id)).toBe(false);
    await expect(t.as(null, 'select write_credit($1, $2, $3)', [x, a, 'x'])).rejects.toThrow(/permission denied/);
  });
  it('скрытая вещь, пауза и закрытость от гостей прячут и титры', async () => {
    const [a, b, c] = await people(3), x = await joint(a, b), own = await write(b, x, b, 'Свет');
    await t.admin("update accounts set settings = '{\"privacy\":{\"guests\":false}}' where id = $1", [b]); expect([await sees(null, own), await sees(c, own)]).toEqual([false, true]);
    expect(await t.as(null, 'select 1 from thing_authors where thing_id = $1', [x])).toEqual([]);
    await t.admin("update profiles set status = 'suspended' where id = $1", [b]); expect(await sees(c, own)).toBe(false); await t.admin("update profiles set status = 'member' where id = $1", [b]);
    await t.admin("update things set state = 'hidden' where id = $1", [x]); expect(await sees(c, own)).toBe(false);
  });
  it('блокировка: чужих слов не видно, приглашение снято', async () => {
    const [a, b, c, d] = await people(4), x = await joint(a, b), own = await write(b, x, b, 'Свет'); await ask(a, x, d);
    await t.as(c, 'insert into blocks (blocked_id) values ($1)', [b]); expect(await sees(c, own)).toBe(false);
    await t.as(d, 'insert into blocks (blocked_id) values ($1)', [a]); expect(await t.admin('select 1 from thing_authors where profile_id = $1', [d])).toEqual([]); expect(await kinds(d)).toEqual([]);
    await expect(ask(a, x, d)).rejects.toThrow();
  });
  it('жалоба: спрятанное не видит никто, кроме писавшего, и правкой его не вернуть', async () => {
    const [a, b, c] = await people(3), x = await joint(a, b), id = await write(a, x, b, 'Живёт на такой-то улице');
    await expect(t.as(c, "select report('credit', $1, 'place')", [id])).rejects.toThrow(/no_target/);
    await expect(t.as(a, "select report('credit', $1, 'place')", [id])).rejects.toThrow(/no_target/);
    await t.as(b, "select report('credit', $1, 'place')", [id]); expect([await sees(a, id), await sees(b, id)]).toEqual([true, false]);
    expect(await t.admin('select about_id, kind from reports where target_id = $1', [id])).toEqual([{ about_id: a, kind: 'credit' }]);
    await expect(write(a, x, b, 'Другое')).rejects.toThrow(/hidden_by_moderator/);
  });
  it('старые виды жалоб работают через обёртку', async () => {
    const [a, b] = await people(2), x = await t.thing(a); await t.as(b, "select report('thing', $1, 'spam')", [x]); await expect(t.as(b, "select report('nonsense', $1, 'spam')", [x])).rejects.toThrow(/no_target/);
  });
  it('автор удалил аккаунт: вещь у соавтора, он больше не соавтор сам себе', async () => {
    const [a, b, c] = await people(3), x = await joint(a, b), own = await write(b, x, b, 'Свет'), gone = await write(a, x, a, 'Бит'), step = async (who: string, path: string) => (await t.as(who, "insert into thing_steps (thing_id, kind, path) values ($1, 'image', $2) returning id", [x, `${who}/${path}`]))[0].id;
    const first = await step(a, 'one.jpg'); await t.as(a, "insert into thing_files (thing_id, path) values ($1, $2)", [x, `${a}/main.jpg`]);
    expect((await t.as(a, 'select shared_files() as f')).map((r) => r.f).sort()).toEqual([`${a}/main.jpg`, `${a}/one.jpg`]);
    await t.admin('alter table auth.users add column if not exists last_sign_in_at timestamptz'); await t.admin('update auth.users set last_sign_in_at = now() where id = $1', [a]); await t.as(a, 'select delete_account()');
    expect(await t.admin('select author_id from things where id = $1', [x])).toEqual([{ author_id: b }]); expect(await t.admin('select 1 from thing_authors where thing_id = $1', [x])).toEqual([]);
    expect([await sees(c, own), await sees(c, gone)]).toEqual([true, false]); expect(await t.admin('select by_id from thing_steps where id = $1', [first])).toEqual([{ by_id: b }]);
  });
});

describe('изнанка', () => {
  const add = async (who: string, thing: string, over: Record<string, unknown> = {}) => { const row: Record<string, unknown> = { thing_id: thing, body: 'Шаг', ...over }, k = Object.keys(row); return (await t.as(who, `insert into thing_steps (${k.join(',')}) values (${k.map((_, i) => `$${i + 1}`).join(',')}) returning id`, Object.values(row)))[0].id as string; };
  const see = async (who: string | null, id: string) => (await t.as(who, 'select 1 from thing_steps where id = $1', [id])).length === 1;
  it('пишет автор и подтверждённая команда, место ставит сервер', async () => {
    const [a, b, c, d] = await people(4), x = await joint(a, b); await ask(a, x, d);
    const one = await add(a, x, { sort: 99 }), two = await add(b, x); expect((await t.as(c, 'select id, sort from thing_steps where thing_id = $1 order by sort', [x]))).toEqual([{ id: one, sort: 1 }, { id: two, sort: 2 }]);
    for (const p of [c, d]) await expect(add(p, x)).rejects.toThrow(/row-level security/); await expect(add(b, x, { by_id: a })).rejects.toThrow(/row-level security/);
    await expect(t.as(b, 'select order_steps($1, $2)', [x, [two, one]])).rejects.toThrow(/forbidden/); await t.as(a, 'select order_steps($1, $2)', [x, [two, one]]);
    expect((await t.as(null, 'select id from thing_steps where thing_id = $1 order by sort', [x])).map((r) => r.id)).toEqual([two, one]);
    expect(await t.as(a, "update thing_steps set body = 'Чужое' where id = $1 returning 1", [two])).toEqual([]); expect(await t.as(b, 'delete from thing_steps where id = $1 returning 1', [one])).toEqual([]); expect(await t.as(a, 'delete from thing_steps where id = $1 returning 1', [two])).toHaveLength(1);
  });
  it('чужой файл не подложить, пустой шаг не положить, не больше тридцати', async () => {
    const [a, b] = await people(2), x = await t.thing(a);
    await expect(add(a, x, { kind: 'video', path: `${b}/x.mp4` })).rejects.toThrow(/row-level security/); await expect(add(a, x, { kind: 'video' })).rejects.toThrow(/check/); await expect(add(a, x, { body: '' })).rejects.toThrow(/check/);
    for (let i = 0; i < 30; i++) await add(a, x); await expect(add(a, x)).rejects.toThrow(/path_full/);
  });
  it('черновик, скрытая вещь, уход и блокировка закрывают и шаг, и файл', async () => {
    const [a, b, c, d] = await people(4), draft = await t.thing(a, { state: 'draft' }), x = await joint(a, b), file = async (who: string, name: string) => { await t.admin("insert into storage.objects (bucket_id, name) values ('things', $1)", [`${who}/${name}`]); return `${who}/${name}`; };
    const open = async (who: string | null, name: string) => (await t.as(who, 'select 1 from storage.objects where name = $1', [name])).length === 1;
    const p1 = await file(a, 'd.mp4'), s1 = await add(a, draft, { kind: 'video', path: p1 }), p2 = await file(b, 'v.mp4'), s2 = await add(b, x, { kind: 'video', path: p2 });
    expect([await see(c, s1), await open(c, p1), await see(a, s1)]).toEqual([false, false, true]); expect([await see(c, s2), await open(c, p2), await open(null, p2)]).toEqual([true, true, true]);
    await t.as(d, 'insert into blocks (blocked_id) values ($1)', [b]); expect([await see(d, s2), await open(d, p2)]).toEqual([false, false]);
    await t.admin("update things set state = 'hidden' where id = $1", [x]); expect([await see(c, s2), await open(c, p2)]).toEqual([false, false]); await t.admin("update things set state = 'live' where id = $1", [x]);
    await t.as(b, 'delete from thing_authors where thing_id = $1', [x]); expect(await t.admin('select 1 from thing_steps where id = $1', [s2])).toEqual([]);
  });
  it('жалоба на шаг прячет только его', async () => {
    const [a, b, c] = await people(3), x = await joint(a, b), one = await add(a, x), two = await add(b, x, { kind: 'image', path: `${b}/p.jpg` });
    await t.as(c, "select report('step', $1, 'place')", [two]); expect([await see(c, two), await see(c, one), await see(b, two)]).toEqual([false, true, true]);
    expect(await t.admin('select about_id from reports where target_id = $1', [two])).toEqual([{ about_id: b }]);
  });
  it('гость открывает файл живой вещи, но не файл из разговора', async () => {
    const [a] = await people(1), x = await t.thing(a); await t.as(a, 'insert into thing_files (thing_id, path) values ($1, $2)', [x, `${a}/g.jpg`]);
    await t.admin("insert into storage.objects (bucket_id, name) values ('things', $1), ('talks', $2)", [`${a}/g.jpg`, `${a}/secret.jpg`]);
    expect((await t.as(null, 'select name from storage.objects where name like $1', [`${a}/%`])).map((r) => r.name)).toEqual([`${a}/g.jpg`]);
  });
});
