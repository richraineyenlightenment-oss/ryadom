import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testDb } from './harness';

let t: Awaited<ReturnType<typeof testDb>>, anya: string, lev: string, ira: string, fresh: string, mod: string, work: string;
beforeAll(async () => {
  t = await testDb();
  [anya, lev, ira, mod] = [await t.person('anya'), await t.person('lev'), await t.person('ira'), await t.person('mod')];
  fresh = await t.person('fresh', 'newcomer');
  await t.admin('insert into public.moderators values ($1)', [mod]);
  work = await t.thing(anya);
}, 60_000);
afterAll(() => t.close());

describe('таблицы', () => {
  it('у каждой таблицы включён RLS', async () => {
    expect(await t.admin("select relname from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r','p') and not relrowsecurity")).toEqual([]);
  });
  it('серверу открыта каждая таблица: сами права не появятся', async () => {
    expect(await t.admin("select relname from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r','p') and not has_table_privilege('service_role', oid, 'select, insert')")).toEqual([]);
  });
  it('у security definer закреплён search_path', async () => {
    expect(await t.admin("select proname from pg_proc where pronamespace in ('public'::regnamespace, 'private'::regnamespace) and prosecdef and not coalesce(array_to_string(proconfig, ','), '') like '%search_path=%'")).toEqual([]);
  });
  it('гость не может вызвать ни одну функцию записи', async () => {
    const open = await t.admin("select proname from pg_proc where pronamespace = 'public'::regnamespace and prosecdef and provolatile = 'v' and has_function_privilege('anon', oid, 'execute')");
    expect(open).toEqual([]);
  });
});

describe('вход', () => {
  it('новый пользователь получает профиль, настройки и мир', async () => {
    const [u] = await t.admin("insert into auth.users (email) values ('x@test.local') returning id");
    expect(await t.as(u.id, 'select status from profiles where id = $1', [u.id])).toEqual([{ status: 'newcomer' }]);
    expect(await t.as(u.id, 'select id from accounts')).toHaveLength(1);
    expect(await t.as(u.id, 'select id from worlds where id = $1', [u.id])).toHaveLength(1);
  });
  it('три ступени: ещё не начал, первая вещь, делает постоянно', async () => {
    const p = await t.person('steps', 'newcomer'), at = async () => (await t.as(null, 'select standing($1)', [p]))[0].standing;
    expect(await at()).toBe('looking');
    await t.admin("update profiles set status = 'member' where id = $1", [p]); await t.thing(p); expect(await at()).toBe('first');
    await t.thing(p); await t.thing(p); expect(await at()).toBe('maker');
  });
  it('сам себя участником не сделает', async () => {
    await expect(t.as(fresh, "update profiles set status = 'member' where id = $1", [fresh])).rejects.toThrow(/permission denied/);
    await expect(t.as(fresh, "insert into things (title, state) values ('Реклама', 'live')")).rejects.toThrow();
    await expect(t.as(fresh, 'insert into moderators values ($1)', [fresh])).rejects.toThrow();
  });
  it('вход через вещь: рассказ, согласие, ответ живого человека', async () => {
    const [{ id }] = await t.as(fresh, "insert into things (title) values ('Черновик') returning id");
    await expect(t.as(fresh, 'select apply_with($1)', [id])).rejects.toThrow(/tell_how/);
    await t.as(fresh, "update things set how = 'Сшил из старой куртки' where id = $1", [id]);
    await expect(t.as(fresh, 'select apply_with($1)', [id])).rejects.toThrow(/need_consent/);
    await t.as(fresh, 'update accounts set age_ok_at = now(), rules_ok_at = now()');
    await t.as(fresh, 'select apply_with($1)', [id]);
    expect(await t.as(lev, 'select id from things where id = $1', [id])).toEqual([]);
    expect(await t.as(mod, 'select id from things where id = $1', [id])).toHaveLength(1);
    await expect(t.as(lev, "select review_entry($1, true, 'ок')", [fresh])).rejects.toThrow(/not_moderator/);
    await t.as(mod, "select review_entry($1, true, 'Крутой карман')", [fresh]);
    expect(await t.as(lev, 'select id from things where id = $1', [id])).toHaveLength(1);
    expect((await t.as(fresh, 'select kind from notices')).map((n) => n.kind)).toContain('welcome');
  });
});

