import { LIMITS } from '../shared/types.ts';
import { ApiError } from './errors.ts';

const bad = (message: string) => new ApiError(400, 'bad_audio', message);

/** Разбирает содержимое WAV и возвращает длительность. Расширению и MIME не верим. */
export function inspectWav(buffer: Buffer): { durationMs: number } {
  if (buffer.length < 12 || buffer.toString('latin1', 0, 4) !== 'RIFF' || buffer.toString('latin1', 8, 12) !== 'WAVE') {
    throw bad('Это не WAV. Выбери файл WAV до 60 секунд.');
  }

  let byteRate = 0;
  let blockAlign = 0;
  let offset = 12;
  while (offset + 8 <= buffer.length) {
    const id = buffer.toString('latin1', offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    const start = offset + 8;
    if (start + size > buffer.length) throw bad('Файл WAV повреждён или обрезан. Экспортируй его заново.');

    if (id === 'fmt ') {
      if (size < 16) throw bad('Файл WAV повреждён: не читается формат.');
      let format = buffer.readUInt16LE(start);
      if (format === 0xfffe && size >= 40) format = buffer.readUInt16LE(start + 24);
      const channels = buffer.readUInt16LE(start + 2);
      const sampleRate = buffer.readUInt32LE(start + 4);
      byteRate = buffer.readUInt32LE(start + 8);
      blockAlign = buffer.readUInt16LE(start + 12);
      const bits = buffer.readUInt16LE(start + 14);
      if (format === 3) throw bad('Это WAV 32-bit float. Экспортируй его в 16 или 24 бита.');
      if (format !== 1) throw bad('Подходит только несжатый WAV (PCM), 16 или 24 бита.');
      if (
        channels < 1 || channels > 2 ||
        ![8, 16, 24, 32].includes(bits) ||
        sampleRate < 8000 || sampleRate > 192_000 ||
        blockAlign !== (channels * bits) / 8 ||
        byteRate !== sampleRate * blockAlign
      ) throw bad('Параметры этого WAV не поддерживаются. Подойдёт моно или стерео, 16 или 24 бита.');
    }

    if (id === 'data') {
      if (!byteRate) throw bad('Файл WAV повреждён: не читается формат.');
      if (size < blockAlign) throw bad('В этом файле нет звука.');
      const durationMs = Math.round((size / byteRate) * 1000);
      if (durationMs > LIMITS.durationMs) {
        throw new ApiError(413, 'too_long', 'Запись длиннее 60 секунд. Выбери фрагмент покороче.');
      }
      return { durationMs };
    }
    offset = start + size + (size % 2);
  }
  throw bad('Файл WAV повреждён: в нём нет звуковых данных.');
}
