import { beforeEach, expect, it } from 'vitest';
import { DbError } from '../db/types';
import { createOutbox } from './outbox';

let sent: any[], mode: 'ok' | 'offline' | 'lost' | 'forbidden', kept: string | null, n: number;
const make = () => createOutbox({
  me: () => 'я', uuid: () => `id${++n}`, box: { load: async () => kept, save: async (t) => { kept = t; } },
  db: { insert: (async (_: string, row: any) => {
    await new Promise((r) => setTimeout(r, 1));
    if (mode === 'offline' || mode === 'forbidden') throw new DbError(mode);
    if (sent.some((s) => s.id === row.id)) throw new DbError('duplicate');
    sent.push(row); if (mode === 'lost') throw new DbError('offline'); return row;
  }) as any },
});
beforeEach(() => { sent = []; mode = 'ok'; kept = null; n = 0; });
const say = (b: ReturnType<typeof make>, body: string) => b.send('messages', { talk_id: 't', body });

it('уходит по порядку, строка готова сразу', async () => {
  const b = make(), rows = await Promise.all(['раз', 'два', 'три'].map((x) => say(b, x)));
  expect(rows[0]).toMatchObject({ id: 'id1', author_id: 'я', kind: 'text' });
  await b.flush(); await b.flush(); expect(sent.map((s) => s.body)).toEqual(['раз', 'два', 'три']); expect(b.all()).toEqual([]);
});
it('без связи ждёт и переживает перезапуск', async () => {
  mode = 'offline'; const b = make(); await say(b, 'из метро'); await b.flush(); expect(b.all()).toHaveLength(1);
  mode = 'ok'; const again = make(); await again.flush(); expect(sent.map((s) => s.body)).toEqual(['из метро']); expect(again.all()).toEqual([]);
});
it('ответ потерялся: сообщение не двоится', async () => {
  mode = 'lost'; const b = make(); await say(b, 'дошло'); await b.flush(); mode = 'ok'; await b.flush();
  expect(sent).toHaveLength(1); expect(b.all()).toEqual([]);
});
it('отказ не держит остальных, повтор руками', async () => {
  mode = 'forbidden'; const b = make(); const row = await say(b, 'нельзя'); await b.flush(); expect(b.all()[0].error).toBe('forbidden');
  mode = 'ok'; await say(b, 'можно'); await b.flush(); await b.flush(); expect(sent.map((s) => s.body)).toEqual(['можно']);
  await b.retry(row.id); expect(sent).toHaveLength(2); expect(b.all()).toEqual([]);
});
it('шлёт только то, что ввёл человек: на helped у него нет права вставки', async () => {
  const b = make(); expect(await b.send('replies', { thing_id: 't', body: 'Вот тут', tone: 'weak' })).toMatchObject({ helped: false }); await b.flush();
  expect(sent).toEqual([{ id: 'id1', thing_id: 't', author_id: 'я', body: 'Вот тут', tone: 'weak' }]);
});
