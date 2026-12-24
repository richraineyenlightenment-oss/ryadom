import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testDb } from './harness';

let t: Awaited<ReturnType<typeof testDb>>, n = 0;
beforeAll(async () => { t = await testDb(); }, 60_000);
afterAll(() => t.close());

/** Двое и открытый разговор между ними. */
async function pair(open = true) {
  const a = await t.person(`a${++n}_x`), b = await t.person(`b${n}_x`), thing = await t.thing(b);
  const [{ start_talk: talk }] = await t.as(a, "select start_talk($1, 'Можно спрошу?')", [thing]);
  if (open) await t.as(b, 'select answer_talk($1, true)', [talk]);
  return { a, b, thing, talk: talk as string };
}
const say = async (who: string, talk: string, body: string) => (await t.as(who, 'insert into messages (talk_id, body) values ($1, $2) returning id', [talk, body]))[0].id as string;
const state = async (talk: string) => (await t.admin('select state from talks where id = $1', [talk]))[0].state;

describe('согласие', () => {
  it('после отказа начавший не может попросить снова, а отказавший может передумать', async () => {
    const { a, b, talk } = await pair(false);
    await t.as(b, 'select answer_talk($1, false)', [talk]); expect(await state(talk)).toBe('closed');
    await t.as(a, 'select answer_talk($1, true)', [talk]); expect(await state(talk)).toBe('closed');
    await expect(say(a, talk, 'ну пожалуйста')).rejects.toThrow();
    expect(await t.as(a, "select 1 from notices where kind = 'talk_open'")).toHaveLength(0);
    await t.as(b, 'select answer_talk($1, true)', [talk]); expect(await state(talk)).toBe('open');
  });
  it('до согласия файл не прислать', async () => {
    const a = await t.person('pic_a'), b = await t.person('pic_b'), [{ start_talk: talk }] = await t.as(a, 'select start_talk($1)', [await t.thing(b)]);
    await expect(t.as(a, "insert into messages (talk_id, kind, file) values ($1, 'image', $2)", [talk, { path: `${a}/x.jpg` }])).rejects.toThrow(/ask_first/);
    await say(a, talk, 'сначала словами');
  });
  it('о согласии приходит повод', async () => {
    const { a, b } = await pair();
    expect(await t.as(a, "select from_id from notices where kind = 'talk_open'")).toEqual([{ from_id: b }]);
  });
  it('десять просьб в сутки, одиннадцатая не проходит, открытые не считаются', async () => {
    const a = await t.person('many_asks');
    for (let i = 0; i < 11; i++) {
      const b = await t.person(`asked_${i}`), thing = await t.thing(b), [{ start_talk: talk }] = await t.as(a, 'select start_talk($1)', [thing]);
      if (!i) await t.as(b, 'select answer_talk($1, true)', [talk]);
    }
    const last = await t.thing(await t.person('asked_last'));
    await expect(t.as(a, 'select start_talk($1)', [last])).rejects.toThrow(/too_many_asks/);
  });
});