describe('вещи', () => {
  it('гость видит живое, но не черновики, ответы и личное', async () => {
    const draft = await t.thing(anya, { state: 'draft' });
    const seen = (await t.as(null, 'select id from things')).map((r) => r.id);
    expect(seen).toContain(work); expect(seen).not.toContain(draft);
    for (const table of ['replies', 'accounts', 'messages', 'talks', 'saves', 'notices', 'blocks']) await expect(t.as(null, `select * from ${table}`)).rejects.toThrow(/permission denied/);
  });
  it('чужое не изменить и не удалить', async () => {
    expect(await t.as(lev, "update things set title = 'Моё' where id = $1 returning id", [work])).toEqual([]);
    expect(await t.as(lev, 'delete from things where id = $1 returning id', [work])).toEqual([]);
    await expect(t.as(lev, "insert into things (author_id, title) values ($1, 'Подделка')", [anya])).rejects.toThrow();
    await expect(t.as(lev, "insert into thing_files (thing_id, path) values ($1, 'x')", [work])).rejects.toThrow();
  });
  it('скрытое модератором автор не вернёт', async () => {
    const id = await t.thing(anya, { state: 'hidden' });
    await expect(t.as(anya, "update things set state = 'live' where id = $1", [id])).rejects.toThrow(/hidden_by_moderator/);
  });
  it('ответ приходит автору поводом, «помогло» ставит только автор вещи', async () => {
    const [{ id }] = await t.as(lev, "insert into replies (thing_id, body) values ($1, 'Свет слева сильнее') returning id", [work]);
    expect(await t.as(anya, "select from_id from notices where kind = 'reply'")).toEqual([{ from_id: lev }]);
    expect(await t.as(lev, 'update replies set helped = true where id = $1 returning id', [id])).toEqual([]);
    expect(await t.as(anya, 'update replies set helped = true where id = $1 returning id', [id])).toHaveLength(1);
    await expect(t.as(anya, "update replies set body = 'другое' where id = $1", [id])).rejects.toThrow(/permission denied/);
  });
  it('что мир меняет у других, выбирает только хозяин и только из общего списка', async () => {
    const put = (who: string, reach: string) => t.as(who, 'update worlds set reach = $2::text[] where id = $1 returning reach', [anya, reach]);
    expect(await put(anya, '{back,title,card,gel,keys,bar,bits}')).toHaveLength(1); expect(await put(anya, '{}')).toEqual([{ reach: [] }]); expect(await put(lev, '{title}')).toEqual([]);
    for (const bad of ['{screen}', '{spot,back}', '{title,NULL}']) await expect(put(anya, bad)).rejects.toThrow(/worlds_reach_known/);
  });
  it('приостановленный участник пропадает вместе с вещами', async () => {
    const p = await t.person('gone'), id = await t.thing(p);
    await t.admin("update profiles set status = 'suspended' where id = $1", [p]);
    expect(await t.as(lev, 'select id from things where id = $1', [id])).toEqual([]);
    expect(await t.as(null, 'select id from worlds where id = $1', [p])).toEqual([]);
  });
});

describe('разговоры', () => {
  it('начинается с вещи, до согласия одно сообщение, потом свободно', async () => {
    const [{ start_talk: talk }] = await t.as(lev, "select start_talk($1, 'Хочу под это свет')", [work]);
    await expect(t.as(lev, "insert into messages (talk_id, body) values ($1, 'ау')", [talk])).rejects.toThrow();
    await expect(t.as(anya, "insert into messages (talk_id, body) values ($1, 'рано')", [talk])).rejects.toThrow();
    expect(await t.as(ira, 'select * from messages where talk_id = $1', [talk])).toEqual([]);
    await t.as(anya, 'select answer_talk($1, true)', [talk]);
    await t.as(anya, "insert into messages (talk_id, body) values ($1, 'Давай')", [talk]);
    expect(await t.as(lev, 'select body from messages where talk_id = $1', [talk])).toHaveLength(2);
    expect((await t.as(lev, 'select known_people() as id')).map((r) => r.id)).toEqual([anya]);
    expect((await t.as(lev, "select start_talk($1, 'ещё')", [work]))[0].start_talk).toBe(talk);
    await expect(t.as(ira, 'select answer_talk($1, true)', [talk])).rejects.toThrow(/no_talk/);
  });
  it('блокировка прячет вещи и закрывает переписку в обе стороны', async () => {
    const mine = await t.thing(ira), [{ start_talk: talk }] = await t.as(lev, 'select start_talk($1)', [mine]);
    await t.as(ira, 'select answer_talk($1, true)', [talk]);
    await t.as(ira, 'insert into blocks (blocked_id) values ($1)', [lev]);
    expect(await t.as(lev, 'select id from things where id = $1', [mine])).toEqual([]);
    expect(await t.as(lev, 'select id from profiles where id = $1', [ira])).toEqual([]);
    await expect(t.as(lev, "insert into messages (talk_id, body) values ($1, 'эй')", [talk])).rejects.toThrow();
    await expect(t.as(ira, "insert into messages (talk_id, body) values ($1, 'эй')", [talk])).rejects.toThrow();
    expect(await t.as(lev, 'select * from blocks')).toEqual([]);
  });
});

describe('файлы', () => {
  it('класть можно только в свою папку, читать только то, что видно', async () => {
    await t.as(anya, "insert into storage.objects (bucket_id, name) values ('things', $1)", [`${anya}/a.jpg`]);
    await expect(t.as(lev, "insert into storage.objects (bucket_id, name) values ('things', $1)", [`${anya}/b.jpg`])).rejects.toThrow();
    expect(await t.as(lev, "select name from storage.objects where bucket_id = 'things'")).toEqual([]);
    await t.as(anya, 'insert into thing_files (thing_id, path) values ($1, $2)', [work, `${anya}/a.jpg`]);
    expect(await t.as(lev, "select name from storage.objects where bucket_id = 'things'")).toHaveLength(1);
  });
  it('чужой закрытый файл нельзя открыть, сославшись на него из своей вещи', async () => {
    await t.as(anya, "insert into storage.objects (bucket_id, name) values ('things', $1)", [`${anya}/secret.jpg`]);
    const trap = await t.thing(lev);
    await expect(t.as(lev, 'insert into thing_files (thing_id, path) values ($1, $2)', [trap, `${anya}/secret.jpg`])).rejects.toThrow();
    await expect(t.as(lev, 'insert into thing_files (thing_id, path, thumb_path) values ($1, $2, $3)', [trap, `${lev}/a.jpg`, `${anya}/secret.jpg`])).rejects.toThrow();
  });
});
