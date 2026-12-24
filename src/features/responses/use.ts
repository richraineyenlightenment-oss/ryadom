import { create } from 'zustand';
import { useRows } from '@/core/data/query';
import { useWaiting } from '@/core/data/sending';
import { useMe } from '@/core/data/who';
import type { Thing } from '@/core/ui';
import { isImage, readSpot, type ImageSpot, type Spot } from './place';

/** Начатый отклик: место можно поставить и на самой вещи, выше формы. Один на приложение. */
interface Draft { thing: string | null; spot: Spot | null; /** Растёт, когда форму просят открыть и подвести к полю. */ ask: number }
export const useDraft = create<Draft>(() => ({ thing: null, spot: null, ask: 0 }));
export const openEcho = (thing: string, spot?: Spot | null) => useDraft.setState((s) => ({ thing, spot: spot !== undefined ? spot : s.thing === thing ? s.spot : null, ask: s.ask + 1 }));
export const setSpot = (thing: string, spot: Spot | null) => useDraft.setState({ thing, spot });
export const closeEcho = () => useDraft.setState({ thing: null, spot: null });

export function useReplies(thing: Thing) {
  const me = useMe(), q = useRows('replies', { where: { thing_id: thing.id }, order: [['created_at', 'asc']] }, { live: true, enabled: !!me }), list = q.data ?? [], waiting = useWaiting('replies', { thing_id: thing.id }).filter((w) => !list.some((r) => r.id === w.row.id));
  const points = list.flatMap((r) => { const s = readSpot(r.anchor); return isImage(s) ? [{ ...s, id: r.id } as ImageSpot & { id: string }] : []; });
  return { list, waiting, points };
}
