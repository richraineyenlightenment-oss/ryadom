import { expect, it } from 'vitest';
import { crc, dropPlace, mayHavePlace } from './clean';

/** Маленький Exif: одна ссылка на GPS, в нём широта тремя дробями. */
function tiff(little: boolean) {
  const b = new Uint8Array(80), v = new DataView(b.buffer), s = (o: number, n: number) => v.setUint16(o, n, little), l = (o: number, n: number) => v.setUint32(o, n, little);
  b.set(little ? [0x49, 0x49] : [0x4d, 0x4d]); s(2, 42); l(4, 8); s(8, 1); s(10, 0x8825); s(12, 4); l(14, 1); l(18, 26);
  s(26, 1); s(28, 2); s(30, 5); l(32, 3); l(36, 44); [50, 1, 27, 1, 5, 1].forEach((n, i) => l(44 + i * 4, n)); b.fill(7, 68); return b;
}
const text = (s: string) => new TextEncoder().encode(s), read = (b: Uint8Array) => new TextDecoder('latin1').decode(b);

it('стирает координаты в Exif, остальное не трогает', () => {
  for (const little of [true, false]) {
    const t = tiff(little), b = new Uint8Array([1, 2, 3, ...t, 9, 9]); expect(dropPlace(b)).toBe(true);
    expect([...b.slice(3 + 26, 3 + 68)].every((x) => x === 0)).toBe(true);
    expect([...b.slice(0, 3 + 26)]).toEqual([1, 2, 3, ...t.slice(0, 26)]); expect([...b.slice(3 + 68)]).toEqual([...t.slice(68), 9, 9]); expect(dropPlace(b)).toBe(false);
  }
});
it('стирает место в XMP и в видео', () => {
  const x = text('<a exif:GPSLatitude="50,27.123N" b="77"/><exif:GPSLongitude>30,31.5E</exif:GPSLongitude>'); dropPlace(x);
  expect(read(x)).toBe('<a exif:GPSLatitude="00,00.000N" b="77"/><exif:GPSLongitude>00,00.0E</exif:GPSLongitude>');
  const v = text('....©xyz+50.4501+030.5234+179.5/ 2026-12-24'); dropPlace(v); expect(read(v)).toContain('+00.0000+000.0000+000.0/ 2026-12-24');
});
it('у PNG остаются верные суммы', () => {
  const body = new Uint8Array([...text('eXIf'), ...tiff(true)]), b = new Uint8Array(8 + 4 + body.length + 4); b.set([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]);
  const v = new DataView(b.buffer); v.setUint32(8, 80); b.set(body, 12); v.setUint32(12 + body.length, crc(body)); expect(dropPlace(b)).toBe(true);
  expect(v.getUint32(12 + body.length)).toBe(crc(b.subarray(12, 12 + body.length)));
});
it('обычный файл не меняется, звук и архивы не читаем', () => {
  const b = Uint8Array.from({ length: 200_000 }, (_, i) => (i * 7919 + (i >> 3)) & 255), was = b.slice(); expect(dropPlace(b)).toBe(false); expect(b).toEqual(was);
  expect(mayHavePlace('audio/wav', 'a.wav')).toBe(false); expect(mayHavePlace(null, 'IMG.HEIC')).toBe(true);
});
