import { describe, expect, it } from 'vitest';
import { cutAt, turnOf, type Scene } from './cuts';
import { cutOf, halftone, petals, rand, torn, twig, wedge } from './shapes';

const many: Scene[] = Array.from({ length: 7 }, (_, i) => ({ key: `t${i}`, uri: `u${i}` })), one = many.slice(0, 1), seen = (list: Scene[], n: number) => new Set(Array.from({ length: n }, (_, i) => { const c = cutAt(list, i, 'x')!; return `${c.scene.key} ${c.zoom.toFixed(2)} ${c.x.toFixed(2)} ${c.y.toFixed(2)}`; }));
describe('сила у всех одна', () => {
  it('новичок с одной вещью получает столько же разных сцен, сколько автор с семью', () => { expect(seen(one, 12).size).toBe(12); expect(seen(many, 12).size).toBe(12); });
  it('одна вещь сразу открывается вглубь, много вещей сначала показываются целиком', () => { expect(cutAt(one, 0, 'x')!.zoom).toBeGreaterThan(1.5); expect(cutAt(many, 0, 'x')!.zoom).toBeLessThan(1.2); expect(cutAt(many, 7, 'x')!.zoom).toBeGreaterThan(1.5); });
  it('очередь в сетке идёт по людям, а не по вещам', () => { const by = ['a', 'a', 'a', 'a', 'a', 'b', 'c'], got = Array.from({ length: 30 }, (_, i) => by[turnOf(by, i)]); for (const p of ['a', 'b', 'c']) expect(got.filter((x) => x === p).length).toBe(10); expect(new Set(Array.from({ length: 15 }, (_, i) => turnOf(by, i))).size).toBe(7); });
  it('пустой автор ничего не роняет', () => { expect(cutAt([], 3, 'x')).toBeNull(); });
});
describe('контуры', () => {
  it('одно зерно, один рисунок, и без NaN', () => { const all = () => { const r = rand('зерно'); return [torn(90, 60, r), ...['glitch', 'trip', 'lamp', 'forest', 'clay', 'cut', 'wheel', 'print', 'stamp'].flatMap((fx) => [cutOf(fx, 80, 0, r), cutOf(fx, 80, 1, r)]), twig(200, 9, r).wood, wedge(100, 10), petals(80, 12, 0.6)]; }; expect(all()).toEqual(all()); expect(all().join()).not.toMatch(/NaN|undefined|Infinity/); });
  it('тёмное место печатается крупной точкой, прозрачное остаётся бумагой', () => { const data = new Uint8Array([0, 0, 0, 255, 255, 255, 255, 255, 0, 0, 0, 0]); expect(halftone({ width: 3, height: 1, data }, 10, false).split('z').length - 1).toBe(1); });
});
