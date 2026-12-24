import { File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';
import { pipe } from './pipe';
import type { Attached } from './types';

/** Отдать оригинал: телефон сам предложит, куда сохранить или чем открыть. */
export async function saveOriginal(f: Attached) {
  const url = await pipe.url(f.path), to = new File(Paths.cache, f.name.replace(/[^\p{L}\p{N}._ -]/gu, '_')); if (to.exists) to.delete();
  if (/^https?:/.test(url)) await File.downloadFileAsync(url, to); else await new File(url).copy(to);
  await shareAsync(to.uri, { mimeType: f.type });
}
