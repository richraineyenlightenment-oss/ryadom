import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testDb } from './harness';

let t: Awaited<ReturnType<typeof testDb>>, anya: string, lev: string, ira: string, mod: string, second: string;
const report = (who: string, kind: string, id: string, why = 'spam', words = '') => t.as(who, 'select report($1, $2, $3, $4)', [kind, id, why, words]);
const open = async (id: string) => (await t.admin("select id from reports where target_id = $1 and state = 'open' order by created_at limit 1", [id]))[0]?.id as string;
const decide = async (who: string, id: string, action: string, words = 'Пояснение', rule = 'spam') => (await t.as(who, 'select decide($1, $2, $3, $4) as id', [await open(id), action, rule, words]))[0].id as string;
const state = async (id: string) => (await t.admin('select state from things where id = $1', [id]))[0].state;
const status = async (id: string) => (await t.admin('select status from profiles where id = $1', [id]))[0].status;
const told = async (id: string) => (await t.admin('select kind from notices where owner_id = $1 order by created_at', [id])).map((n) => n.kind);
const talkOf = async (a: string, b: string) => { const [{ id }] = await t.as(a, 'select start_talk($1) as id', [await t.thing(b)]); await t.as(b, 'select answer_talk($1, true)', [id]); return id as string; };

beforeAll(async () => {
  t = await testDb();
  await t.pg.exec('alter table auth.users add column if not exists last_sign_in_at timestamptz');
  [anya, lev, ira, mod, second] = [await t.person('anya'), await t.person('lev'), await t.person('ira'), await t.person('mod'), await t.person('second')];
  await t.admin('insert into moderators values ($1), ($2)', [mod, second]);
}, 60_000);
afterAll(() => t.close());

describe('жалоба', () => {
  it('видят только модераторы, подделать решение нельзя', async () => {
    const id = await t.thing(anya); await report(lev, 'thing', id, 'spam', 'Реклама');
    expect(await t.as(mod, 'select words from reports where target_id = $1', [id])).toEqual([{ words: 'Реклама' }]);
    for (const p of [anya, lev]) expect(await t.as(p, 'select * from reports')).toEqual([]);
    await expect(t.as(null, 'select * from reports')).rejects.toThrow(/permission denied/);
    await expect(t.as(lev, "insert into reports (kind, target_id, reason) values ('thing', $1, 'spam')", [id])).rejects.toThrow(/permission denied/);
    await expect(t.as(lev, "select decide($1, 'hide', 'spam', 'нет')", [await open(id)])).rejects.toThrow(/not_moderator/);
    expect(await state(id)).toBe('live');
  });
  it('повторная жалоба того же человека не множится', async () => {
    const id = await t.thing(anya); await report(lev, 'thing', id); await report(lev, 'thing', id, 'stolen');
    expect(await t.admin('select reason from reports where target_id = $1', [id])).toEqual([{ reason: 'stolen' }]);
  });
  it('на своё, на невидимое и на чужой разговор пожаловаться нельзя', async () => {
    const own = await t.thing(lev), draft = await t.thing(anya, { state: 'draft' }), talk = await talkOf(anya, ira);
    const [{ id }] = await t.as(anya, "insert into messages (talk_id, body) values ($1, 'личное') returning id", [talk]);
    for (const [k, x] of [['thing', own], ['thing', draft], ['message', id], ['person', lev]]) await expect(report(lev, k, x)).rejects.toThrow(/no_target/);
    await report(ira, 'message', id, 'abuse');
    expect((await t.as(mod, 'select snapshot from reports where target_id = $1', [id]))[0].snapshot.body).toBe('личное');
    expect(await t.as(mod, 'select * from messages where id = $1', [id])).toEqual([]);
  });
  it('срочное прячется сразу, оставленное человеком повторно само не прячется', async () => {
    const id = await t.thing(anya); await report(lev, 'thing', id, 'place');
    expect(await state(id)).toBe('hidden'); expect(await told(anya)).toContain('held'); expect(await told(mod)).toContain('urgent');
    await expect(t.as(anya, "update things set state = 'live' where id = $1", [id])).rejects.toThrow();
    await decide(mod, id, 'keep', ''); expect(await state(id)).toBe('live'); expect(await told(lev)).toContain('report_done'); expect(await told(anya)).toContain('kept');
    await report(ira, 'thing', id, 'place'); expect(await state(id)).toBe('live');
  });
  it('новичок не может спрятать чужую вещь жалобой', async () => {
    const id = await t.thing(anya), fresh = await t.person('novice', 'newcomer');
    await report(fresh, 'thing', id, 'child'); expect(await state(id)).toBe('live'); expect(await open(id)).toBeTruthy();
  });
  it('спрятанные ответ и сообщение не видит никто, кроме автора', async () => {
    const thing = await t.thing(ira), [{ id: reply }] = await t.as(anya, "insert into replies (thing_id, body) values ($1, 'адрес человека') returning id", [thing]);
    await report(lev, 'reply', reply, 'place');
    expect(await t.as(lev, 'select id from replies where id = $1', [reply])).toEqual([]); expect(await t.as(anya, 'select id from replies where id = $1', [reply])).toHaveLength(1);
    const talk = await talkOf(anya, lev), [{ id: msg }] = await t.as(anya, "insert into messages (talk_id, body) values ($1, 'фото') returning id", [talk]);
    await report(lev, 'message', msg, 'intimate'); expect(await t.as(lev, 'select id from messages where id = $1', [msg])).toEqual([]);
  });
});

