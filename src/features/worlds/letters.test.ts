import { expect, it } from 'vitest';
import { FACES, LOW, TOP, lay, wear, wide } from './letters';

it('название целиком помещается на любом экране, какие бы буквы ни выпали', () => {
  for (const room of [260, 288, 343, 361, 480]) for (let n = 0; n < 400; n++) for (const [word, top] of [[TOP, true], [LOW, false]] as const) {
    const looks = word.map((c) => wear(c, top)), { at, size } = lay(word, looks, room, 90);
    at.forEach((x, i) => { const half = (wide(word[i], looks[i].face) * size) / 2; expect(x - half).toBeGreaterThanOrEqual(-0.01); expect(x + half).toBeLessThanOrEqual(room + 0.01); });
    expect(size).toBeGreaterThan(26);
  }
});
it('самые широкие буквы тоже помещаются', () => { FACES.forEach((_, face) => { const { at, size } = lay(LOW, LOW.map(() => ({ face, fill: 'ink' })), 288, 90); expect(at[LOW.length - 1] + (wide('e', face) * size) / 2).toBeLessThanOrEqual(288.01); }); });
it('ширина известна для каждой буквы названия', () => { for (const [i] of FACES.entries()) for (const c of [...TOP, ...LOW]) expect(wide(c, i)).toBeGreaterThan(0.1); });
