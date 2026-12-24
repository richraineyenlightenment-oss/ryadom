import { expect, it } from 'vitest';
import { PLAIN, type World } from '@/core/design/worlds';
import { blend, turnOfDay } from './blend';

const w = (a: string, font: World['font'], shape: number): World => ({ ...PLAIN, a, font, shape });
const worlds = { mykyta: w('#e8e2d6', 'commissioner', 0), lev: w('#f2c14e', 'handjet', 3), ira: w('#3f7d2a', 'pangolin', 20) };
const members = ['mykyta', 'lev', 'ira'];

it('пустой круг выглядит обычно', () => expect(blend([], worlds, 5)).toEqual({ world: PLAIN, from: {} }));
it('в один день каждый отдаёт свой кусок, пока хватает людей', () => {
  const { from, world } = blend(members, worlds, 0);
  expect(new Set([from.color, from.font, from.tex]).size).toBe(3);
  expect(world.a).toBe(worlds.mykyta.a); expect(world.font).toBe('handjet');
});
it('за полный оборот каждый отдаёт каждый кусок ровно один раз', () => {
  const days = [0, 1, 2].map((d) => blend(members, worlds, 20_000 + d).from);
  for (const piece of ['color', 'font', 'tex', 'motif', 'shape', 'move'] as const) expect(new Set(days.map((x) => x[piece])).size).toBe(3);
});
it('вид держится весь день и меняется утром', () => {
  const at = (s: string) => turnOfDay(Date.parse(s));
  expect(at('2026-12-24T05:00:00Z')).toBe(at('2026-12-25T03:59:00Z')); expect(at('2026-12-25T04:00:00Z')).toBe(at('2026-12-24T05:00:00Z') + 1);
});
it('один человек отдаёт всё, человек без мира не ломает круг', () => { const { from } = blend(['нет', 'lev'], worlds, 7); expect(new Set(Object.values(from))).toEqual(new Set(['lev'])); });
