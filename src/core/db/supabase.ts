import type { SupabaseClient } from '@supabase/supabase-js';
import { SCHEMA } from './schema.gen';
import { DbError, type Db, type Query, type Row, type Table, type Where } from './types';

/** Ошибки из raise exception приходят как P0001 с ключом в message. */
function fail(e: { code?: string; message: string }): never {
  if (e.code === 'P0001') throw new DbError(e.message);
  if (e.code === '23505') throw new DbError('duplicate', e.message);
  if (e.code === '42501') throw new DbError('forbidden', e.message);
  if (/fetch|network/i.test(e.message)) throw new DbError('offline', e.message);
  throw new DbError(e.code || 'unknown', e.message);
}

function apply(q: any, where: Record<string, any> = {}) {
  for (const [col, test] of Object.entries(where)) {
    if (test === undefined) continue;
    if (test === null) q = q.is(col, null);
    else if (typeof test !== 'object') q = q.eq(col, test);
    else if ('in' in test) q = q.in(col, test.in);
    else if ('neq' in test) q = q.neq(col, test.neq);
    else for (const op of ['gt', 'gte', 'lt', 'lte'] as const) if (test[op] !== undefined) q = q[op](col, test[op]);
  }
  return q;
}

export function createSupabaseDb(client: SupabaseClient): Db {
  const listeners = new Set<(t: Table) => void>(), tell = (t: Table) => listeners.forEach((on) => on(t));
  // Удалять и менять без условия нельзя: пустое where почти всегда ошибка.
  const need = (where: object) => { if (!Object.values(where).some((v) => v !== undefined)) throw new DbError('empty_where'); };
  let n = 0;
  return {
    mode: 'supabase',
    async list<T extends Table>(table: T, query: Query<T> = {}) {
      let q = apply(client.from(table).select('*'), query.where);
      for (const [col, dir] of query.order ?? []) q = q.order(col, { ascending: dir === 'asc', nullsFirst: dir === 'desc' });
      if (query.limit !== undefined) q = q.limit(query.limit);
      const { data, error } = await q; if (error) fail(error); return data as Row<T>[];
    },
    async one<T extends Table>(table: T, where: Where<T>) { const { data, error } = await apply(client.from(table).select('*'), where).limit(1); if (error) fail(error); return (data[0] ?? null) as Row<T> | null; },
    async insert(table, row) { const { data, error } = await client.from(table).insert(row as any).select().single(); if (error) fail(error); tell(table); return data; },
    async put(table, row) { const { data, error } = await client.from(table).upsert(row as any, { onConflict: SCHEMA[table].key.join(',') }).select().single(); if (error) fail(error); tell(table); return data; },
    async update(table, where, patch) { need(where); const { data, error } = await apply(client.from(table).update(patch as any), where).select(); if (error) fail(error); tell(table); return data; },
    async remove(table, where) { need(where); const { error } = await apply(client.from(table).delete(), where); if (error) fail(error); tell(table); },
    async rpc(name, args) { const { data, error } = await client.rpc(name, args as any); if (error) fail(error); return data; },
    watch(table, where, on) {
      const [first] = Object.entries(where), channel = client.channel(`${table}-${n++}`);
      channel.on('postgres_changes' as any, { event: '*', schema: 'public', table, ...(first ? { filter: `${first[0]}=eq.${first[1]}` } : {}) }, (p: any) => {
        on({ table, type: p.eventType.toLowerCase(), row: p.eventType === 'DELETE' ? p.old : p.new });
      }).subscribe();
      return () => { client.removeChannel(channel); };
    },
    onChange(on) { listeners.add(on); return () => { listeners.delete(on); }; },
  };
}
