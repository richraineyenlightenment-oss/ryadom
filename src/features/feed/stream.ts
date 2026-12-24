// Лента без конца: порции, что уже долистали и что дальше. Экран берёт отсюда готовый ряд вещей и зовёт more() у края.
import { useQueries, useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo } from 'react';
import { create } from 'zustand';
import { db } from '@/core/data/client';
import { queries, useRows } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import { disk } from '@/core/store';
import type { Thing } from '@/core/ui';
import { PORTION, type Pick, type Why } from './pick';

export interface Item { key: string; thing: Thing; pick?: Pick; place?: number; /** Это человеку уже показывали: новое кончилось. */ again: boolean }
interface Run { me: string | null; ready: boolean; busy: boolean; lost: boolean; /** Сервер отдал всё, дальше ходим по кругу. */ dry: boolean; laps: number; upto: number }
const useRun = create<Run>(() => ({ me: null, ready: false, busy: false, lost: false, dry: false, laps: 0, upto: 0 }));
const slot = (me: string) => `feed:${me}`;

async function pull(me: string, anew: boolean) {
  const s = useRun.getState(); if (s.busy && s.me === me) return;
  useRun.setState({ ...(s.me === me ? {} : { ready: false, dry: false, laps: 0, upto: Number(await disk.get(slot(me)).catch(() => 0)) || 0 }), me, busy: true, lost: false });
  try {
    const n = await db.rpc('feed_more', { anew, upto: useRun.getState().upto }); await queries.invalidateQueries({ queryKey: ['db', 'feed_picks'] });
    if (useRun.getState().me === me) useRun.setState({ ready: true, busy: false, dry: n < PORTION, laps: 0 });
  } catch { if (useRun.getState().me === me) useRun.setState({ busy: false, lost: true }); }
}
/** Человек долистал до этого места. Недолистанное вернётся как новое. Сколько он смотрел, не знаем и не считаем. */
export function seen(item: Item | undefined) {
  const { me, upto } = useRun.getState(); if (!me || !item?.place || item.place <= upto) return;
  useRun.setState({ upto: item.place }); void disk.set(slot(me), String(item.place)).catch(() => {});
}

export function useStream() {
  const me = useMe(), run = useRun(), mine = run.me === me && run.ready;
  useEffect(() => { if (me && useRun.getState().me !== me) void pull(me, true); }, [me]);
  const picks = useRows('feed_picks', { where: { owner_id: me ?? undefined, current: true }, order: [['place', 'asc']] }, { enabled: !!me && mine }).data;
  const open = useQuery({ queryKey: ['db', 'things', 'open'], queryFn: () => db.list('things', { where: { state: 'live' }, order: [['live_at', 'desc']], limit: 60 }), enabled: !me });
  const parts = useMemo(() => Array.from({ length: Math.ceil((picks?.length ?? 0) / PORTION) }, (_, i) => picks!.slice(i * PORTION, (i + 1) * PORTION).map((p) => p.thing_id)), [picks]);
  // Каждая порция читается отдельно: новая не перечитывает и не дёргает прежние.
  const loaded = useQueries({ queries: parts.map((ids) => { const q = { where: { id: { in: ids }, state: 'live' as const } }; return { queryKey: ['db', 'things', 'list', q], queryFn: () => db.list('things', q) }; }), combine: (all) => { const stop = all.findIndex((x) => !x.data); return { things: (stop < 0 ? all : all.slice(0, stop)).map((x) => x.data as Thing[]), whole: stop < 0, lost: all.some((x) => x.isError && !x.data) }; } });
  const base = useMemo<Item[]>(() => {
    // Без аккаунта подбора нет: свежие вещи, сначала по одной от человека.
    if (!me) { const all = open.data ?? [], first = all.filter((x, i) => all.findIndex((y) => y.author_id === x.author_id) === i); return [...first, ...all.filter((x) => !first.includes(x))].map((thing) => ({ key: thing.id, thing, again: false })); }
    return loaded.things.flatMap((list, n) => parts[n].flatMap((id, k) => { const p = picks![n * PORTION + k], thing = list.find((x) => x.id === id); return thing ? [{ key: `${id}:${p.place}`, thing, place: p.place, again: p.why === 'again', pick: { why: p.why as Why, topic: p.topic_id } }] : []; }));
  }, [me, open.data, loaded.things, parts, picks]);
  const round = base.length >= PORTION, laps = round ? run.laps : 0;
  const items = useMemo(() => [...base, ...Array.from({ length: laps }, (_, k) => base.map((x): Item => ({ ...x, key: `${x.key}:${k}`, place: undefined, again: true, pick: x.pick && { why: 'again', topic: null } }))).flat()], [base, laps]);
  const more = useCallback(() => { const s = useRun.getState(); if (s.busy) return; if (!me || s.dry) { if (round) useRun.setState({ laps: s.laps + 1 }); } else if (s.ready) void pull(me, false); }, [me, round]);
  const again = useCallback(() => { if (me) void pull(me, true); else void open.refetch(); }, [me, open]);
  const wait = me ? !run.lost && (!mine || !picks || (!base.length && !loaded.whole)) : open.isPending;
  return { items, more, again, wait, busy: run.busy, /** Вещей меньше порции: по кругу их не водим. */ over: (!me || run.dry) && !round, lost: !items.length && (me ? run.lost || loaded.lost : open.isError) };
}
