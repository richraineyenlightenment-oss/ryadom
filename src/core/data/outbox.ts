// Очередь отправки: без связи новое видно сразу, уходит само, когда связь вернётся, и не двоится.
import { DbError, type Db, type NewRow, type Row, type Table } from '../db/types';
import { SCHEMA } from '../db/schema.gen';

export interface Waiting<T extends Table = Table> { table: T; row: Row<T>; tries: number; /** Сервер отказал. Повтор только руками. */ error?: string }
interface Box { load(): Promise<string | null>; save(text: string): Promise<void> }

/** Значение по умолчанию поставит сама база. На такие столбцы, как helped, у человека и нет права вставки: сервер отказал бы. */
const isDefault = (table: Table, col: string, v: unknown) => { const d = (SCHEMA[table].defaults as Record<string, unknown>)[col]; return !!d && typeof d === 'object' && JSON.stringify((d as { value: unknown }).value) === JSON.stringify(v); };

export function createOutbox(o: { db: Pick<Db, 'insert'>; box: Box; uuid: () => string; me: () => string | null; now?: () => string }) {
  let list: Waiting[] = [], ready: Promise<void> | null = null, running: Promise<void> | null = null;
  const listeners = new Set<() => void>();
  const open = () => (ready ??= o.box.load().then((t) => { if (t) list = [...(JSON.parse(t) as Waiting[]), ...list]; }).catch(() => {}));
  const changed = () => { list = [...list]; listeners.forEach((on) => on()); return o.box.save(JSON.stringify(list)).catch(() => {}); };
  const same = (w: Waiting, id: string) => (w.row as { id?: string }).id === id;

  async function pass() {
    await open();
    for (const w of [...list]) {
      const mine = (w.row as { author_id?: string }).author_id;
      if (w.error || !list.includes(w) || (mine && mine !== o.me())) continue;
      try {
        // Сервер сам ставит время и состояние, отправляем только то, что ввёл человек.
        const { created_at: _, ...row } = w.row as Record<string, unknown>;
        await o.db.insert(w.table, Object.fromEntries(Object.entries(row).filter(([k, v]) => v !== null && !isDefault(w.table, k, v))) as NewRow<Table>);
      } catch (e) {
        const code = (e as DbError).code ?? 'other';
        if (code === 'offline') { w.tries++; await changed(); return; }
        if (code !== 'duplicate') { w.error = code; await changed(); continue; } // duplicate: дошло в прошлый раз, а ответ потерялся
      }
      list = list.filter((x) => x !== w); await changed();
    }
  }
  /** Одновременно идёт один проход, поэтому порядок сообщений не меняется. */
  const flush = (): Promise<void> => (running ??= pass().finally(() => { running = null; if (list.some((w) => !w.error && !w.tries)) void flush(); }));

  return {
    /** Поставить в очередь. Возвращает готовую строку, её можно показывать сразу. */
    async send<T extends Table>(table: T, row: NewRow<T>): Promise<Row<T>> {
      const me = o.me(); if (!me) throw new DbError('signed_out');
      const out: Record<string, unknown> = {}, at = (o.now ?? (() => new Date().toISOString()))();
      for (const c of SCHEMA[table].columns as string[]) {
        const d = (SCHEMA[table].defaults as Record<string, any>)[c], v = (row as Record<string, unknown>)[c];
        out[c] = v ?? (d === 'uuid' ? o.uuid() : d === 'me' ? me : d === 'now' ? at : (d?.value ?? null));
      }
      await open(); list.push({ table, row: out as unknown as Row<Table>, tries: 0 }); await changed(); void flush();
      return out as unknown as Row<T>;
    },
    flush,
    async retry(id: string) { list.forEach((w) => { if (same(w, id)) delete w.error; }); await changed(); return flush(); },
    async drop(id: string) { list = list.filter((w) => !same(w, id)); await changed(); },
    async clear() { list = []; await changed(); },
    all: () => list,
    subscribe(on: () => void) { listeners.add(on); void open().then(on); return () => { listeners.delete(on); }; },
  };
}
