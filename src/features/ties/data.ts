import { useMemo } from 'react';
import { db } from '@/core/data/client';
import { useAct, useProfile, useRow, useRows, useRpc } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import type { Row, Table } from '@/core/db/types';
import { PLAIN, toWorld, type World } from '@/core/design/worlds';
import { blend, turnOfDay } from '@/features/circles';
import type { Person, TieKind } from './local';

const TABLES: Table[] = ['ties', 'notices', 'crew_members', 'thing_authors', 'blocks', 'profiles'];
export const EMPTY: Omit<Person, 'person'> = { friend: null, inspires: false, told: false, learn: false, teach: false, together: false, matched: [], crew: false };
/** Все мои связи. Живое обновление идёт через поводы: чужих строк ties сервер не показывает никому. */
export function useTies() { const p = useProfile(); return useRpc('my_people', {}, { enabled: p?.status === 'member', tables: TABLES }); }
/** Мои связи с одним человеком. undefined, пока не знаем или связываться нельзя: это я сам или я ещё не участник. */
export function useTie(person: string): Person | undefined { const q = useTies(), me = useMe(); return q.data && person !== me ? (q.data.find((x) => x.person === person) ?? { person, ...EMPTY }) : undefined; }
export function useSetTie(person: string, done?: (r: 'off' | 'set' | 'both', kind: TieKind) => void) {
  return useAct(async (kind: TieKind, yes: boolean, told?: boolean) => ({ kind, r: await db.rpc('set_tie', { person, kind, yes, told: told ?? false }) }), ({ kind, r }) => done?.(r, kind));
}
export function useAudience() { const p = useProfile(); return useRpc('my_audience', {}, { enabled: p?.status === 'member', tables: TABLES }).data?.[0]; }
/** Личный разговор с человеком, если он открыт. */
export function useTalkWith(person: string) { const me = useMe(); return useRpc('my_talks', {}, { enabled: !!me, tables: ['messages', 'talks', 'talk_members', 'blocks'] }).data?.find((t) => t.kind === 'direct' && t.state === 'open' && t.other_id === person)?.id; }

export type Crew = Row<'crews'>; export type Mate = Row<'crew_members'>;
const NONE: never[] = [];
/** Команды: где я есть и куда меня зовут. */
export function useCrews() {
  const me = useMe(), on = { enabled: !!me }, crews = useRows('crews', { order: [['created_at', 'desc']] }, on), rows = useRows('crew_members', { where: { profile_id: me ?? undefined } }, on);
  return useMemo(() => { const list = crews.data ?? (NONE as Crew[]), ok = new Map((rows.data ?? (NONE as Mate[])).map((m) => [m.crew_id, m])); return { ready: !!crews.data && !!rows.data, mine: list.filter((c) => ok.get(c.id)?.ok), asks: list.flatMap((c) => { const m = ok.get(c.id); return m && !m.ok ? [{ crew: c, by: m.asked_by }] : []; }) }; }, [crews.data, rows.data]);
}
export function useMates(crew: string | undefined) {
  const rows = (useRows('crew_members', { where: { crew_id: crew }, order: [['created_at', 'asc']] }).data ?? NONE) as Mate[], ids = rows.map((m) => m.profile_id).sort(), on = { enabled: ids.length > 0 };
  const people = (useRows('profiles', { where: { id: { in: ids } } }, on).data ?? NONE) as Row<'profiles'>[], worlds = (useRows('worlds', { where: { id: { in: ids } } }, on).data ?? NONE) as Row<'worlds'>[];
  return useMemo(() => ({ rows, people, worlds: Object.fromEntries(worlds.map((w) => [w.id, toWorld(w)])) as Record<string, World> }), [rows, people, worlds]);
}
/** Вид команды собран из миров тех, кто в ней, по очереди, как у круга. */
export function useCrewWorld(crew: string | undefined): World {
  const { rows, worlds } = useMates(crew), turn = turnOfDay();
  return useMemo(() => blend(rows.filter((m) => m.ok).map((m) => m.profile_id), worlds, turn).world, [rows, worlds, turn]);
}
/** Для мессенджера: чья это комната. null, если не командная. */
export function useCrewOfTalk(talk: string | undefined): { id: string; name: string; world: World } | null {
  const { data: c } = useRow('crews', { talk_id: talk }), world = useCrewWorld(c?.id);
  return c ? { id: c.id, name: c.name, world: world ?? PLAIN } : null;
}
