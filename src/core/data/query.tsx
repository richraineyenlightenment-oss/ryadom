// Чтение данных в экранах. Обновлять руками не нужно: любое изменение через db само перечитывает нужные таблицы.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { QueryClient, onlineManager, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { useEffect, type ReactNode } from 'react';
import type { Query, RpcName, Rpcs, Row, Table, Where } from '../db/types';
import { errorText } from '../i18n';
import { say } from '../ui/toast';
import { auth } from './auth';
import { db } from './client';
import { keepSending } from './sending';
import { useSession } from './who';

export const queries = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, gcTime: 7 * 86_400_000, retry: (n, e) => n < 2 && (e as { code?: string }).code === 'offline', networkMode: db.mode === 'local' ? 'always' : 'offlineFirst' }, mutations: { networkMode: 'always' } } });
// Экран открывается из памяти телефона, сеть догоняет потом. Подставной режим и так в памяти.
const persister = createAsyncStoragePersister({ storage: AsyncStorage, key: 'c1:cache' });
if (db.mode === 'local') onlineManager.setOnline(true);

const touched = (t: Table) => { queries.invalidateQueries({ predicate: ({ queryKey: k }) => (k[0] === 'db' && k[1] === t) || (k[0] === 'rpc' && ((k[3] as string[] | undefined)?.includes(t) ?? false)) }); };

export function DataProvider({ children }: { children: ReactNode }) {
  useEffect(() => db.onChange(touched), []);
  useEffect(() => auth.start(), []);
  useEffect(() => keepSending(), []);
  // Сменился человек: чужое из памяти не показываем.
  useEffect(() => useSession.subscribe((s, was) => { if (was.ready && s.id !== was.id) queries.clear(); }), []);
  return <PersistQueryClientProvider client={queries} persistOptions={{ persister, maxAge: 7 * 86_400_000, dehydrateOptions: { shouldDehydrateQuery: (q) => db.mode !== 'local' && q.state.status === 'success' && q.queryKey[0] !== 'file' } }}>{children}</PersistQueryClientProvider>;
}

interface Opts { enabled?: boolean; /** Слушать изменения других людей. */ live?: boolean }
const usable = (w: object | undefined) => !w || Object.values(w).every((v) => v !== undefined);
function useLive<T extends Table>(table: T, where: Where<T> | undefined, live: boolean) {
  const key = JSON.stringify(where ?? {});
  useEffect(() => { if (!live) return; const one = Object.entries(JSON.parse(key)).find(([, v]) => v !== null && typeof v !== 'object'); return db.watch(table, (one ? { [one[0]]: one[1] } : {}) as Where<T>, () => touched(table)); }, [table, key, live]);
}
/** Строки таблицы. Пока в where есть undefined, запрос ждёт. */
export function useRows<T extends Table>(table: T, query: Query<T> = {}, o: Opts = {}) {
  const enabled = (o.enabled ?? true) && usable(query.where); useLive(table, query.where, enabled && !!o.live);
  return useQuery<Row<T>[]>({ queryKey: ['db', table, 'list', query], queryFn: () => db.list(table, query), enabled });
}
/** Одна строка или null, если её нет или она не видна. */
export function useRow<T extends Table>(table: T, where: Where<T>, o: Opts = {}) {
  const enabled = (o.enabled ?? true) && usable(where); useLive(table, where, enabled && !!o.live);
  return useQuery<Row<T> | null>({ queryKey: ['db', table, 'one', where], queryFn: () => db.one(table, where), enabled });
}
/** Серверная функция на чтение. tables: после изменения каких таблиц её перечитать. */
export function useRpc<N extends RpcName>(name: N, args: Rpcs[N]['args'], o: { enabled?: boolean; tables?: Table[] } = {}) {
  return useQuery<Rpcs[N]['result']>({ queryKey: ['rpc', name, args, o.tables ?? []], queryFn: () => db.rpc(name, args), enabled: (o.enabled ?? true) && usable(args) });
}
/** Действие по кнопке: busy не даёт нажать дважды, ошибка показывается словами. */
export function useAct<A extends unknown[], R>(run: (...a: A) => Promise<R>, done?: (r: R) => void) {
  const client = useQueryClient();
  const m = useMutation({ mutationFn: (a: A) => run(...a), onSuccess: (r) => { client.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'file' }); done?.(r); }, onError: (e) => { if (__DEV__) console.warn(e); say(errorText(e)); } });
  return { run: (...a: A) => { if (!m.isPending) m.mutate(a); }, busy: m.isPending };
}
/** Ступень человека. Без аккаунта всегда looking. */
export function useStanding(person: string | null | undefined) { const { data } = useRpc('standing', { person: person ?? '' }, { enabled: !!person, tables: ['profiles', 'things'] }); return person ? data : 'looking'; }
/** Свой профиль. null для гостя. */
export function useProfile() { const id = useSession((s) => s.id); const { data } = useRow('profiles', { id: id ?? undefined }); return id ? (data ?? null) : null; }
