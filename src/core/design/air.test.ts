import { expect, it } from 'vitest';
import { DAWN, airOf, airy, fromHsl, hsl, spread } from './air';
import { contrast } from './worlds';

it('цвет туда и обратно', () => { for (const c of ['#ff4fb0', '#28c7ff', '#3f7d2a', '#0a0a0a']) expect(fromHsl(...hsl(c))).toBe(c); });
it('чёрный текст читается на любом воздухе, светлый на тёмном', () => { for (let h = 0; h < 360; h += 10) for (const s of [0.1, 0.5, 1]) { const c = fromHsl(h, s, 0.4); expect(contrast(airy(c, 'white'), '#14171a'), c).toBeGreaterThan(4.5); expect(contrast(airy(c, 'black'), '#f2f6ff'), c).toBeGreaterThan(4.5); } });
it('от каждого человека одно пятно, пустой день не серый', () => { const w = { a: '#ff4fb0', b: '#28c7ff', edge: '#ff4fb0' }; expect(airOf([w, w])).toEqual(['#28c7ff', '#ff4fb0']); expect(airOf([w], true)).toHaveLength(2); expect(airOf([{ a: '#111111', b: '#eeeeee', edge: '#000000' }])).toBe(DAWN); expect(airOf([])).toBe(DAWN); });
it('соседние пятна непохожи, никто не потерялся', () => { const five = ['#ff0000', '#ff4400', '#00aaff', '#0066ff', '#00ff88']; expect([...spread(five)].sort()).toEqual([...five].sort()); expect(spread(['#ff0000', '#ff4400', '#00aaff', '#0066ff'])).toEqual(['#00aaff', '#ff0000', '#0066ff', '#ff4400']); });