describe('решение', () => {
  it('модератор не судит себя и своё', async () => {
    const id = await t.thing(mod); await report(lev, 'thing', id);
    expect(await t.as(mod, 'select id from reports where target_id = $1', [id])).toEqual([]);
    await expect(decide(mod, id, 'keep')).rejects.toThrow(/other_moderator/); await expect(decide(second, id, 'close')).rejects.toThrow(/bad_action/);
    await decide(second, id, 'hide'); expect(await state(id)).toBe('hidden');
  });
  it('без слов решать нельзя', async () => { const id = await t.thing(anya); await report(lev, 'thing', id); await expect(decide(mod, id, 'hide', ' ')).rejects.toThrow(/need_words/); });
  it('пауза прячет человека, сама снимается через срок', async () => {
    const p = await t.person('noisy'), id = await t.thing(p), other = await t.thing(p); await report(lev, 'thing', id, 'abuse'); await decide(mod, id, 'pause', 'Оскорбления', 'abuse');
    expect(await status(p)).toBe('suspended'); expect(await t.as(lev, 'select id from things where id = $1', [other])).toEqual([]);
    await expect(t.as(p, "insert into things (title, state) values ('Ещё', 'live')")).rejects.toThrow();
    expect((await t.as(p, 'select my_hold() as h'))[0].h).toMatchObject({ rule: 'abuse', words: 'Оскорбления', appeal: 'open' });
    await expect(t.as(p, 'select * from suspensions')).rejects.toThrow(/permission denied/);
    await t.admin("update suspensions set until = now() - interval '1 minute' where id = $1", [p]);
    expect((await t.as(p, 'select my_hold() as h'))[0].h).toBeNull(); expect(await status(p)).toBe('member'); expect(await state(id)).toBe('hidden');
  });
  it('обжалование смотрит второй и возвращает всё как было', async () => {
    const p = await t.person('wronged'), id = await t.thing(p); await report(lev, 'thing', id); const d = await decide(mod, id, 'close');
    await expect(t.as(lev, "select appeal($1, 'за друга')", [d])).rejects.toThrow(/no_appeal/);
    await t.as(p, "select appeal($1, 'Это не реклама')", [d]); await expect(t.as(p, "select appeal($1, 'ещё')", [d])).rejects.toThrow(/no_appeal/);
    await expect(t.as(mod, "select review_appeal($1, true, 'ок')", [d])).rejects.toThrow(/other_moderator/);
    await t.as(second, "select review_appeal($1, true, 'Ты прав')", [d]);
    expect(await status(p)).toBe('member'); expect(await state(id)).toBe('live'); expect(await told(p)).toContain('appeal_done'); expect(await t.admin('select * from private.closed_mails')).toEqual([]);
  });
  it('закрытый аккаунт не возвращается с той же почтой', async () => {
    const p = await t.person('banned'); await report(lev, 'person', p, 'abuse'); await decide(mod, p, 'close');
    await t.admin('delete from auth.users where id = $1', [p]);
    const [{ id }] = await t.admin("insert into auth.users (email) values ('BANNED@test.local') returning id"); expect(await status(id)).toBe('suspended');
  });
});

