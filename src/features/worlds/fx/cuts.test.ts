import { describe, expect, it } from 'vitest';
import { cutAt, turnOf, type Scene } from './cuts';
import { bough, cutOf, dots, halftone, ivy, perf, petals, rand, shred, torn, twig, wedge } from './shapes';
import { seatsOf } from './seats';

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
it('сук и плющ всегда рисуются целиком, вещь висит на самом суку', () => { for (let i = 0; i < 60; i++) { const b = bough(150, 12, rand(i)), v = ivy([[11, 200], [11, 187], [11, 174], [11, 161]], rand(i)); expect(b.wood + b.sprigs + v.stem + JSON.stringify([b.leaves, v.leaves])).not.toMatch(/NaN|null|undefined/); const [x, y] = b.at(0.3); expect(x).toBeCloseTo(45); expect(Math.abs(y)).toBeLessThan(30); } });
it('марка, рваная бумага и точки замкнуты и без NaN', () => { for (const w of [52, 77, 100]) { const all = [perf(w, w * 1.18), shred(w, 13, rand(w)), dots(w, w)]; for (const d of all) { expect(d.length).toBeGreaterThan(20); expect(d).not.toMatch(/NaN|undefined/); } } });
it('мест для вещей у всех поровну, и ни одно не выходит за экран и не лезет в текст', () => {
  for (const [W, text] of [[320, 250], [390, 330], [390, 420], [500, 520]]) for (const tall of [1, 1.3]) for (const q of seatsOf({ W, top: 0, text, k: 0.85 }, tall)) { expect(q.x).toBeGreaterThanOrEqual(0); expect(q.x + q.s).toBeLessThanOrEqual(W); expect(q.y).toBeGreaterThanOrEqual(64); expect(q.y + q.s * tall).toBeLessThanOrEqual(text); }
  expect(seatsOf({ W: 390, top: 0, text: 330, k: 0.3 }).length).toBe(1);
});
