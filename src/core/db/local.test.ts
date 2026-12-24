import { beforeEach, expect, it } from 'vitest';
import { PEOPLE, THINGS, seed } from '../data/seed';
import { createLocalDb, localHide } from './local';

let me: string | null, db: ReturnType<typeof createLocalDb>;
beforeEach(() => { me = PEOPLE.matvey; db = createLocalDb({ seed, me: () => me }); });

it('фильтр, порядок и предел', async () => {
  const list = await db.list('things', { where: { author_id: { in: [PEOPLE.mykyta] }, state: 'live' }, order: [['live_at', 'desc']], limit: 2 });
  expect(list.map((t) => t.title)).toEqual(['Гнилушки', 'Пиджак']);
});
it('вставка берёт значения по умолчанию и себя автором', async () => {
  const t = await db.insert('things', { title: 'Проба' });
  expect(t).toMatchObject({ author_id: me, state: 'draft', kind: 'work' });
  await expect(db.insert('marks', { part: 'font', from_id: PEOPLE.ira, nope: 1 } as any)).rejects.toMatchObject({ code: 'bad_column' });
  me = null; await expect(db.insert('things', { title: 'Гость' })).rejects.toMatchObject({ code: 'signed_out' });
});
it('put заменяет по ключу', async () => {
  await db.put('marks', { part: 'font', from_id: PEOPLE.ira }); await db.put('marks', { part: 'font', from_id: PEOPLE.lev });
  expect((await db.list('marks')).map((m) => m.from_id)).toEqual([PEOPLE.lev]);
});
it('разговор начинается с вещи и открывается вдвоём', async () => {
  const talk = await db.rpc('start_talk', { thing: THINGS.shroom, first: 'Можно оживлю?' });
  expect(await db.one('talks', { id: talk })).toMatchObject({ state: 'asked' });
  me = PEOPLE.ira; await db.rpc('answer_talk', { talk, yes: true });
  expect(await db.one('talks', { id: talk })).toMatchObject({ state: 'open' });
  expect(await db.rpc('known_people', {})).toEqual([PEOPLE.matvey]);
});
it('память переживает перезапуск, а изменения слышны', async () => {
  let kept: string | null = null; const store = { load: async () => kept, save: async (t: string) => { kept = t; } };
  const one = createLocalDb({ seed, me: () => me, store }), heard: string[] = []; one.onChange((t) => heard.push(t));
  await one.insert('things', { title: 'Останусь' }); await new Promise((r) => setTimeout(r, 250));
  const two = createLocalDb({ seed, me: () => me, store });
  expect(await two.one('things', { title: 'Останусь' })).not.toBeNull(); expect(heard).toEqual(['things']);
});
it('скрытое политикой не отдаётся, но и не пропадает', async () => {
  localHide('saves', (s, { rows, me: who }) => s.owner_id !== who && rows('blocks').length === 0);
  await db.insert('saves', { thing_id: THINGS.moth }); expect(await db.list('saves')).toHaveLength(1);
  me = PEOPLE.ira; expect(await db.list('saves')).toEqual([]); expect(await db.one('saves', { thing_id: THINGS.moth })).toBeNull();
  await db.insert('blocks', { blocked_id: PEOPLE.lev }); expect(await db.list('saves')).toHaveLength(1);
});