describe('фильтр слов', () => {
  it('зовёт человека, но сам не прячет', async () => {
    const id = await t.thing(anya, { body: 'Лучшее Казино тут' }), clean = await t.thing(anya, { body: 'Снял подъезд' }), at = await t.thing(anya, { body: 'тут 50.45012, 30.52341' });
    expect(await t.admin('select reason, reporter_id from reports where target_id = $1', [id])).toEqual([{ reason: 'spam', reporter_id: null }]);
    expect((await t.admin('select reason from reports where target_id = $1', [at]))[0].reason).toBe('place');
    expect(await open(await t.thing(anya, { title: 'Закладка для книги' }))).toBeUndefined();
    expect(await open(clean)).toBeUndefined(); expect(await state(id)).toBe('live');
  });
});

describe('приватность', () => {
  it('закрытого от гостей не видно без аккаунта вместе с вещами и файлами', async () => {
    const p = await t.person('shy'), id = await t.thing(p); await t.as(p, 'insert into thing_files (thing_id, path) values ($1, $2)', [id, `${p}/a.jpg`]);
    const see = async (who: string | null) => [await t.as(who, 'select id from profiles where id = $1', [p]), await t.as(who, 'select id from worlds where id = $1', [p]), await t.as(who, 'select id from things where id = $1', [id]), await t.as(who, 'select id from thing_files where thing_id = $1', [id])].map((r) => r.length);
    expect(await see(null)).toEqual([1, 1, 1, 1]);
    await t.as(p, `update accounts set settings = '{"privacy": {"guests": false}}'`); expect(await see(null)).toEqual([0, 0, 0, 0]); expect(await see(lev)).toEqual([1, 1, 1, 1]);
  });
  it('кто не хочет новых разговоров, тому не пишут, а сам начать может', async () => {
    const p = await t.person('quiet'), id = await t.thing(p); await t.as(p, `update accounts set settings = '{"privacy": {"talks": false}}'`);
    await expect(t.as(lev, 'select start_talk($1)', [id])).rejects.toThrow(/talks_closed/); await t.as(p, 'select start_talk($1)', [await t.thing(lev)]);
  });
  it('заблокированных видно только в своём списке', async () => {
    await t.as(ira, 'insert into blocks (blocked_id) values ($1)', [lev]); expect((await t.as(ira, 'select name from my_blocks()')).map((r) => r.name)).toEqual(['lev']);
    expect(await t.as(lev, 'select * from my_blocks()')).toEqual([]); await t.as(ira, 'delete from blocks where blocked_id = $1', [lev]);
  });
  it('пометку ставит только автор', async () => {
    const id = await t.thing(anya); await expect(t.as(lev, "insert into thing_labels values ($1, 'nude')", [id])).rejects.toThrow();
    await t.as(anya, "insert into thing_labels values ($1, 'nude')", [id]); expect(await t.as(null, 'select label from thing_labels where thing_id = $1', [id])).toEqual([{ label: 'nude' }]);
  });
});

describe('удаление аккаунта', () => {
  it('нужен свежий код, общая работа остаётся соавтору, остальное исчезает', async () => {
    const p = await t.person('leaving'), own = await t.thing(p), both = await t.thing(p);
    await t.as(p, 'insert into thing_authors (thing_id, profile_id) values ($1, $2)', [both, lev]); await t.as(lev, 'update thing_authors set ok = true where thing_id = $1', [both]);
    await t.as(p, 'insert into thing_files (thing_id, path) values ($1, $2)', [both, `${p}/both.jpg`]); await report(ira, 'thing', own, 'stolen');
    expect((await t.as(p, 'select shared_files() as f')).map((r) => r.f)).toEqual([`${p}/both.jpg`]);
    await expect(t.as(p, 'select delete_account()')).rejects.toThrow(/need_code/);
    await t.admin('update auth.users set last_sign_in_at = now() where id = $1', [p]); await t.as(p, 'select delete_account()');
    expect(await t.admin('select id from profiles where id = $1', [p])).toEqual([]); expect(await t.admin('select id from things where id = $1', [own])).toEqual([]);
    expect(await t.admin('select author_id from things where id = $1', [both])).toEqual([{ author_id: lev }]);
    expect(await t.admin('select id from private.erased where id = $1', [p])).toHaveLength(1); expect(await open(own)).toBeTruthy();
  });
});

