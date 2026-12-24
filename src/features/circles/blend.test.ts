import { expect, it } from 'vitest';
import { PLAIN, type World } from '@/core/design/worlds';
import { blend } from './blend';

const w = (a: string, font: World['font'], shape: number): World => ({ ...PLAIN, a, font, shape });
const worlds = { mykyta: w('#e8e2d6', 'commissioner', 0), lev: w('#f2c14e', 'handjet', 3), ira: w('#3f7d2a', 'pangolin', 20) };
const members = ['mykyta', 'lev', 'ira'];

it('пустой круг выглядит обычно', () => expect(blend({ members: [], worlds, marks: [], shelf: [] })).toEqual({ world: PLAIN, from: {} }));
it('каждый отдаёт свой кусок, пока хватает людей', () => {
  const { from, world } = blend({ members, worlds, marks: [], shelf: [] });
  expect(new Set([from.color, from.font, from.tex]).size).toBe(3);
  expect(world.a).toBe(worlds.mykyta.a); expect(world.font).toBe('handjet');
});
it('чей след носят, тот и красит', () => {
  const marks = [{ owner_id: 'mykyta', from_id: 'ira', part: 'color' }, { owner_id: 'lev', from_id: 'ira', part: 'color' }];
  expect(blend({ members, worlds, marks, shelf: [] }).world.a).toBe(worlds.ira.a);
});
it('следы людей вне круга не считаются', () => {
  const marks = [{ owner_id: 'чужой', from_id: 'ira', part: 'color' }];
  expect(blend({ members, worlds, marks, shelf: [] }).from.color).toBe('mykyta');
});
it('полка не перевешивает след', () => {
  const marks = [{ owner_id: 'lev', from_id: 'ira', part: 'color' }];
  expect(blend({ members, worlds, marks, shelf: Array(40).fill('mykyta') }).from.color).toBe('ira');
});
it('человек без мира не ломает круг', () => expect(blend({ members: ['нет', 'lev'], worlds, marks: [], shelf: [] }).from.color).toBe('lev'));
