import { useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { create } from 'zustand';
import { db } from '@/core/data/client';
import { useFile } from '@/core/data/files';
import { queries, useRow, useRpc } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import type { Row, Table } from '@/core/db/types';
import { keep } from '@/core/store';
import { PAGE, lay } from './list';
import { keyOf, pipe, useWaitingIn } from './pipe';
import type { Message, Place, TalkRow } from './types';

const TABLES: Table[] = ['messages', 'talks', 'talk_members', 'blocks'];
/** Список разговоров. Чужое сообщение меняет last_at у разговора, поэтому слушаем одну таблицу, а не все сообщения. */
export function useTalks() {
  const me = useMe(), q = useRpc('my_talks', {}, { enabled: !!me, tables: TABLES });
  useEffect(() => { if (!me) return; const again = () => queries.invalidateQueries({ queryKey: ['rpc', 'my_talks'] }), app = AppState.addEventListener('change', (s) => { if (s === 'active') again(); }), off = db.watch('talks', {}, again); return () => { off(); app.remove(); }; }, [me]);
  return q;
}
export function useTalk(id: string | undefined): { talk: TalkRow | null | undefined; failed: boolean; again: () => void } {
  const q = useTalks(); return { talk: q.data ? (q.data.find((t) => t.id === id) ?? null) : undefined, failed: q.isError && !q.data, again: () => void q.refetch() };
}

/** Сообщения одного разговора: из памяти сразу, сервер догоняет, новое приходит вживую. */
export function useMessages(talk: string, on = true) {
  const q = useQuery<Message[]>({ queryKey: keyOf(talk), queryFn: () => pipe.load(talk), enabled: on, staleTime: 0, refetchInterval: db.mode === 'local' ? false : 45_000 }), waiting = useWaitingIn(talk);
  const [more, setMore] = useState(true), [busy, setBusy] = useState(false);
  useEffect(() => { if (!on) return; const again = () => queries.invalidateQueries({ queryKey: keyOf(talk) }), app = AppState.addEventListener('change', (s) => { if (s === 'active') again(); }), off = pipe.listen(talk); return () => { off(); app.remove(); }; }, [talk, on]);
  const rows = q.data, full = rows && rows.length >= PAGE, items = useMemo(() => lay(rows ?? [], waiting as never), [rows, waiting.map((w) => w.row.id + (w.error ?? '') + w.tries).join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const older = useCallback(async () => { if (!full || !more || busy) return; setBusy(true); try { setMore(await pipe.older(talk)); } catch { /* без связи: прокрутка попробует ещё */ } finally { setBusy(false); } }, [full, more, busy, talk]);
  return { rows, items, waiting, older, loadingOlder: busy, failed: q.isError, again: () => void q.refetch() };
}
/** Открытый на экране разговор прочитан. */
export function useReading(talk: string, rows: Message[] | undefined, me: string | null, on: boolean) {
  const at = rows?.find((m) => m.author_id !== me)?.created_at;
  useEffect(() => {
    if (!on || !at) return; const go = () => { if (AppState.currentState !== 'background') void pipe.read(talk, at).catch(() => {}); };
    go(); const app = AppState.addEventListener('change', (s) => { if (s === 'active') go(); }); return () => app.remove();
  }, [talk, at, on]);
}

/** Недописанное не пропадает. */
export const useDrafts = create<{ all: Record<string, string>; owner: string | null; set(owner: string, id: string, text: string): void }>()(keep('drafts', (set) => ({
  all: {}, owner: null, set: (owner, id, text) => set((s) => { const all = s.owner === owner ? { ...s.all } : {}; if (text) all[id] = text; else delete all[id]; return { all, owner }; }),
})));

export function useTalkFile(path: string | undefined) {
  const waits = !!path && pipe.isWaiting(path), sent = useFile('talks', waits ? null : path);
  const { data } = useQuery({ queryKey: ['file', 'waiting', path], queryFn: () => pipe.url(path!), enabled: waits, staleTime: Infinity, gcTime: 60_000, retry: false });
  return waits ? (data ? { uri: data } : null) : sent;
}

/** Файл, на который ставят пометку: свой у вещи или присланный в разговоре. */
export interface Target { id: { file: string } | { message: string }; from: 'things' | 'talks'; path: string; kind: 'image' | 'audio'; title: string; width?: number | null; height?: number | null; seconds?: number | null; wave?: number[]; thing?: string }
export function thingTarget(f: Row<'thing_files'>, title: string): Target | null {
  if (f.kind !== 'image' && f.kind !== 'audio') return null;
  const wave = (f.meta as { wave?: number[] } | null)?.wave;
  return { id: { file: f.id }, from: 'things', path: f.path, kind: f.kind, title: f.label ? `${title}, ${f.label.toLowerCase()}` : title, width: f.width, height: f.height, seconds: f.seconds, wave: Array.isArray(wave) ? wave : undefined, thing: f.thing_id };
}
export function messageTarget(m: Message): Target | null {
  const f = m.file as { path: string; name: string; width?: number; height?: number; seconds?: number } | null;
  return f && !m.gone_at && !pipe.isWaiting(f.path) && (m.kind === 'image' || m.kind === 'audio') ? { id: { message: m.id }, from: 'talks', path: f.path, kind: m.kind, title: f.name, width: f.width, height: f.height, seconds: f.seconds } : null;
}
export function useTarget(place: Place | null, rows: Message[] | undefined): Target | null {
  const near = place?.message ? rows?.find((m) => m.id === place.message) : undefined;
  const file = useRow('thing_files', { id: place?.file }).data, thing = useRow('things', { id: file?.thing_id }).data, far = useRow('messages', { id: place?.message && !near ? place.message : undefined }).data;
  const msg = near ?? far; return !place ? null : place.file ? (file ? thingTarget(file, thing?.title ?? '') : null) : msg ? messageTarget(msg) : null;
}
