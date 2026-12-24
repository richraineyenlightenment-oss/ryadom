import { expect, it } from 'vitest';
import { BARS, bars, measure } from './measure';

/** Шесть секунд: тихо, громко, тихо. */
function wav(bits: 16 | 24) {
  const rate = 8000, n = rate * 6, size = bits / 8, b = new ArrayBuffer(44 + n * size), v = new DataView(b), tag = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  tag(0, 'RIFF'); v.setUint32(4, 36 + n * size, true); tag(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * size, true); v.setUint16(32, size, true); v.setUint16(34, bits, true); tag(36, 'data'); v.setUint32(40, n * size, true);
  for (let i = 0; i < n; i++) { const x = Math.sin(i / 3) * (i > n / 3 && i < (2 * n) / 3 ? 0.8 : 0.1); if (bits === 16) v.setInt16(44 + i * 2, x * 32767, true); else { const y = Math.round(x * 8388607); v.setUint8(44 + i * 3, y & 255); v.setInt16(45 + i * 3, y >> 8, true); } }
  return b;
}
it.each([16, 24] as const)('WAV %i бит: длина и громкость по местам', (bits) => {
  const m = measure(wav(bits)); expect(m.seconds).toBe(6); expect(m.wave).toHaveLength(BARS);
  expect(m.wave![BARS / 2]).toBeGreaterThan(95); expect(m.wave![2]).toBeLessThan(35); expect(m.wave![BARS - 3]).toBeLessThan(35);
});
it('незнакомый и битый файл не роняют и волну не выдумывают', () => {
  expect(measure(new ArrayBuffer(0))).toEqual({ seconds: null, wave: null });
  expect(measure(new Uint8Array(5000).fill(255).buffer)).toEqual({ seconds: null, wave: null });
  expect(measure(wav(16).slice(0, 60)).wave).toBeNull();
  expect(bars(new Float32Array(BARS * 2))).toBeNull();
});
