import { expect, it } from 'vitest';
import { FACES, TOP, WORDS, lay, wear, wide } from './letters';

it('название целиком помещается на любом экране, какие бы буквы ни выпали', () => {
  for (const room of [260, 288, 343, 361, 480]) for (let n = 0; n < 200; n++) for (const [word, top] of [[TOP, true], ...WORDS.map((w) => [[...w], false] as [string[], boolean])] as [string[], boolean][]) {
    const looks = word.map((c) => wear(c, top)), { at, size } = lay(word, looks, room, 90);
    at.forEach((x, i) => { const half = (wide(word[i], looks[i].face) * size) / 2; expect(x - half).toBeGreaterThanOrEqual(-0.01); expect(x + half).toBeLessThanOrEqual(room + 0.01); });
    expect(size).toBeGreaterThan(26);
  }
});
it('самые широкие буквы тоже помещаются', () => { FACES.forEach((_, face) => { for (const w of WORDS) { const all = [...w], { at, size } = lay(all, all.map(() => ({ face, fill: 'ink' })), 288, 90); expect(at.at(-1)! + (wide(all.at(-1)!, face) * size) / 2).toBeLessThanOrEqual(288.01); } }); });
it('каждое слово начинается с C, и убегающим буквам хватает мест', () => { for (const w of WORDS) { expect(w[0]).toBe('C'); expect(w.length).toBeLessThanOrEqual(10); } });
it('ширина известна для каждой буквы названия', () => { for (const [i] of FACES.entries()) for (const c of [...TOP, ...WORDS.join('')]) expect(wide(c, i)).toBeGreaterThan(0.1); });
