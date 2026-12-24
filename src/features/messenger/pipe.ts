// Единственная труба переписки: всё, что уходит и приходит, проходит здесь. Экраны не знают, как сообщение едет.
// Когда появится сквозное шифрование (план: готовый механизм Matrix, не свой), меняется этот файл, а не экраны.
// Что защищено сейчас и что нет: SECURITY.md рядом.
import { onlineManager } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';
import { LIMITS } from '@/core/config';
import { db } from '@/core/data/client';
import { files, type Picked } from '@/core/data/files';
import { createOutbox, type Waiting } from '@/core/data/outbox';
import { queries } from '@/core/data/query';
import { useSession } from '@/core/data/who';
import { uuid } from '@/core/db/local';
import { DbError, type Db, type NewRow } from '@/core/db/types';
import { disk } from '@/core/store';
import { PAGE, join, put } from './list';
import type { Attached, Message, Place } from './types';
import { vault } from './vault';

/** Кто может прочитать. Экран «Кто это видит» берёт слова отсюда, поэтому не обещает лишнего. */
export const PROTECTION: 'phone' | 'server' | 'ends' = db.mode === 'local' ? 'phone' : 'server';

const KEEP = 'keep:';
const me = () => useSession.getState().id;
const noNet = () => Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.onLine === false;
const sent = new Map<string, string>(); // копия на телефоне → путь на сервере: после обрыва не грузим второй раз
export const keyOf = (talk: string) => ['talk', talk, 'messages'];
const just = new Map<string, { row: Message; at: number }>();

export function receive(row: Message) {
  just.set(row.id, { row, at: Date.now() }); if (just.size > 200) just.delete(just.keys().next().value!);
  queries.setQueryData<Message[]>(keyOf(row.talk_id), (list) => (list ? put(list, row) : list));
}

/** Отправка одной строки. Файл сначала уезжает в хранилище, потом строка с путём к нему. */
async function insert(row: NewRow<'messages'>): Promise<Message> {
  if (noNet()) throw new DbError('offline');
  const file = row.file as unknown as Attached | null, name = file?.path.startsWith(KEEP) ? file.path.slice(KEEP.length) : null; let ready = row;
  if (file && name) {
    let path = sent.get(name);
    if (!path) { const uri = await vault.url(name).catch(() => { throw new DbError('no_file'); }); path = await files.put('talks', { uri, name: file.name, type: file.type, bytes: file.bytes }); sent.set(name, path); }
    ready = { ...row, file: { ...file, path } as unknown as Message['file'] };
  }
  try { const out = await db.insert('messages', ready); receive(out); if (name) void vault.drop(name).catch(() => {}); return out; } catch (e) {
    const code = (e as DbError).code;
    if (code === 'too_fast') throw new DbError('offline'); // подождать и повторить самому
    if (code === 'duplicate' || code === 'forbidden') {
      // Прошлый раз дошло, а ответ потерялся. До согласия сервер отвечает на повтор отказом, поэтому спрашиваем прямо.
      const had = await db.one('messages', { id: row.id! }).catch(() => null); if (had) { receive(had); if (name) void vault.drop(name).catch(() => {}); return had; }
    }
    throw e;
  }
}
const make = (key: string) => createOutbox({ db: { insert: ((_: 'messages', row: NewRow<'messages'>) => insert(row)) as unknown as Db['insert'] }, uuid, me, box: { load: () => disk.get(key), save: (t) => disk.set(key, t) } });
// Две очереди: слова не ждут, пока догрузится большой файл.
const light = make('talk-words'), heavy = make('talk-files'), both = [light, heavy];

let snap: Waiting<'messages'>[] = []; const watchers = new Set<() => void>();
both.forEach((b) => b.subscribe(() => { snap = both.flatMap((x) => x.all()) as Waiting<'messages'>[]; watchers.forEach((on) => on()); }));
export function useWaitingIn(talk: string) {
  const all = useSyncExternalStore((on) => { watchers.add(on); return () => { watchers.delete(on); }; }, () => snap, () => snap), who = useSession((s) => s.id);
  return all.filter((w) => w.row.talk_id === talk && w.row.author_id === who);
}

const flush = () => both.forEach((b) => { if (b.all().some((w) => !w.error)) void b.flush(); });
/** Повторяем, когда вернулась связь, открыли приложение или прошло десять секунд. Другой человек вошёл: чужое недосланное стираем. */
export function keepTalking() {
  onlineManager.subscribe(flush); AppState.addEventListener('change', (s) => { if (s === 'active') flush(); }); setInterval(flush, 10_000);
  useSession.subscribe((s) => { if (!s.id) return; for (const b of both) for (const w of b.all()) { const m = w.row as Message; if (m.author_id !== s.id) void pipe.forget(m); } flush(); });
}

