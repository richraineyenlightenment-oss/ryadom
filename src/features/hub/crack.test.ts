import { describe, expect, it } from 'vitest';
import { along, knead, line, slab } from '@/core/ui/alive/clay';
import { EDGES, crack, outline, shard } from './crack';

describe('разлом', () => {
  it('каждый раз другой край и другой цвет, внутри экрана', () => {
    let was = crack(390, 50, 800, { x: 100, y: 600 }); const met = new Set<string>();
    for (let i = 0; i < 60; i++) { const k = crack(390, 50, 800, { x: 100, y: 600 }); expect(k.edge).not.toBe(was.edge); expect(k.inside).not.toBe(was.inside); met.add(k.edge); expect(Math.min(...k.left)).toBeGreaterThan(-20); expect(Math.max(...k.right)).toBeLessThan(410); k.y.forEach((_, j) => expect(k.left[j]).toBeLessThanOrEqual(k.right[j] + 1)); was = k; }
    expect(met.size).toBe(EDGES.length);
  });
  it('контур цел на любом шаге', () => {
    for (let i = 0; i < 8; i++) { const k = crack(360, 20, 630, { x: 300, y: 560 }); for (const [run, open] of [[0, 0], [0.4, 0], [1, 0], [1, 0.5], [1, 1.06]]) expect(outline(k, run, open)).toMatch(/^M[LQ\d. -]+Z$/); }
    expect(along(shard(300, 100), 40).every(Number.isFinite)).toBe(true);
  });
  it('комок начинается кнопкой и кончается целым экраном', () => {
    const a = slab(20, 600, 170, 68, 12), b = slab(-70, -70, 530, 984, 20); expect(a.length).toBe(b.length);
    expect(knead(a, b, 0, 2, 0.5, 40)).toEqual(a); knead(a, b, 1, 2, 0.5, 40).forEach((v, i) => expect(v).toBeCloseTo(b[i])); expect(line(knead(a, b, 0.5, 2, 0.5, 40))).not.toContain('NaN');
  });
});
