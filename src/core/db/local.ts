// Подставной сервер: те же таблицы и значения по умолчанию, но в памяти телефона.
// Прав доступа здесь нет. Их проверяют тесты в supabase/tests на настоящем Postgres.
import { SCHEMA, type Json } from './schema.gen';
import { DbError, type Change, type Db, type NewRow, type Query, type Row, type RpcName, type Rpcs, type Table, type Where } from './types';

type Any = Record<string, any>;
export type Data = { [T in Table]?: Row<T>[] };
export interface Store { load(): Promise<string | null>; save(text: string): Promise<void> }
export interface LocalTools { db: Db; me: () => string; now: () => string; /** Все строки мимо localHide, как у security definer. Только читать. */ rows: LocalLook['rows'] }
type LocalRpc<N extends RpcName> = (args: Rpcs[N]['args'], tools: LocalTools) => Promise<Rpcs[N]['result']> | Rpcs[N]['result'];

const rpcs = new Map<string, LocalRpc<any>>();
const hooks = new Map<string, ((row: any, tools: LocalTools) => unknown)[]>();
/** Замена серверной функции в подставном режиме. */
export function localRpc<N extends RpcName>(name: N, run: LocalRpc<N>) { rpcs.set(name, run); }
/** Замена триггера: что ещё происходит после вставки. */
export function afterInsert<T extends Table>(table: T, run: (row: Row<T>, tools: LocalTools) => unknown) { hooks.set(table, [...(hooks.get(table) ?? []), run]); }

const gates = new Map<string, ((row: any, tools: LocalTools) => unknown)[]>();
/** Замена триггера before insert: бросает DbError, и строка не вставится. */
export function beforeInsert<T extends Table>(table: T, run: (row: Row<T>, tools: LocalTools) => unknown) { gates.set(table, [...(gates.get(table) ?? []), run]); }

export interface LocalLook { rows: <T extends Table>(table: T) => Row<T>[]; me: string | null }
const hidden = new Map<string, ((row: any, look: LocalLook) => boolean)[]>();
/** Замена политики доступа: такие строки list, one и watch не отдают. Сами данные остаются на месте. */
export function localHide<T extends Table>(table: T, when: (row: Row<T>, look: LocalLook) => boolean) { hidden.set(table, [...(hidden.get(table) ?? []), when]); }

export const uuid = () => (globalThis.crypto?.randomUUID?.() ?? 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16)));

const less = (a: any, b: any) => (a === b ? 0 : a === null || a === undefined ? 1 : b === null || b === undefined ? -1 : a < b ? -1 : 1);
export function fits(row: Any, where: Any = {}): boolean {
  return Object.entries(where).every(([col, test]) => {
    const v = row[col];
    if (test === undefined) return true;
    if (test === null) return v === null || v === undefined;
    if (typeof test !== 'object') return v === test;
    if ('in' in test) return test.in.includes(v);
    if ('neq' in test) return v !== test.neq;
    if (v === null || v === undefined) return false;
    return (test.gt === undefined || v > test.gt) && (test.gte === undefined || v >= test.gte) && (test.lt === undefined || v < test.lt) && (test.lte === undefined || v <= test.lte);
  });
}

