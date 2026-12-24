// Волна и длина звука. В браузере декодирует сам браузер (decode.web.ts), на телефоне читаем сами только WAV.
// MP3 и M4A телефон отсюда не декодирует, а выдумывать волну нельзя: полоса будет ровной.
export const BARS = 44;
export interface Measured { seconds: number | null; wave: number[] | null }

/** Громкость кусков в высоту столбиков, 0…100. */
export function bars(loud: ArrayLike<number>, n = BARS): number[] | null {
  if (loud.length < n) return null;
  const out = Array.from({ length: n }, (_, i) => { const a = Math.floor((i * loud.length) / n), b = Math.floor(((i + 1) * loud.length) / n); let s = 0; for (let k = a; k < b; k++) s += loud[k] * loud[k]; return Math.sqrt(s / (b - a)); });
  const top = Math.max(...out);
  return top > 0 ? out.map((v) => Math.round(100 * (v / top) ** 0.7)) : null;
}
export function measure(buffer: ArrayBuffer): Measured { try { return wav(buffer) ?? { seconds: null, wave: null }; } catch { return { seconds: null, wave: null }; } }

function wav(buffer: ArrayBuffer): Measured | null {
  const v = new DataView(buffer), tag = (o: number) => String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3));
  if (v.byteLength < 44 || tag(0) !== 'RIFF' || tag(8) !== 'WAVE') return null;
  let kind = 1, rate = 44100, align = 4, bits = 16;
  for (let o = 12; o + 8 <= v.byteLength;) {
    const size = v.getUint32(o + 4, true), at = o + 8;
    if (tag(o) === 'fmt ') { kind = v.getUint16(at, true); rate = v.getUint32(at + 4, true); align = v.getUint16(at + 12, true); bits = v.getUint16(at + 14, true); if (kind === 0xfffe) kind = v.getUint16(at + 24, true); }
    if (tag(o) === 'data') {
      const frames = Math.floor(Math.min(size, v.byteLength - at) / align), read = kind === 3 && bits === 32 ? (p: number) => v.getFloat32(p, true) : bits === 16 ? (p: number) => v.getInt16(p, true) / 32768 : bits === 24 ? (p: number) => (v.getInt16(p + 1, true) + v.getUint8(p) / 256) / 32768 : bits === 32 ? (p: number) => v.getInt32(p, true) / 2147483648 : null;
      // Шестидесяти точек на окно хватает для картинки, весь файл перебирать незачем.
      const windows = Math.min(frames, BARS * 20), step = frames / windows, inner = Math.max(1, Math.floor(step / 60));
      const loud = read ? Float32Array.from({ length: windows }, (_, i) => { let s = 0, n = 0; for (let f = Math.floor(i * step); f < Math.floor((i + 1) * step); f += inner, n++) s += read(at + f * align) ** 2; return Math.sqrt(s / Math.max(1, n)); }) : [];
      return { seconds: frames / rate, wave: bars(loud) };
    }
    o = at + size + (size & 1);
  }
  return null;
}
