// Убирает место съёмки из фото и видео, не пересжимая: сами кадры остаются байт в байт, обнуляются только координаты.
// Без React и Expo, чтобы проверять тестом.

const SIZE = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8];
const GPS = 0x8825;

/** Стоит ли искать координаты в этом файле. */
export const mayHavePlace = (type?: string | null, name?: string | null) => /^(image|video)\//.test(type ?? '') || /\.(jpe?g|heic|heif|png|webp|avif|tiff?|dng|cr2|cr3|nef|arw|raf|orf|rw2|mov|mp4|m4v)$/i.test(name ?? '');

/** Меняет байты на месте. Возвращает, нашлось ли что-то. */
export function dropPlace(b: Uint8Array): boolean {
  let found = false;
  for (let i = 0; i + 14 < b.length; i++) {
    const c = b[i];
    if (c === 0x49 && b[i + 1] === 0x49 && b[i + 2] === 0x2a && b[i + 3] === 0) found = exif(b, i, true) || found;
    else if (c === 0x4d && b[i + 1] === 0x4d && b[i + 2] === 0 && b[i + 3] === 0x2a) found = exif(b, i, false) || found;
    else if (c === 0x47 && b[i + 1] === 0x50 && b[i + 2] === 0x53) found = xmp(b, i) || found;
    else if (c === 0x2b || c === 0x2d) found = iso6709(b, i) || found;
  }
  if (found && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) pngSums(b);
  return found;
}

/** Блок Exif: таблица, в ней ссылка на таблицу GPS. */
function exif(b: Uint8Array, at: number, little: boolean): boolean {
  const v = new DataView(b.buffer, b.byteOffset + at, b.length - at), len = v.byteLength;
  const u16 = (o: number) => v.getUint16(o, little), u32 = (o: number) => v.getUint32(o, little);
  const table = (o: number) => { if (o < 8 || o + 2 > len) return 0; const n = u16(o); return n > 0 && n < 500 && o + 2 + n * 12 <= len ? n : 0; };
  const first = u32(4), n = table(first);
  for (let i = 0; i < n; i++) {
    const e = first + 2 + i * 12; if (u16(e) !== GPS) continue;
    const gps = u32(e + 8), m = table(gps); if (!m) return false;
    for (let k = 0; k < m; k++) {
      const g = gps + 2 + k * 12, bytes = (SIZE[u16(g + 2)] ?? 0) * u32(g + 4);
      if (bytes > 4) { const o = u32(g + 8); if (o + bytes <= len) b.fill(0, at + o, at + o + bytes); }
      b.fill(0, at + g, at + g + 12);
    }
    v.setUint16(gps, 0, little); return true;
  }
  return false;
}
/** То же место словами внутри XMP: GPSLatitude="50,27.1N" или <exif:GPSLatitude>…</…>. */
function xmp(b: Uint8Array, at: number): boolean {
  const word = String.fromCharCode(...b.subarray(at, at + 12));
  if (!/^GPS(Latitude|Longitud|Altitude|DestLati|DestLong|Position)/.test(word)) return false;
  let i = at + 11; const end = Math.min(b.length, at + 40);
  while (i < end && b[i] !== 0x22 && b[i] !== 0x27 && b[i] !== 0x3e) i++; // кавычка или >
  if (i >= end) return false;
  const stop = b[i] === 0x3e ? 0x3c : b[i]; let any = false;
  for (i++; i < b.length && i < at + 120 && b[i] !== stop; i++) if (b[i] >= 0x31 && b[i] <= 0x39) { b[i] = 0x30; any = true; }
  return any;
}
/** Место в видео: +50.4501+030.5234/ */
function iso6709(b: Uint8Array, at: number): boolean {
  if (b[at + 3] !== 0x2e) return false;
  const text = String.fromCharCode(...b.subarray(at, Math.min(b.length, at + 40))), m = /^[+-]\d\d\.\d{2,8}[+-]\d{3}\.\d{2,8}([+-]\d+(\.\d+)?)?/.exec(text);
  if (!m) return false;
  for (let i = at; i < at + m[0].length; i++) if (b[i] >= 0x31 && b[i] <= 0x39) b[i] = 0x30;
  return true;
}
/** У PNG каждый кусок подписан суммой: после правки её надо пересчитать, иначе файл сочтут битым. */
function pngSums(b: Uint8Array) {
  const v = new DataView(b.buffer, b.byteOffset, b.length);
  for (let at = 8; at + 12 <= b.length;) {
    const size = v.getUint32(at), end = at + 8 + size; if (end + 4 > b.length) return;
    const type = String.fromCharCode(...b.subarray(at + 4, at + 8));
    if (type === 'eXIf' || type === 'iTXt' || type === 'tEXt') v.setUint32(end, crc(b.subarray(at + 4, end)));
    at = end + 4;
  }
}
export function crc(b: Uint8Array) { let c = 0xffffffff; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; } return (c ^ 0xffffffff) >>> 0; }
