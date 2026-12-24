import { useMemo } from 'react';
import { db } from '@/core/data/client';
import { files } from '@/core/data/files';
import { useRow, useRows } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import type { Row } from '@/core/db/types';
import { LANGS, useLang } from '@/core/i18n';
import type { Thing } from '@/core/ui';

export type Credit = Row<'credits'>; export type Step = Row<'thing_steps'>; export type Signed = Row<'thing_authors'>;
const NONE: never[] = [];

/** Кто делал вещь. Первым автор, дальше подтвердившие. waiting: кого позвали, видит только автор. asked: зовут меня. */
export function useTeam(thing: Thing | null | undefined) {
  const me = useMe(), q = useRows('thing_authors', { where: { thing_id: thing?.id } }), rows = (q.data ?? NONE) as Signed[];
  const ids = useMemo(() => (thing ? [thing.author_id, ...rows.map((r) => r.profile_id)].sort() : []), [thing, rows]);
  const people = (useRows('profiles', { where: { id: { in: ids } } }, { enabled: ids.length > 0 }).data ?? NONE) as Row<'profiles'>[];
  return useMemo(() => {
    const name = (id: string) => people.find((p) => p.id === id), ok = rows.filter((r) => r.ok && r.profile_id !== thing?.author_id);
    // Кого не видно (блокировка, пауза), того в списке нет.
    const team = thing ? [{ id: thing.author_id, part: '' }, ...ok.map((r) => ({ id: r.profile_id, part: r.part }))].flatMap((x) => { const p = name(x.id); return p ? [{ ...x, name: p.name, handle: p.handle }] : []; }) : [];
    return { ready: !!q.data, team, inside: !!me && (thing?.author_id === me || ok.some((r) => r.profile_id === me)), mine: rows.find((r) => r.profile_id === me), waiting: rows.filter((r) => !r.ok && r.profile_id !== me).map((r) => ({ id: r.profile_id, name: name(r.profile_id)?.name ?? '' })), all: rows.map((r) => r.profile_id) };
  }, [rows, people, thing, me, q.data]);
}
export const useCredits = (thing: string | undefined) => (useRows('credits', { where: { thing_id: thing }, order: [['created_at', 'asc']] }).data ?? NONE) as Credit[];
export const useSteps = (thing: string | undefined) => useRows('thing_steps', { where: { thing_id: thing }, order: [['sort', 'asc'], ['created_at', 'asc']] });
export const usePerson = (id: string | undefined) => useRow('profiles', { id }).data;
/** «27 декабря»: день, когда слова увидят все. */
export const useDay = () => { const lang = useLang((s) => s.lang); return (iso: string) => new Date(iso).toLocaleDateString(lang in LANGS ? lang : 'uk', { day: 'numeric', month: 'long' }); };
export const isWaiting = (c: Credit) => Date.parse(c.open_at) > Date.now();

/** Убрать своё имя. Слова и шаги сервер стирает сам, а свои файлы можем убрать только мы. */
export async function unsign(thing: string, me: string) {
  const own = await db.list('thing_steps', { where: { thing_id: thing, by_id: me } });
  await db.remove('thing_authors', { thing_id: thing, profile_id: me });
  for (const s of own) for (const p of [s.path, s.thumb_path]) if (p) await files.drop('things', p).catch(() => {});
}
export async function dropStep(s: Step) { await db.remove('thing_steps', { id: s.id }); for (const p of [s.path, s.thumb_path]) if (p) await files.drop('things', p).catch(() => {}); }
