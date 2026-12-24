import type { Sink } from './zip';

export async function saveFile(name: string, fill: (sink: Sink) => Promise<void>) {
  const parts: Uint8Array<ArrayBuffer>[] = []; await fill((b) => { parts.push(b); });
  const url = URL.createObjectURL(new Blob(parts, { type: 'application/zip' }));
  return async () => { const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); };
}
export async function readUrl(url: string): Promise<Uint8Array> { const r = await fetch(url); if (!r.ok) throw new Error(String(r.status)); return new Uint8Array(await r.arrayBuffer()); }
