import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { Sink } from './zip';

/** Телефон: архив пишется в файл кусками, потом открывается обычное «Поделиться»: сохранить в файлы, отправить себе. */
export async function saveFile(name: string, fill: (sink: Sink) => Promise<void>) {
  const file = new File(Paths.cache, name); if (file.exists) file.delete(); file.create();
  const handle = file.open(); try { await fill((b) => handle.writeBytes(b)); } finally { handle.close(); }
  return async () => { await Sharing.shareAsync(file.uri, { mimeType: 'application/zip', UTI: 'public.zip-archive' }); };
}
export async function readUrl(url: string): Promise<Uint8Array> {
  if (/^https?:/.test(url)) { const r = await fetch(url); if (!r.ok) throw new Error(String(r.status)); return new Uint8Array(await r.arrayBuffer()); }
  return new Uint8Array(await new File(url).arrayBuffer());
}