export interface Draft { talk: string; body?: string; kind?: Message['kind']; file?: Picked & { width?: number; height?: number; seconds?: number }; place?: Place | null; quote?: string | null; about?: string | null }
export const pipe = {
  /** Последняя страница, соединённая с тем, что уже в памяти. */
  async load(talk: string) {
    if (noNet() && db.mode !== 'local') throw new DbError('offline');
    const from = Date.now(), fresh = await db.list('messages', { where: { talk_id: talk }, order: [['created_at', 'desc'], ['id', 'desc']], limit: PAGE });
    return join(queries.getQueryData<Message[]>(keyOf(talk)) ?? [], fresh, [...just.values()].filter((j) => j.at >= from && j.row.talk_id === talk).map((j) => j.row));
  },
  /** Страница старше. Возвращает false, когда дальше ничего нет. */
  async older(talk: string) {
    const list = queries.getQueryData<Message[]>(keyOf(talk)) ?? [], last = list.at(-1); if (!last) return false;
    const more = await db.list('messages', { where: { talk_id: talk, created_at: { lte: last.created_at } }, order: [['created_at', 'desc'], ['id', 'desc']], limit: PAGE });
    queries.setQueryData<Message[]>(keyOf(talk), (now) => put(now ?? [], ...more)); return more.length === PAGE;
  },
  listen: (talk: string) => db.watch('messages', { talk_id: talk }, (c) => {
    if (c.type === 'delete') queries.setQueryData<Message[]>(keyOf(talk), (l) => l?.filter((m) => m.id !== c.row.id)); else receive(c.row as Message);
  }),
  /** Показывается сразу, уходит, когда есть связь. */
  async send(d: Draft) {
    let file: Attached | undefined;
    if (d.file) {
      if ((d.file.bytes ?? 0) > LIMITS.upload) throw new DbError('too_big');
      const name = uuid(), bytes = await vault.put(name, d.file); if (bytes > LIMITS.upload) { await vault.drop(name); throw new DbError('too_big'); }
      file = { path: KEEP + name, name: (d.file.name ?? 'file').slice(-120), type: d.file.type ?? undefined, bytes, width: d.file.width, height: d.file.height, seconds: d.file.seconds };
    }
    return (file ? heavy : light).send('messages', { talk_id: d.talk, kind: d.kind ?? (d.about ? 'thing' : 'text'), body: d.body?.trim() ?? '', file: (file ?? null) as unknown as Message['file'], anchor: (d.place ?? null) as unknown as Message['anchor'], quote_id: d.quote ?? null, ref_id: d.about ?? null });
  },
  retry: (id: string) => Promise.all(both.map((b) => b.retry(id))),
  async forget(m: Message) { await Promise.all(both.map((b) => b.drop(m.id))); const p = (m.file as unknown as Attached | null)?.path; if (p?.startsWith(KEEP)) await vault.drop(p.slice(KEEP.length)); },
  async edit(m: Message, body: string) { const [row] = await db.update('messages', { id: m.id }, { body: body.trim(), edited_at: new Date().toISOString() }); if (row) receive(row); },
  /** Убрать у всех. Текст и файл стирает сервер, файл из хранилища убираем следом. */
  async remove(m: Message) {
    const [row] = await db.update('messages', { id: m.id }, { gone_at: new Date().toISOString(), body: '' }); if (row) receive(row);
    const p = (m.file as unknown as Attached | null)?.path; if (p) await files.drop('talks', p).catch(() => {});
  },
  /** Отметить прочитанным по времени сервера, а не телефона. */
  async read(talk: string, at: string) {
    const who = me(); if (!who) return;
    await db.update('talk_members', { talk_id: talk, profile_id: who }, { read_at: at });
    const seen = (await db.list('notices', { where: { owner_id: who, seen_at: null, kind: { in: ['message', 'talk', 'talk_open'] } } })).filter((n) => (n.data as { talk?: string }).talk === talk).map((n) => n.id);
    if (seen.length) await db.update('notices', { id: { in: seen } }, { seen_at: new Date().toISOString() });
  },
  url: (path: string) => (path.startsWith(KEEP) ? vault.url(path.slice(KEEP.length)) : files.url('talks', path)),
  isWaiting: (path: string) => path.startsWith(KEEP),
};
