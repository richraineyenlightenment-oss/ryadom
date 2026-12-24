// Из чего растёт карта. Всё это уже есть в приложении и видно только тебе: ветвей «для красоты» здесь нет.
import { useMemo } from 'react';
import { useRows, useRpc } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import { words } from '@/core/i18n';
import { useTopics } from '@/features/feed/use';
import { useCrews, useTies } from '@/features/ties';

export interface Node { kind: 'place' | 'topic' | 'person' | 'thing' | 'circle' | 'crew'; id: string; name: string; /** Почему эта ветвь здесь. */ why?: string; /** Учтено со знаком минус: «меньше такого». */ less?: boolean; go: string }
export const keyOf = (n: Node) => n.kind + n.id;
export const MOST = 8;
/** Что лента о тебе знает. Коды причин те же, что в «Почему здесь». */
export interface Root { kind: 'topic' | 'person'; id: string; why: 'known' | 'mark' | 'wrote' | 'kept' | 'topic'; less?: true }

const useT = words({
  uk: { known: 'ви розмовляли', mark: 'твій слід', wrote: 'ти відгукувався', kept: 'ти зберіг', topic: 'тобі близько', less: 'менше такого', inspires: 'надихає тебе', friend: 'друг', author: 'робить про це' },
  ru: { known: 'вы разговаривали', mark: 'твой след', wrote: 'ты откликался', kept: 'ты сохранил', topic: 'тебе близко', less: 'меньше такого', inspires: 'вдохновляет тебя', friend: 'друг', author: 'делает про это' },
});
const NONE: never[] = [];

/** Повторяет сигналы из правила ленты (feed/pick.ts): темы, разговоры, следы, отклики, сохранённое и «меньше такого». Сила причины в том же порядке. */
export function useFeedRoots(): Root[] {
  const me = useMe() ?? undefined, on = { enabled: !!me }, list = <T,>(x: { data?: T[] }) => x.data ?? (NONE as T[]);
  const topics = list(useRows('profile_topics', { where: { profile_id: me } }, on)), own = list(useRows('things', { where: { author_id: me, state: 'live' } }, on)), ownOn = list(useRows('thing_topics', { where: { thing_id: { in: own.map((x) => x.id) } } }, { enabled: own.length > 0 }));
  const known = list(useRpc('known_people', {}, { ...on, tables: ['talks', 'messages'] })), marks = list(useRows('marks', { where: { owner_id: me } }, on)), wrote = list(useRows('replies', { where: { author_id: me } }, on)), saves = list(useRows('saves', { where: { owner_id: me } }, on)), less = list(useRows('feed_less', { where: { owner_id: me } }, on));
  const ids = [...new Set([...wrote.map((x) => x.thing_id), ...saves.map((x) => x.thing_id)])], things = list(useRows('things', { where: { id: { in: ids } } }, { enabled: ids.length > 0 }));
  return useMemo(() => {
    const by = (id: string) => things.find((x) => x.id === id)?.author_id, out = new Map<string, Root>(), put = (r: Root) => { if (r.id !== me && !out.has(r.kind + r.id)) out.set(r.kind + r.id, r); };
    for (const l of less) { if (l.topic_id) put({ kind: 'topic', id: l.topic_id, why: 'topic', less: true }); if (l.person_id) put({ kind: 'person', id: l.person_id, why: 'known', less: true }); }
    known.forEach((id) => put({ kind: 'person', id, why: 'known' })); marks.forEach((m) => put({ kind: 'person', id: m.from_id, why: 'mark' }));
    wrote.forEach((r) => { const id = by(r.thing_id); if (id) put({ kind: 'person', id, why: 'wrote' }); }); saves.forEach((s) => { const id = by(s.thing_id); if (id) put({ kind: 'person', id, why: 'kept' }); });
    [...topics, ...ownOn].forEach((x) => put({ kind: 'topic', id: x.topic_id, why: 'topic' }));
    return [...out.values()].sort((a, b) => Number(!!a.less) - Number(!!b.less));
  }, [me, topics, ownOn, known, marks, wrote, saves, less, things]);
}
/** Поровну людей и тем, чтобы одно не вытеснило другое. */
function mix(roots: Root[]): Root[] { const a = roots.filter((r) => r.kind === 'person'), b = roots.filter((r) => r.kind === 'topic'), n = Math.max(MOST - b.length, MOST / 2); return [...a.slice(0, n), ...b.slice(0, MOST - Math.min(n, a.length))]; }