describe('уведомление раз в день', () => {
  const words = async (p: string) => (await t.admin("select private.digest_words($1, now() - interval '1 day') as w", [p]))[0].w;
  it('молчит, когда нечего сказать, и слушает выключенные поводы', async () => {
    const p = await t.person('calm'), id = await t.thing(p); expect(await words(p)).toBeNull();
    for (const w of [anya, lev, ira]) await t.as(w, "insert into replies (thing_id, body) values ($1, 'Ок')", [id]);
    expect(await words(p)).toBe('Сьогодні для тебе: anya, ira і ще 1');
    await t.as(p, `update accounts set settings = '{"notify": {"reply": false}}'`); expect(await words(p)).toBeNull();
  });
  it('одно в сутки и только около выбранного времени', async () => {
    const p = await t.person('once'), id = await t.thing(p); await t.as(p, "select add_device('ExponentPushToken[abc]')"); await t.as(lev, "insert into replies (thing_id, body) values ($1, 'Ок')", [id]);
    await t.admin("update accounts set timezone = 'UTC', notify_at = ((now() at time zone 'UTC') + interval '2 hours')::time where id = $1", [p]); expect((await t.admin('select private.digest() as n'))[0].n).toBe(0);
    await t.admin("update accounts set notify_at = ((now() at time zone 'UTC') - interval '5 minutes')::time where id = $1", [p]); expect((await t.admin('select private.digest() as n'))[0].n).toBe(1);
    await t.as(ira, "insert into replies (thing_id, body) values ($1, 'И я')", [id]); expect((await t.admin('select private.digest() as n'))[0].n).toBe(0);
  });
  it('чужой телефон не подсунуть', async () => { await expect(t.as(lev, "select add_device('http://evil')")).rejects.toThrow(/bad_token/); await expect(t.as(lev, 'select * from private.devices')).rejects.toThrow(/permission denied/); });
  it('уборка стирает старые жалобы', async () => { const id = await t.thing(anya); await report(lev, 'thing', id); await decide(mod, id, 'keep', ''); await t.admin("update reports set created_at = now() - interval '13 months' where target_id = $1", [id]); await t.admin('select private.tidy()'); expect(await t.admin('select id from reports where target_id = $1', [id])).toEqual([]); });
});

describe('круги и показанное рядом', () => {
  it('одна срочная жалоба зовёт модератора, но круг не закрывает; закрытый круг модератор может вернуть', async () => {
    const [{ id: circle }] = await t.admin("select id from circles where topic_id = 'seam'"), sees = async () => (await t.as(lev, 'select 1 from circles where id = $1', [circle])).length;
    await t.admin('delete from notices'); await report(ira, 'circle', circle, 'place'); expect(await sees()).toBe(1); expect(await told(mod)).toEqual(['urgent']);
    await expect(decide(mod, circle, 'close')).rejects.toThrow(/bad_action/);
    const d = await decide(mod, circle, 'hide'); expect(await sees()).toBe(0);
    await expect(t.as(lev, 'select give_back($1)', [d])).rejects.toThrow(/not_moderator/); await t.as(second, 'select give_back($1)', [d]); expect(await sees()).toBe(1);
    await expect(t.as(mod, 'select give_back($1)', [d])).rejects.toThrow(/no_report/);
  });
  it('показанное рядом прячется сразу только в той посиделке, решение «убрать» стирает строку', async () => {
    const waves = (await t.admin("insert into waves (ends_at) values (now() + interval '20 minutes'), (now() + interval '21 minutes') returning id")).map((w) => w.id as string);
    for (const w of waves) await t.admin("insert into wave_people (wave_id, profile_id, doing) values ($1, $2, 'шью')", [w, anya]);
    const sees = async (who: string) => (await t.as(who, 'select wave_id from wave_people where profile_id = $1', [anya])).map((r) => r.wave_id);
    expect(await sees(lev)).toHaveLength(2);
    await t.as(lev, "select report('beside', $1, 'intimate', '', $2)", [anya, waves[0]]); expect(await sees(ira)).toEqual([waves[1]]); expect(await sees(anya)).toHaveLength(2);
    await decide(mod, anya, 'hide'); expect(await sees(anya)).toEqual([waves[1]]); expect(await t.admin("select * from held where kind = 'beside'")).toEqual([]);
  });
});
