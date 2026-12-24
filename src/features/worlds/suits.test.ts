import { deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { REACH, contrast, inkOn, toWorld } from '@/core/design/worlds';
import { decodePng, inflate } from './png';
import { far, read, readWave, readWords, rng, suits, vivid } from './suits';

const chunk = (name: string, body: Uint8Array) => { const b = Buffer.alloc(12 + body.length); b.writeUInt32BE(body.length); b.write(name, 4, 'latin1'); Buffer.from(body).copy(b, 8); return b; };
/** Простой PNG для проверки. filter: чем сжимали строки. */
function png(w: number, h: number, channels: 3 | 4, dot: (x: number, y: number) => number[], filter = 0, level = 9) {
  const line = w * channels, src = Buffer.alloc(line * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) dot(x, y).slice(0, channels).forEach((v, k) => { src[y * line + x * channels + k] = v; });
  const raw = Buffer.alloc((line + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (line + 1)] = filter; for (let i = 0; i < line; i++) {
    const at = y * line + i, a = i >= channels ? src[at - channels] : 0, b = y ? src[at - line] : 0, c = y && i >= channels ? src[at - line - channels] : 0, p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
    raw[y * (line + 1) + 1 + i] = src[at] - [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][filter];
  } }
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = channels === 4 ? 6 : 2;
  return new Uint8Array(Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level })), chunk('IEND', new Uint8Array())]));
}

describe('картинка в точки', () => {
  it('распаковывает то же, что упаковал zlib, на любом сжатии', () => {
    const r = rng(3), src = new Uint8Array(9000).map((_, i) => (i % 700 < 400 ? i % 17 : r() * 256));
    for (const level of [0, 1, 6, 9]) expect(inflate(new Uint8Array(deflateSync(src, { level })).subarray(2), src.length)).toEqual(src);
    const short = new Uint8Array([1, 2, 3, 2, 1]); expect(inflate(new Uint8Array(deflateSync(short)).subarray(2), 5)).toEqual(short);
  });
  it('читает все пять способов записи строк', () => {
    const dot = (x: number, y: number) => [x * 9, y * 7, (x * y) % 256, x ? 255 : 0];
    for (const filter of [0, 1, 2, 3, 4]) { const p = decodePng(png(23, 19, 4, dot, filter)); expect([p.width, p.height]).toEqual([23, 19]); expect([...p.data.slice((5 * 23 + 7) * 4, (5 * 23 + 7) * 4 + 4)]).toEqual([63, 35, 35, 255]); expect(p.data[3]).toBe(0); }
    expect([...decodePng(png(4, 4, 3, () => [200, 100, 50], 1)).data.slice(0, 4)]).toEqual([200, 100, 50, 255]);
  });
  it('не картинка даёт понятную ошибку, а не зависание', () => { expect(() => decodePng(new Uint8Array(40))).toThrow('not_png'); });
});

describe('мир из вещи', () => {
  const half = decodePng(png(40, 40, 3, (x) => (x < 26 ? [30, 60, 190] : [240, 170, 20]))), look = read(half);
  it('главный цвет вещи стоит первым', () => { expect(far(look.colors[0], '#1e3cbe')).toBeLessThan(6); expect(look.colors.some((c) => far(c, '#f0aa14') < 6)).toBe(true); expect(look.flat).toBe(false); });
  it('сплошной лист замечает', () => { expect(read(decodePng(png(20, 20, 3, () => [250, 250, 250]))).flat).toBe(true); });
  it('даёт три разных мира из красок вещи, и их принимает база', () => {
    for (const from of [look, readWords('Дверь подходит сама'), readWave([20, 80, 30, 90, 10], 12), read(decodePng(png(20, 20, 3, (x) => (x % 2 ? [20, 20, 20] : [240, 240, 240]))))]) for (let seed = 1; seed < 12; seed++) {
      const list = suits(from, seed, 'Сумка из пальто'); expect(new Set(list.map((w) => w.fx)).size).toBe(3);
      for (const w of list) { expect(toWorld(w)).toEqual({ ...w, reach: REACH }); expect(contrast(w.a, inkOn(w.a))).toBeGreaterThan(4.5); expect(far(w.a, w.b)).toBeGreaterThan(40); }
    }
  });
  it('одна и та же вещь всегда даёт одни краски, разные слова разные', () => { expect(suits(look, 3)).toEqual(suits(look, 3)); expect(readWords('дождь').colors).not.toEqual(readWords('снег').colors); });
  it('тусклое становится звонким, серое остаётся серым', () => { expect(far(vivid('#6b5a52'), '#6b5a52')).toBeGreaterThan(40); expect(vivid('#888888')).toBe('#888888'); });
});
