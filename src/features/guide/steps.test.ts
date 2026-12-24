import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';
import { STEPS, firstOf, tipAt, type Ctx } from './steps';

const open = (c: Partial<Ctx>) => STEPS.filter((s) => !s.when || s.when({ me: 'x', member: true, mod: true, demo: true, ...c }));
it('у каждого шага есть экран в приложении', () => { for (const { id, go } of STEPS) { const p = go.slice(1), dir = p.split('/')[0]; expect([`(tabs)/${p || 'index'}`, p, `${p}/index`, `${dir}/[id]`, `${dir}/[handle]`].some((x) => existsSync(`src/app/${x}.tsx`)), id).toBe(true); } });
it('первый путь короткий и одинаковый у всех, у новичка без плюса', () => { expect(firstOf(open({})).map((s) => s.id)).toEqual(['hub', 'today', 'music', 'kin', 'me', 'make']); expect(firstOf(open({ member: false, mod: false, demo: false })).map((s) => s.id)).toEqual(['hub', 'today', 'music', 'kin', 'me']); });
it('подсказка места показывается один раз', () => { const steps = open({}), a = tipAt(steps, '/settings', [])!; expect(a.id).toBe('loud'); expect(tipAt(steps, '/settings', [a.id])).toBe(null); expect(tipAt(steps, '/нигде', [])).toBe(null); });
it('без примеров и без прав лишнего не показывает', () => { const ids = open({ demo: false, mod: false }).map((s) => s.id); expect(ids).not.toContain('glitch'); expect(ids).not.toContain('review'); expect(ids).toContain('today'); expect(open({ member: false }).map((s) => s.id)[0]).toBe('bring'); });
it('слова короткие: больше трёх строк в полосу не влезет', () => { for (const s of STEPS) for (const l of ['uk', 'ru'] as const) { expect(s[l][0].length, s.id).toBeLessThan(28); expect(s[l][1].length, `${s.id} ${l}`).toBeLessThan(112); } });
