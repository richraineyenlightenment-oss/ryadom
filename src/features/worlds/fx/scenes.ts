// Сцены мира: куски живых вещей автора. Много вещей дают разные сцены, одна вещь открывается вглубь, кусок за куском.
// Сколько кусков на экране, от этого не зависит: их поровну у всех.
import { useQuery } from '@tanstack/react-query';
import { create } from 'zustand';
import { db } from '@/core/data/client';
import { files } from '@/core/data/files';
import type { Scene } from './cuts';

export { cutAt, type Cut, type Scene } from './cuts';

/** Примерка: вещь ещё не отдана, поэтому сцены берутся прямо из черновика. */
export const useTrial = create<{ list: Scene[] | null }>(() => ({ list: null }));
const LIMIT = 14;

export function useScenes(by: string | undefined): Scene[] {
  const trial = useTrial((s) => s.list);
  const { data } = useQuery({ queryKey: ['file', 'scenes', by], enabled: !!by && !trial, staleTime: 5 * 60_000, queryFn: async () => {
    const things = await db.list('things', { where: { author_id: by!, state: { in: ['live', 'entry'] } }, order: [['created_at', 'desc']], limit: LIMIT }); if (!things.length) return [];
    const ids = { in: things.map((x) => x.id) }, [pics, warned] = await Promise.all([db.list('thing_files', { where: { thing_id: ids, kind: 'image' }, order: [['sort', 'asc']] }), db.list('thing_labels', { where: { thing_id: ids } })]);
    // Вещь с предупреждением человек открывает сам. В чужой мир она без спроса не попадает.
    const open = things.filter((x) => !warned.some((w) => w.thing_id === x.id));
    return Promise.all(open.map(async (x): Promise<Scene> => { const pic = pics.find((p) => p.thing_id === x.id), uri = pic ? await files.url('things', pic.thumb_path ?? pic.path).catch(() => undefined) : undefined; return uri ? { key: x.id, uri, thing: x } : { key: x.id, thing: x, word: (x.kind === 'sound' ? x.title : x.body || x.title).split(/\s+/).slice(0, 3).join(' ') }; }));
  } });
  return trial ?? data ?? NONE;
}
const NONE: Scene[] = [];
