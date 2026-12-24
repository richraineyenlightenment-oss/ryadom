import { describe, expect, it, vi } from 'vitest';
vi.mock('react-native', () => ({ StyleSheet: { absoluteFill: {} } }));
vi.mock('react-native-reanimated', () => ({ default: { createAnimatedComponent: (x: unknown) => x, View: 'View' } }));
vi.mock('react-native-svg', () => ({ default: 'Svg', Path: 'Path', G: 'G', Defs: 'Defs', Pattern: 'Pattern', Rect: 'Rect' }));
import { slab } from '../clay';
import { MOTIONS, rollMotion } from './index';

describe('стили движения', () => {
  it('за круг приходит каждый, пластилин чаще других', () => {
    const round = MOTIONS.reduce((n, m) => n + m.often, 0), got = Array.from({ length: round }, () => rollMotion().id);
    for (const m of MOTIONS) expect(got.filter((x) => x === m.id)).toHaveLength(m.often);
    expect(MOTIONS.find((m) => m.id === 'clay')!.often).toBe(Math.max(...MOTIONS.map((m) => m.often)));
  });
  it('раздел у каждого стиля кончается ровно осколком, окно накрывает экран', () => {
    const full = slab(0, 0, 300, 100, 8); for (const m of MOTIONS) {
      const keys = m.piece.keys(300, 100, full, 1, 2); expect(keys[0].at).toBe(0); expect(keys.at(-1)).toMatchObject({ at: 1, ring: full }); keys.forEach((k) => expect(k.ring).toHaveLength(80));
      const [a, b] = m.pass.hole(100, 600, 390, 844, 1); expect(a).toHaveLength(80); expect(b).toHaveLength(80); expect(Math.min(...b.filter((_, i) => !(i % 2)))).toBeLessThan(-150);
    }
  });
});
