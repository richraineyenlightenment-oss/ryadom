// Маленький архиватор без сжатия: фото и звук уже сжаты, а файлы пишутся по одному, поэтому память телефона не кончается.
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1; return n >>> 0; });
export function crc32(b: Uint8Array) { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = TABLE[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
export type Sink = (b: Uint8Array<ArrayBuffer>) => Promise<void> | void;

export function createZip(sink: Sink, at = new Date()) {
  const text = new TextEncoder(), list: { name: Uint8Array; crc: number; size: number; at: number }[] = []; let pos = 0;
  const time = (at.getHours() << 11) | (at.getMinutes() << 5) | (at.getSeconds() >> 1), date = ((at.getFullYear() - 1980) << 9) | ((at.getMonth() + 1) << 5) | at.getDate();
  const put = async (b: Uint8Array) => { await sink(b as Uint8Array<ArrayBuffer>); pos += b.length; };
  const fields = (size: number, parts: [number, 2 | 4, number][]) => { const b = new Uint8Array(size), v = new DataView(b.buffer); for (const [o, n, x] of parts) if (n === 2) v.setUint16(o, x, true); else v.setUint32(o, x, true); return b; };
  return {
    async add(name: string, body: Uint8Array | string) {
      const data = typeof body === 'string' ? text.encode(body) : body, n = text.encode(name), f = { name: n, crc: crc32(data), size: data.length, at: pos };
      // 0x800: имена в UTF-8, иначе кириллица в них ломается.
      await put(fields(30, [[0, 4, 0x04034b50], [4, 2, 20], [6, 2, 0x800], [10, 2, time], [12, 2, date], [14, 4, f.crc], [18, 4, f.size], [22, 4, f.size], [26, 2, n.length]])); await put(n); await put(data); list.push(f);
    },
    async end() {
      const start = pos;
      for (const f of list) { await put(fields(46, [[0, 4, 0x02014b50], [4, 2, 20], [6, 2, 20], [8, 2, 0x800], [12, 2, time], [14, 2, date], [16, 4, f.crc], [20, 4, f.size], [24, 4, f.size], [28, 2, f.name.length], [42, 4, f.at]])); await put(f.name); }
      await put(fields(22, [[0, 4, 0x06054b50], [8, 2, list.length], [10, 2, list.length], [12, 4, pos - start], [16, 4, start]]));
    },
  };
}
/** Имя папки или файла, которое откроется и на Windows. */
export const safeName = (s: string, or = 'річ') => s.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^\.+|\.+$/g, '').slice(0, 60) || or;
