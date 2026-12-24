// Что лента учитывает о человеке. Собирается из его же строк, которые и так видит только он: сервер ничего нового не хранит и другим не отдаёт.
import { useMemo } from 'react';
import { useRows, useRpc } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import { useTies } from '@/features/ties';
import { rootsOf, type Root } from './rootsOf';

/** Мой алгоритм для карты, от сильного к слабому. Пусто, пока читается. */
export function useFeedRoots(): Root[] {
  const me = useMe(), my = me ?? undefined, ties = useTies().data, known = useRpc('known_people', {}, { enabled: !!me, tables: ['talks', 'talk_members'] }).data;
  const marks = useRows('marks', { where: { owner_id: my } }).data, saves = useRows('saves', { where: { owner_id: my } }).data, replies = useRows('replies', { where: { author_id: my } }).data, less = useRows('feed_less', { where: { owner_id: my } }).data;
  const mine = useRows('things', { where: { author_id: my, state: 'live' } }).data, chosen = useRows('profile_topics', { where: { profile_id: my } }).data, picks = useRows('feed_picks', { where: { owner_id: my, current: true }, order: [['place', 'asc']] }).data;
  const made = useRows('thing_topics', { where: { thing_id: { in: (mine ?? []).map((t) => t.id) } } }, { enabled: !!mine?.length }).data;
  const ids = [...new Set([...(picks ?? []), ...(saves ?? []), ...(replies ?? [])].map((x) => x.thing_id))].sort(), things = useRows('things', { where: { id: { in: ids } } }, { enabled: ids.length > 0 }).data;
  return useMemo(() => {
    if (!marks || !saves || !replies || !less || !mine || !chosen || !picks || !known || (ids.length && !things) || (mine.length && !made)) return [];
    const by = (thing: string) => things?.find((t) => t.id === thing)?.author_id ?? null, people = (list: (string | null)[]) => list.flatMap((x) => (x && x !== me ? [x] : []));
    return rootsOf({
      follow: (ties ?? []).filter((t) => t.inspires || t.learn).map((t) => t.person), known: [...known, ...(ties ?? []).filter((t) => t.friend === 'yes').map((t) => t.person)], mark: people(marks.map((m) => m.from_id)), wrote: people(replies.map((r) => by(r.thing_id))), kept: people(saves.map((s) => by(s.thing_id))),
      topics: [...chosen, ...(made ?? [])].map((x) => x.topic_id), less, picks: picks.map((p) => ({ ...p, author: by(p.thing_id) })),
    });
    // ids собирается из picks, saves и replies, отдельно следить за ним не нужно.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me, ties, known, marks, saves, replies, less, mine, chosen, picks, made, things]);
}
