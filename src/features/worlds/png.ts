// Маленькая картинка в точки. Нужна, чтобы прочитать краски вещи одинаково на телефоне и в браузере, без нативного кода.
// Понимает то, что пишет ImageManipulator: PNG по 8 или 16 бит, без чересстрочности.

export const fromBase64 = (text: string) => { const s = atob(text.replace(/^data:[^,]*,/, '')), out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i); return out; };

const LEN = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LEN_BITS = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const FAR = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

/** Таблица кодов: сколько кодов каждой длины и символы по порядку. */
function tree(sizes: number[]) {
  const count = new Array<number>(16).fill(0); for (const s of sizes) count[s]++; count[0] = 0;
  const at = [0]; for (let i = 1; i < 16; i++) at[i] = at[i - 1] + count[i - 1];
  const signs: number[] = []; sizes.forEach((s, i) => { if (s) signs[at[s]++] = i; });
  return { count, signs };
}
/** Распаковка deflate (RFC 1951). size — сколько байт ждём на выходе. */
export function inflate(src: Uint8Array, size: number): Uint8Array {
  const out = new Uint8Array(size); let n = 0, pos = 0, bit = 0, last = false;
  const bits = (k: number) => { let v = 0; for (let i = 0; i < k; i++) { if (pos >= src.length) throw new Error('short'); v |= ((src[pos] >> bit) & 1) << i; if (++bit === 8) { bit = 0; pos++; } } return v; };
  const sign = (t: ReturnType<typeof tree>) => { let code = 0, first = 0, at = 0; for (let len = 1; len < 16; len++) { code |= bits(1); const c = t.count[len]; if (code - first < c) return t.signs[at + code - first]; at += c; first = (first + c) << 1; code <<= 1; } throw new Error('code'); };
  while (!last) {
    last = !!bits(1); const kind = bits(2);
    if (kind === 0) { if (bit) { bit = 0; pos++; } const len = src[pos] | (src[pos + 1] << 8); pos += 4; out.set(src.subarray(pos, pos + len), n); n += len; pos += len; continue; }
    let lit, dist;
    if (kind === 1) { lit = tree(Array.from({ length: 288 }, (_, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8))); dist = tree(new Array<number>(30).fill(5)); }
    else if (kind === 2) {
      const a = bits(5) + 257, b = bits(5) + 1, c = bits(4) + 4, small = new Array<number>(19).fill(0); for (let i = 0; i < c; i++) small[ORDER[i]] = bits(3);
      const t = tree(small), sizes: number[] = [];
      while (sizes.length < a + b) { const s = sign(t); if (s < 16) sizes.push(s); else { const v = s === 16 ? sizes[sizes.length - 1] : 0, k = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); for (let i = 0; i < k; i++) sizes.push(v); } }
      lit = tree(sizes.slice(0, a)); dist = tree(sizes.slice(a, a + b));
    } else throw new Error('kind');
    for (;;) {
      const s = sign(lit); if (s === 256) break; if (s < 256) { out[n++] = s; continue; }
      const len = LEN[s - 257] + bits(LEN_BITS[s - 257]), d = sign(dist), back = FAR[d] + bits(d < 4 ? 0 : (d >> 1) - 1); if (back > n) throw new Error('far');
      for (let i = 0; i < len && n < size; i++, n++) out[n] = out[n - back];
    }
  }
  return out;
}

export interface Pixels { width: number; height: number; /** По четыре числа на точку: красный, зелёный, синий, непрозрачность. */ data: Uint8Array }
export function decodePng(file: Uint8Array): Pixels {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength), parts: Uint8Array[] = []; if (view.getUint32(0) !== 0x89504e47) throw new Error('not_png');
  let width = 0, height = 0, depth = 8, color = 6, table: Uint8Array | null = null, clear: Uint8Array | null = null;
  for (let at = 8; at < file.length;) {
    const len = view.getUint32(at), name = String.fromCharCode(...file.subarray(at + 4, at + 8)), body = file.subarray(at + 8, at + 8 + len); at += len + 12;
    if (name === 'IHDR') { width = view.getUint32(16); height = view.getUint32(20); depth = body[8]; color = body[9]; if (body[12] || depth < 8) throw new Error('png_kind'); }
    else if (name === 'PLTE') table = body; else if (name === 'tRNS') clear = body; else if (name === 'IDAT') parts.push(body); else if (name === 'IEND') break;
  }
  const packed = new Uint8Array(parts.reduce((s, p) => s + p.length, 0)); parts.reduce((s, p) => { packed.set(p, s); return s + p.length; }, 0);
  const wide = depth / 8, channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[color]; if (!channels) throw new Error('png_kind');
  const step = channels * wide, line = width * step, raw = inflate(packed.subarray(2), (line + 1) * height), data = new Uint8Array(width * height * 4); let above: Uint8Array = new Uint8Array(line);
  for (let y = 0; y < height; y++) {
    const f = raw[y * (line + 1)], row = raw.subarray(y * (line + 1) + 1, (y + 1) * (line + 1));
    for (let i = 0; i < line; i++) {
      const a = i >= step ? row[i - step] : 0, b = above[i], c = i >= step ? above[i - step] : 0;
      if (f === 1) row[i] += a; else if (f === 2) row[i] += b; else if (f === 3) row[i] += (a + b) >> 1; else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); row[i] += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
    }
    for (let x = 0; x < width; x++) {
      const i = x * step, o = (y * width + x) * 4, v = (k: number) => row[i + k * wide];
      if (color === 3) { const k = v(0); data.set([table![k * 3], table![k * 3 + 1], table![k * 3 + 2], clear?.[k] ?? 255], o); }
      else if (channels < 3) data.set([v(0), v(0), v(0), channels === 2 ? v(1) : 255], o); else data.set([v(0), v(1), v(2), channels === 4 ? v(3) : 255], o);
    }
    above = row;
  }
  return { width, height, data };
}
