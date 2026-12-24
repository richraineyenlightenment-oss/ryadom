import { expect, it } from 'vitest';
import { clean } from './clean';

const text = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0)), join = (...p: (Uint8Array | number[])[]) => Uint8Array.from(p.flatMap((x) => [...x]));
const has = (b: Uint8Array, s: string) => Buffer.from(b).includes(Buffer.from(s, 'latin1'));
/** Exif с поворотом 6 и широтой 50/1 27/1 5/1. */
function tiff(le: boolean) {
  const b = new Uint8Array(80), v = new DataView(b.buffer); b.set(text(le ? 'II' : 'MM')); v.setUint16(2, 42, le); v.setUint32(4, 8, le);
  v.setUint16(8, 2, le); [[0x0112, 3, 1], [0x8825, 4, 1]].forEach(([t, k, n], i) => { v.setUint16(10 + i * 12, t, le); v.setUint16(12 + i * 12, k, le); v.setUint32(14 + i * 12, n, le); });
  v.setUint16(18, 6, le); v.setUint32(30, 38, le);
  v.setUint16(38, 1, le); v.setUint16(40, 2, le); v.setUint16(42, 5, le); v.setUint32(44, 3, le); v.setUint32(48, 56, le);
  [50, 1, 27, 1, 5, 1].forEach((x, i) => v.setUint32(56 + i * 4, x, le)); return b;
}
it.each([true, false])('JPEG: место стёрто, поворот и картинка на месте (le=%s)', (le) => {
  const head = join([0xff, 0xd8, 0xff, 0xe1, 0, 88], text('Exif\0\0')), tail = [0xff, 0xda, 1, 2, 3, 0xff, 0xd9], out = clean(join(head, tiff(le), tail)), at = head.length, v = new DataView(out.buffer);
  expect(v.getUint16(at + 18, le)).toBe(6); expect(v.getUint16(at + 38, le)).toBe(0); expect([...out.slice(at + 38, at + 80)].every((x) => x === 0)).toBe(true); expect([...out.slice(-7)]).toEqual(tail);
});
it('место текстом рядом с картинкой', () => {
  const out = clean(join([0xff, 0xd8], text('<x exif:GPSLatitude="50,27.12N" exif:GPSLongitude="30,31.4E" tiff:Orientation="6"><exif:GPSAltitude>179/1</exif:GPSAltitude>')));
  expect(has(out, '50,27')).toBe(false); expect(has(out, '30,31')).toBe(false); expect(has(out, '179')).toBe(false); expect(has(out, 'Orientation="6"')).toBe(true);
});
it('HEIC и видео с телефона', () => {
  const heic = clean(join([0, 0, 0, 24], text('ftypheic'), [0, 0, 0, 6], text('Exif\0\0'), tiff(false))); expect([...heic.slice(-24)].every((x) => x === 0)).toBe(true);
  const mov = clean(join([0, 0, 0, 20], text('ftypqt  '), text('com.apple.quicktime.location.ISO6709'), [0, 0, 1], text('+50.4501+030.5234+179.000/'), [7])); expect(has(mov, '50.4501')).toBe(false); expect(has(mov, '+00.0000+000.0000')).toBe(true); expect(mov.at(-1)).toBe(7);
  const mp4 = clean(join([0, 0, 0, 20], text('ftypisom'), [0xa9], text('xyz'), [0, 18, 0x15, 0xc7], text('+50.4501+030.5234/'))); expect(has(mp4, '+50.4501')).toBe(false);
});
it('PNG теряет подписи, но не картинку; чужой формат не тронут', () => {
  const chunk = (name: string, body: string) => join([0, 0, 0, body.length], text(name), text(body), [1, 2, 3, 4]), sig = [0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10];
  expect(clean(join(sig, chunk('IHDR', 'abc'), chunk('eXIf', 'place'), chunk('IDAT', 'pixels'), chunk('IEND', '')))).toEqual(join(sig, chunk('IHDR', 'abc'), chunk('IDAT', 'pixels'), chunk('IEND', '')));
  const wav = join(text('RIFF'), [1, 2, 3, 4], text('WAVEfmt +50.4501+030.5234')); expect(clean(wav.slice())).toEqual(wav); expect(clean(new Uint8Array(0))).toHaveLength(0);
});
it('сырой снимок: таблица с первого байта', () => { const raw = clean(join(tiff(true), [1, 2, 3])); expect([...raw.slice(38, 80)].every((x) => x === 0)).toBe(true); expect([...raw.slice(-3)]).toEqual([1, 2, 3]); });