describe('сообщения', () => {
  it('даты ставит сервер, дату создания и автора не подделать', async () => {
    const { a, b, talk } = await pair(), id = await say(a, talk, 'раз');
    await t.as(a, "update messages set body = 'два', edited_at = '2001-01-01' where id = $1", [id]);
    const [m] = await t.as(b, 'select body, edited_at from messages where id = $1', [id]);
    expect(m.body).toBe('два'); expect(new Date(m.edited_at).getFullYear()).toBeGreaterThan(2020);
    await expect(t.as(a, "insert into messages (talk_id, body, created_at) values ($1, 'x', '2001-01-01')", [talk])).rejects.toThrow(/permission denied/);
    await expect(t.as(a, "insert into messages (talk_id, author_id, body) values ($1, $2, 'от чужого имени')", [talk, b])).rejects.toThrow();
    expect(await t.as(b, "update messages set body = 'не твоё' where id = $1 returning id", [id])).toEqual([]);
    await expect(say(a, talk, '   ')).rejects.toThrow(/empty_message/);
  });
  it('убранное теряет текст, файл и место, вернуть его нельзя', async () => {
    const { a, b, talk } = await pair(), path = `${a}/x.jpg`;
    await t.as(a, "insert into storage.objects (bucket_id, name) values ('talks', $1)", [path]);
    const [{ id }] = await t.as(a, `insert into messages (talk_id, kind, body, file, anchor) values ($1, 'image', 'секрет', $2, '{"x":0.1,"y":0.2}') returning id`, [talk, { path, name: 'x.jpg' }]);
    expect(await t.as(b, "select name from storage.objects where bucket_id = 'talks'")).toHaveLength(1);
    await t.as(a, 'update messages set gone_at = now() where id = $1', [id]);
    expect((await t.as(b, 'select body, file, anchor from messages where id = $1', [id]))[0]).toEqual({ body: '', file: null, anchor: null });
    expect(await t.as(b, "select name from storage.objects where bucket_id = 'talks'")).toHaveLength(0);
    await expect(t.as(a, "update messages set gone_at = null, body = 'снова' where id = $1", [id])).rejects.toThrow(/message_gone/);
  });
  it('после закрытия или блокировки правкой не достать, но убрать своё можно', async () => {
    const { a, b, talk } = await pair(), id = await say(a, talk, 'спокойно');
    await t.as(b, 'select answer_talk($1, false)', [talk]);
    await expect(t.as(a, "update messages set body = 'гадость' where id = $1", [id])).rejects.toThrow(/forbidden/);
    await t.as(a, 'update messages set gone_at = now() where id = $1', [id]);
  });
  it('ответить и пометить можно только в своём разговоре', async () => {
    const one = await pair(), two = await pair(), id = await say(one.a, one.talk, 'сюда');
    await t.as(one.b, "insert into messages (talk_id, body, quote_id, anchor) values ($1, 'вижу', $2, $3)", [one.talk, id, { message: id, t: 3 }]);
    await expect(t.as(two.a, "insert into messages (talk_id, body, quote_id) values ($1, 'чужое', $2)", [two.talk, id])).rejects.toThrow(/bad_quote/);
    await expect(t.as(two.a, "insert into messages (talk_id, body, anchor) values ($1, 'чужое', $2)", [two.talk, { message: id }])).rejects.toThrow(/bad_anchor/);
  });
  it('чужой черновик не показать ссылкой и чужой файл не приложить', async () => {
    const { a, b, talk } = await pair(), draft = await t.thing(b, { state: 'draft' });
    await expect(t.as(a, "insert into messages (talk_id, kind, ref_id) values ($1, 'thing', $2)", [talk, draft])).rejects.toThrow(/no_thing/);
    await expect(t.as(a, "insert into messages (talk_id, kind, file) values ($1, 'file', $2)", [talk, { path: `${b}/чужой.zip` }])).rejects.toThrow();
  });
  it('шестьдесят в минуту и не больше', async () => {
    const { a, talk } = await pair();
    await t.admin("insert into messages (talk_id, author_id, body) select $1, $2, 'x' from generate_series(1, 59)", [talk, a]);
    await expect(say(a, talk, 'ещё')).rejects.toThrow(/too_fast/);
  });
  it('в круге не видно того, кого заблокировал', async () => {
    const [a, b, c] = [await t.person('ring_a'), await t.person('ring_b'), await t.person('ring_c')];
    const [{ id }] = await t.admin("insert into talks (kind, state) values ('circle', 'open') returning id");
    for (const p of [a, b, c]) await t.admin('insert into talk_members (talk_id, profile_id, accepted) values ($1, $2, true)', [id, p]);
    await say(a, id, 'всем привет'); await t.as(c, 'insert into blocks (blocked_id) values ($1)', [a]);
    expect(await t.as(b, 'select body from messages where talk_id = $1', [id])).toHaveLength(1);
    expect(await t.as(c, 'select body from messages where talk_id = $1', [id])).toHaveLength(0);
  });
});

describe('список', () => {
  it('показывает последнее, новое и собеседника, а чужие разговоры нет', async () => {
    const { a, b, talk } = await pair(), other = await pair(); await say(b, talk, 'слушаю');
    const [row, ...rest] = await t.as(a, 'select * from my_talks()');
    expect(rest).toEqual([]); expect(row).toMatchObject({ id: talk, other_id: b, state: 'open', fresh: true, last: { body: 'слушаю', author_id: b } });
    expect((await t.as(other.a, 'select id from my_talks()')).map((r) => r.id)).toEqual([other.talk]);
    await t.as(a, 'update talk_members set read_at = now() where talk_id = $1 and profile_id = $2', [talk, a]);
    expect((await t.as(a, 'select fresh from my_talks()'))[0].fresh).toBe(false);
    await t.as(b, 'insert into blocks (blocked_id) values ($1)', [a]);
    expect(await t.as(a, 'select id from my_talks()')).toEqual([]);
    await expect(t.as(null, 'select * from my_talks()')).rejects.toThrow(/permission denied/);
  });
  it('один повод на разговор, пока не увидел', async () => {
    const { a, b, talk } = await pair(); for (const x of ['раз', 'два', 'три']) await say(b, talk, x);
    expect(await t.as(a, "select data from notices where kind = 'message'")).toEqual([{ data: { talk } }]);
    await t.as(a, "update notices set seen_at = now() where kind = 'message'"); await say(b, talk, 'четыре');
    expect(await t.as(a, "select id from notices where kind = 'message'")).toHaveLength(2);
  });
});