/** Ветви разделов: id раздела из places.ts → что от него растёт. Пусто: расти пока не из чего. */
export function useGrowth(): Record<string, Node[]> {
  const me = useMe() ?? undefined, on = { enabled: !!me }, t = useT(), topics = useTopics(), roots = useFeedRoots(), ties = useTies().data ?? NONE, crews = useCrews().mine, mine = useRows('things', { where: { author_id: me, state: 'live' }, order: [['live_at', 'desc']], limit: MOST }, on).data ?? NONE, member = useRows('circle_members', { where: { profile_id: me } }, on).data ?? NONE, circles = useRows('circles', { where: { id: { in: member.map((m) => m.circle_id) } } }, { enabled: member.length > 0 }).data ?? NONE;
  const ids = [...new Set([...roots.filter((r) => r.kind === 'person').map((r) => r.id), ...ties.map((x) => x.person)])].sort(), people = useRows('profiles', { where: { id: { in: ids } } }, { enabled: ids.length > 0 }).data ?? NONE;
  return useMemo(() => {
    const person = (id: string, why: string, less?: boolean): Node[] => { const p = people.find((x) => x.id === id); return p ? [{ kind: 'person', id, name: p.name, why, less, go: `/world/${p.handle}` }] : []; };
    return {
      feed: mix(roots).flatMap((r) => (r.kind === 'person' ? person(r.id, r.less ? t.less : t[r.why], r.less) : topics.name(r.id) ? [{ kind: 'topic' as const, id: r.id, name: topics.name(r.id), why: r.less ? t.less : t.topic, less: r.less, go: `/kin/${r.id}` }] : [])),
      subs: ties.filter((x) => x.inspires).slice(0, MOST).flatMap((x) => person(x.person, t.inspires)), people: ties.filter((x) => x.friend === 'yes').slice(0, MOST).flatMap((x) => person(x.person, t.friend)),
      mine: mine.map((x): Node => ({ kind: 'thing', id: x.id, name: x.title, go: `/thing/${x.id}` })), circles: circles.slice(0, MOST).map((x): Node => ({ kind: 'circle', id: x.id, name: x.name, go: `/circle/${x.id}` })), crews: crews.slice(0, MOST).map((x): Node => ({ kind: 'crew', id: x.id, name: x.name, go: `/crew/${x.id}` })),
    };
  }, [people, roots, topics, ties, mine, circles, crews, t]);
}
/** Дальше от темы: вещи о ней и кто их сделал. Дальше от человека: его темы и вещи. */
export function useWalk(at: Node | null): Node[] {
  const t = useT(), topics = useTopics(), topic = at?.kind === 'topic' ? at.id : undefined, person = at?.kind === 'person' ? at.id : undefined;
  const on = useRows('thing_topics', { where: { topic_id: topic } }, { enabled: !!topic }).data ?? NONE, about = useRows('things', { where: { id: { in: on.map((x) => x.thing_id) }, state: 'live' }, order: [['live_at', 'desc']], limit: 20 }, { enabled: on.length > 0 }).data ?? NONE;
  const own = useRows('things', { where: { author_id: person, state: 'live' }, order: [['live_at', 'desc']], limit: 20 }, { enabled: !!person }).data ?? NONE, ownOn = useRows('thing_topics', { where: { thing_id: { in: own.map((x) => x.id) } } }, { enabled: own.length > 0 }).data ?? NONE;
  const ids = [...new Set(about.map((x) => x.author_id))].slice(0, 4), who = useRows('profiles', { where: { id: { in: ids } } }, { enabled: ids.length > 0 }).data ?? NONE, thing = (x: (typeof own)[number]): Node => ({ kind: 'thing', id: x.id, name: x.title, go: `/thing/${x.id}` });
  if (topic) return [...who.map((p): Node => ({ kind: 'person', id: p.id, name: p.name, why: t.author, go: `/world/${p.handle}` })), ...about.slice(0, MOST - who.length).map(thing)];
  if (person) { const list = [...new Set(ownOn.map((x) => x.topic_id))].slice(0, 4); return [...list.map((id): Node => ({ kind: 'topic', id, name: topics.name(id), go: `/kin/${id}` })), ...own.slice(0, MOST - list.length).map(thing)]; }
  return NONE;
}
