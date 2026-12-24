// То же для браузера: копии лежат в IndexedDB.
const open = () => new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open('c1-waiting', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const run = async <T>(mode: IDBTransactionMode, make: (s: IDBObjectStore) => IDBRequest) => { const base = await open(); try { return await new Promise<T>((ok, no) => { const r = make(base.transaction('f', mode).objectStore('f')); r.onsuccess = () => ok(r.result as T); r.onerror = () => no(r.error); }); } finally { base.close(); } };
const urls = new Map<string, string>();
export const vault = {
  async put(name: string, file: { uri: string }): Promise<number> { const blob = await (await fetch(file.uri)).blob(); await run('readwrite', (s) => s.put(blob, name)); return blob.size; },
  async url(name: string) { const had = urls.get(name); if (had) return had; const b = await run<Blob | undefined>('readonly', (s) => s.get(name)); if (!b) throw new Error('no_file'); const u = URL.createObjectURL(b); urls.set(name, u); return u; },
  async drop(name: string) { const u = urls.get(name); urls.delete(name); await run('readwrite', (s) => s.delete(name)); if (u) setTimeout(() => URL.revokeObjectURL(u), 60_000); },
};