export function createLocalDb(opts: { seed: () => Data; me: () => string | null; store?: Store; lag?: number }): Db & { reset(): Promise<void>; /** Дописать сразу, не дожидаясь паузы. */ flush(): void } {
  let data: Any = {}, ready: Promise<void> | null = null, saving: ReturnType<typeof setTimeout> | null = null, last = 0;
  const watchers = new Set<{ table: Table; where: Any; on: (c: any) => void }>(), listeners = new Set<(t: Table) => void>();
  const me = () => { const id = opts.me(); if (!id) throw new DbError('signed_out'); return id; };
  // Время строго растёт, иначе два сообщения подряд могут поменяться местами.
  const now = () => { last = Math.max(Date.now(), last + 1); return new Date(last).toISOString(); };
  const open = () => (ready ??= (async () => {
    const seed = JSON.parse(JSON.stringify(opts.seed())) as Any, kept = await opts.store?.load().catch(() => null);
    data = seed;
    if (kept) try { data = { ...seed, ...JSON.parse(kept) }; } catch { /* испорченная память: начинаем с начальных данных */ }
  })());
  const wait = async () => { await open(); if (opts.lag) await new Promise((r) => setTimeout(r, opts.lag)); };
  const flush = () => { if (!saving) return; clearTimeout(saving); saving = null; opts.store!.save(JSON.stringify(data)).catch(() => {}); };
  const persist = () => { if (!opts.store || saving) return; saving = setTimeout(flush, 200); };
  const tell = (table: Table, type: Change['type'], row: Any) => {
    persist(); listeners.forEach((on) => on(table));
    watchers.forEach((w) => { if (w.table === table && fits(row, w.where) && seen(table, row)) w.on({ table, type, row: { ...row } }); });
  };
  const rows = (table: Table): Any[] => (data[table] ??= []);
  const look = (): LocalLook => ({ rows: rows as LocalLook['rows'], me: opts.me() });
  const seen = (table: Table, row: Any, at = look()) => !(hidden.get(table) ?? []).some((h) => h(row, at));
  const check = (table: Table, row: Any) => { const bad = Object.keys(row).find((c) => !(SCHEMA[table].columns as string[]).includes(c)); if (bad) throw new DbError('bad_column', `${table}.${bad} нет в схеме`); };
  const full = (table: Table, row: Any): Any => {
    check(table, row); const out: Any = {};
    for (const col of SCHEMA[table].columns as string[]) {
      if (row[col] !== undefined) { out[col] = row[col]; continue; }
      const d = (SCHEMA[table].defaults as Any)[col];
      out[col] = d === undefined ? null : d === 'now' ? now() : d === 'uuid' ? uuid() : d === 'me' ? me() : JSON.parse(JSON.stringify(d.value as Json));
    }
    return out;
  };
  const same = (table: Table, a: Any, b: Any) => (SCHEMA[table].key as string[]).every((k) => a[k] === b[k]);

  const db: Db & { reset(): Promise<void>; /** Дописать сразу, не дожидаясь паузы. */ flush(): void } = {
    mode: 'local',
    async list<T extends Table>(table: T, q: Query<T> = {}) {
      await wait(); const at = look(), found = rows(table).filter((r) => fits(r, q.where) && seen(table, r, at)).map((r) => ({ ...r }));
      if (q.order) found.sort((a, b) => { for (const [col, dir] of q.order!) { const d = less(a[col], b[col]); if (d) return dir === 'desc' ? -d : d; } return 0; });
      return (q.limit === undefined ? found : found.slice(0, q.limit)) as Row<T>[];
    },
    async one<T extends Table>(table: T, where: Where<T>) { await wait(); const at = look(), r = rows(table).find((x) => fits(x, where) && seen(table, x, at)); return r ? ({ ...r } as Row<T>) : null; },
    async insert<T extends Table>(table: T, row: NewRow<T>) {
      await wait(); const next = full(table, row as Any);
      if (rows(table).some((r) => same(table, r, next))) throw new DbError('duplicate');
      for (const run of gates.get(table) ?? []) await run({ ...next } as any, tools);
      rows(table).push(next); tell(table, 'insert', next);
      for (const run of hooks.get(table) ?? []) await run({ ...next } as any, tools);
      return { ...next } as Row<T>;
    },
    async put<T extends Table>(table: T, row: NewRow<T>) {
      await wait(); const found = rows(table).find((r) => same(table, r, full(table, row as Any)));
      if (!found) return db.insert(table, row);
      check(table, row as Any); Object.assign(found, row); tell(table, 'update', found); return { ...found } as Row<T>;
    },
    async update<T extends Table>(table: T, where: Where<T>, patch: Partial<Row<T>>) {
      await wait(); check(table, patch as Any); const found = rows(table).filter((r) => fits(r, where));
      found.forEach((r) => { Object.assign(r, patch); if (table === 'things' && r.state === 'live') r.live_at ??= now(); tell(table, 'update', r); });
      return found.map((r) => ({ ...r })) as Row<T>[];
    },
    async remove<T extends Table>(table: T, where: Where<T>) {
      await wait(); const gone = rows(table).filter((r) => fits(r, where));
      data[table] = rows(table).filter((r) => !gone.includes(r)); gone.forEach((r) => tell(table, 'delete', r));
    },
    async rpc(name, args) { await wait(); const run = rpcs.get(name); if (!run) throw new DbError('no_rpc', `Нет localRpc('${name}')`); return run(args, tools); },
    watch(table, where, on) { const w = { table, where, on }; watchers.add(w); return () => { watchers.delete(w); }; },
    onChange(on) { listeners.add(on); return () => { listeners.delete(on); }; },
    flush,
    async reset() { data = JSON.parse(JSON.stringify(opts.seed())); persist(); (Object.keys(SCHEMA) as Table[]).forEach((t) => listeners.forEach((on) => on(t))); },
  };
  const tools: LocalTools = { db, me, now, rows: rows as LocalLook['rows'] };
  return db;
}

