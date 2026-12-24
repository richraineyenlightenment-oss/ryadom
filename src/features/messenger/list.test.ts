import { expect, it } from 'vitest';
import { join, lay, put } from './list';
import { placeOf, type Message } from './types';

const m = (n: number, over: Partial<Message> = {}) => ({ id: `m${String(n).padStart(3, '0')}`, talk_id: 't', author_id: 'a', body: String(n), created_at: `2026-12-24T10:${String(n).padStart(2, '0')}:00Z`, ...over }) as Message;
const ids = (l: Message[]) => l.map((x) => Number(x.body));

it('новое встаёт на место, повтор не двоит, правка заменяет', () => {
  const l = put([m(3), m(1)], m(2), m(3, { body: '33' })); expect(ids(l)).toEqual([33, 2, 1]);
});
it('старое из памяти остаётся, только если стыкуется со страницей', () => {
  expect(ids(join([m(4), m(3), m(2), m(1)], [m(5), m(4)], [], 2))).toEqual([5, 4, 3, 2, 1]);
  expect(ids(join([m(2), m(1)], [m(9), m(8)], [], 2))).toEqual([9, 8]);
  expect(ids(join([m(3), m(2), m(1)], [m(3)], [], 2))).toEqual([3]);
  expect(ids(join([m(1)], [m(1)], [m(2)], 2))).toEqual([2, 1]);
});
it('ждущее внизу, дошедшее не показано дважды, у каждого дня дата', () => {
  const rows = [m(2), m(1, { created_at: '2026-12-22T10:00:00Z' })], items = lay(rows, [{ row: m(2), tries: 0 }, { row: m(7), tries: 1 }, { row: m(8), tries: 0 }]);
  expect(items.map((i) => (i.type === 'day' ? 'day' : i.message.body))).toEqual(['8', '7', '2', 'day', '1', 'day']);
});
it('кривое место не роняет экран', () => {
  expect(placeOf({ anchor: { file: 'f', x: 0.2, y: 0.4 } })).toBeTruthy(); expect(placeOf({ anchor: { file: 'f', t: 12 } })).toBeTruthy();
  for (const bad of [null, {}, { file: 'f' }, { file: 'f', x: 2, y: 0 }, { x: 0.1, y: 0.1 }, { file: 'f', t: 'x' }]) expect(placeOf({ anchor: bad as never })).toBeNull();
});
