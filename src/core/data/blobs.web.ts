// В браузере файлы подставного режима лежат в IndexedDB: в localStorage помещается только 5 МБ.
const open = () => new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open('c1-files', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const run = async <T>(mode: IDBTransactionMode, make: (s: IDBObjectStore) => IDBRequest) => { const base = await open(); return new Promise<T>((ok, no) => { const r = make(base.transaction('f', mode).objectStore('f')); r.onsuccess = () => ok(r.result as T); r.onerror = () => no(r.error); }); };
const urls = new Map<string, string>();
export const bytes = async (uri: string) => (await fetch(uri)).arrayBuffer();
export async function localPut(name: string, data: Uint8Array<ArrayBuffer>, type?: string | null) { const b = new Blob([data], { type: type ?? '' }); await run('readwrite', (s) => s.put(b, name)); return name; }
export async function localGet(name: string) { const had = urls.get(name); if (had) return had; const b = await run<Blob | undefined>('readonly', (s) => s.get(name)); if (!b) throw new Error('no_file'); const u = URL.createObjectURL(b); urls.set(name, u); return u; }
export async function localDrop(name: string) { const u = urls.get(name); if (u) URL.revokeObjectURL(u); urls.delete(name); await run('readwrite', (s) => s.delete(name)); }