// ---------- Общие функции и триггеры основы ----------

localRpc('start_talk', async ({ thing, first = '' }, { db, me }) => {
  const t = await db.one('things', { id: thing, state: 'live' }); if (!t || t.author_id === me()) throw new DbError('no_thing');
  const mine = await db.list('talk_members', { where: { profile_id: me() } });
  for (const m of mine) {
    const talk = await db.one('talks', { id: m.talk_id, kind: 'direct' });
    if (talk && (await db.one('talk_members', { talk_id: talk.id, profile_id: t.author_id }))) return talk.id;
  }
  const talk = await db.insert('talks', { thing_id: thing });
  await db.insert('talk_members', { talk_id: talk.id, profile_id: me(), accepted: true });
  await db.insert('talk_members', { talk_id: talk.id, profile_id: t.author_id });
  if (first) await db.insert('messages', { talk_id: talk.id, body: first });
  return talk.id;
});
localRpc('answer_talk', async ({ talk, yes }, { db, me }) => {
  await db.update('talk_members', { talk_id: talk, profile_id: me() }, { accepted: yes });
  const all = await db.list('talk_members', { where: { talk_id: talk } });
  await db.update('talks', { id: talk }, { state: !yes ? 'closed' : all.every((m) => m.accepted) ? 'open' : 'asked' });
  return null;
});
localRpc('known_people', async (_, { db, me }) => {
  const talks = await db.list('talks', { where: { kind: 'direct', state: 'open' } }), all = await db.list('talk_members', { where: { talk_id: { in: talks.map((t) => t.id) } } });
  const mine = new Set(all.filter((m) => m.profile_id === me()).map((m) => m.talk_id));
  return [...new Set(all.filter((m) => mine.has(m.talk_id) && m.profile_id !== me()).map((m) => m.profile_id))];
});
localRpc('standing', async ({ person }, { db }) => {
  if (!(await db.one('profiles', { id: person, status: 'member' }))) return 'looking';
  return (await db.list('things', { where: { author_id: person, state: 'live' }, limit: 3 })).length < 3 ? 'first' : 'maker';
});
localRpc('apply_with', async ({ thing }, { db, me }) => {
  const t = await db.one('things', { id: thing, author_id: me() }); if (!t) throw new DbError('no_thing');
  if (t.how.trim().length < 10) throw new DbError('tell_how');
  const a = await db.one('accounts', { id: me() }); if (!a?.age_ok_at || !a.rules_ok_at) throw new DbError('need_consent');
  await db.update('things', { id: thing, state: 'draft' }, { state: 'entry' });
  await db.update('profiles', { id: me(), status: 'newcomer' }, { status: 'applied' });
  return null;
});
localRpc('review_entry', async ({ person, yes, words }, { db, me }) => {
  if (!words.trim()) throw new DbError('need_words');
  if (!(await db.one('profiles', { id: person, status: 'applied' }))) throw new DbError('not_applied');
  await db.update('profiles', { id: person }, { status: yes ? 'member' : 'newcomer' });
  await db.update('things', { author_id: person, state: 'entry' }, { state: yes ? 'live' : 'draft' });
  await db.insert('notices', { owner_id: person, kind: yes ? 'welcome' : 'tell_more', from_id: me(), data: { words } });
  return null;
});
afterInsert('messages', (m, { db }) => db.update('talks', { id: m.talk_id }, { last_at: m.created_at }));
afterInsert('replies', async (r, { db }) => {
  const t = await db.one('things', { id: r.thing_id });
  if (t && t.author_id !== r.author_id) await db.insert('notices', { owner_id: t.author_id, kind: 'reply', from_id: r.author_id, thing_id: t.id, data: { reply: r.id } });
});
afterInsert('marks', (m, { db }) => db.insert('notices', { owner_id: m.from_id, kind: 'mark', from_id: m.owner_id, thing_id: m.thing_id, data: { part: m.part } }));
