// Убирает место съёмки из файла перед загрузкой, само изображение не трогает.
// JPEG, HEIC, WebP: стираем координаты внутри Exif на месте, поворот кадра остаётся. PNG: выбрасываем текстовые блоки.
// Видео с телефона: стираем строку с координатами. Работает по содержимому, имени файла не верит.
const ascii = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0));
function find(b: Uint8Array, what: Uint8Array, from = 0, to = b.length): number {
  for (let i = b.indexOf(what[0], from); i >= 0 && i + what.length <= to; i = b.indexOf(what[0], i + 1)) { let n = 1; while (n < what.length && b[i + n] === what[n]) n++; if (n === what.length) return i; }
  return -1;
}
const EXIF = ascii('Exif\0\0'), GPS = ascii('GPS'), XYZ = Uint8Array.from([0xa9, 0x78, 0x79, 0x7a]), ISO = ascii('ISO6709'), PNG = [0x89, 0x50, 0x4e, 0x47];
const SIZE = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8];

/** tiff: где начинается заголовок II*\0 или MM\0*. Стирает блок GPS и ссылку на него. */
function blankGps(b: Uint8Array, tiff: number) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), le = b[tiff] === 0x49;
  if (tiff + 8 > b.length || (b[tiff] !== 0x49 && b[tiff] !== 0x4d) || v.getUint16(tiff + 2, le) !== 42) return;
  const wipe = (at: number, n: number) => { if (at > tiff && n > 0) b.fill(0, at, Math.min(b.length, at + n)); };
  const ifd = tiff + v.getUint32(tiff + 4, le); if (ifd + 2 > b.length) return;
  for (let i = 0, n = v.getUint16(ifd, le); i < n; i++) {
    const e = ifd + 2 + i * 12; if (e + 12 > b.length) return;
    if (v.getUint16(e, le) !== 0x8825) continue;
    const gps = tiff + v.getUint32(e + 8, le); if (gps + 2 > b.length) return;
    const count = v.getUint16(gps, le);
    for (let k = 0; k < count; k++) {
      const g = gps + 2 + k * 12; if (g + 12 > b.length) break;
      const bytes = (SIZE[v.getUint16(g + 2, le)] ?? 0) * v.getUint32(g + 4, le); if (bytes > 4) wipe(tiff + v.getUint32(g + 8, le), bytes);
    }
    // Пустой блок вместо битой ссылки: число записей становится нулём.
    wipe(gps, 2 + count * 12);
  }
}
/** Те же координаты бывают текстом: exif:GPSLatitude="50,27.1N" или <exif:GPSLatitude>50,27.1N</…>. Стираем цифры. */
function blankText(b: Uint8Array) {
  for (let i = find(b, GPS); i >= 0; i = find(b, GPS, i + 3)) {
    let p = i + 3; while (p < i + 40 && ((b[p] >= 65 && b[p] <= 90) || (b[p] >= 97 && b[p] <= 122))) p++;
    if (b[p] !== 0x3d && b[p] !== 0x3e) continue; // = или >
    const end = b[p] === 0x3d ? b[p + 1] : 0x3c; for (let q = p + (b[p] === 0x3d ? 2 : 1); q < p + 80 && b[q] !== end && q < b.length; q++) if (b[q] >= 48 && b[q] <= 57) b[q] = 48;
  }
}
/** Координаты в видео: +50.4501+030.5234/ */
function blankVideo(b: Uint8Array) {
  const zero = (from: number, to: number) => {
    for (let i = from; i < Math.min(b.length, to); i++) {
      if (b[i] !== 0x2b && b[i] !== 0x2d) continue;
      let p = i, dots = 0, digits = 0; while (p < i + 60 && ((b[p] >= 48 && b[p] <= 57) || b[p] === 0x2b || b[p] === 0x2d || b[p] === 0x2e)) { if (b[p] === 0x2e) dots++; else if (b[p] >= 48) digits++; p++; }
      if (dots >= 2 && digits >= 6) { for (let k = i; k < p; k++) if (b[k] >= 48 && b[k] <= 57) b[k] = 48; } i = Math.max(i, p - 1);
    }
  };
  for (let i = find(b, XYZ); i >= 0; i = find(b, XYZ, i + 4)) zero(i, i + 80);
  for (let i = find(b, ISO); i >= 0; i = find(b, ISO, i + 7)) zero(i, i + 4096);
}
function cleanPng(b: Uint8Array): Uint8Array {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), parts: Uint8Array[] = [b.subarray(0, 8)];
  for (let p = 8; p + 12 <= b.length;) {
    const end = p + 12 + v.getUint32(p), name = String.fromCharCode(...b.subarray(p + 4, p + 8)); if (end > b.length) return b;
    if (!['eXIf', 'tEXt', 'zTXt', 'iTXt'].includes(name)) parts.push(b.subarray(p, end)); p = end;
  }
  const out = new Uint8Array(parts.reduce((n, x) => n + x.length, 0)); let at = 0; for (const x of parts) { out.set(x, at); at += x.length; } return out;
}

/** Меняет переданные байты на месте и возвращает их же, PNG возвращает новыми. */
export function clean(b: Uint8Array): Uint8Array {
  if (PNG.every((x, i) => b[i] === x)) return cleanPng(b);
  const jpeg = b[0] === 0xff && b[1] === 0xd8, tag = (at: number, s: string) => find(b, ascii(s), at, at + s.length) === at, webp = tag(0, 'RIFF') && tag(8, 'WEBP'), box = tag(4, 'ftyp');
  if (jpeg || webp || box) { for (let i = find(b, EXIF); i >= 0; i = find(b, EXIF, i + 6)) blankGps(b, i + 6); blankText(b); }
  if (webp) { const i = find(b, ascii('EXIF')); if (i >= 0) blankGps(b, i + 8); }
  if (box) blankVideo(b);
  // TIFF и сырые снимки (DNG, NEF, CR2) начинаются прямо с таблицы.
  if (tag(0, 'II*\0') || tag(0, 'MM\0*')) { blankGps(b, 0); blankText(b); }
  return b;
}
