// Черновик первой вещи. Живёт в памяти телефона: можно уйти в почту за кодом, закрыть приложение и вернуться на тот же шаг.
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { useQuery } from '@tanstack/react-query';
import { create } from 'zustand';
import { bytes, localDrop, localGet, localPut } from '@/core/data/blobs';
import { db } from '@/core/data/client';
import { files as store } from '@/core/data/files';
import { uuid } from '@/core/db/local';
import { DbError, type Row } from '@/core/db/types';
import type { World } from '@/core/design/worlds';
import { keep } from '@/core/store';
import { photoMeta, uploadPhoto, type Photo } from '@/features/feed/photo';
import { soundFile, type PickedSound } from '@/features/music';
import { saveLabels, type Label } from '@/features/safety';
import { decodePng, fromBase64 } from './png';
import { read, readWave, readWords, type Read } from './suits';

export type Kind = 'photo' | 'draw' | 'sound' | 'words';
export type Step = 'kind' | 'thing' | 'story' | 'suit' | 'send';
/** Файл лежит у нас, а не там, откуда его выбрали: временные адреса не переживают перезапуск. */
export interface Kept { name: string; type: string; width: number; height: number }
export interface Draft {
  step: Step; kind: Kind | null; photos: Kept[]; sound: { name: string; file: string; type: string; bytes: number; seconds: number; wave: number[] | null } | null; words: string;
  person: string; title: string; how: string; ai: boolean; tools: string; topics: string[]; labels: Label[]; look: Read | null; seed: number; suit: World | null;
  /** Вещь уже в базе: повтор после обрыва не создаёт вторую. */ thing: string | null; done: string[]; /** Вещь вернули с вопросом, и сама она прежняя. */ same: boolean;
}
export const EMPTY: Draft = { step: 'kind', kind: null, photos: [], sound: null, words: '', person: '', title: '', how: '', ai: false, tools: '', topics: [], labels: [], look: null, seed: 1, suit: null, thing: null, done: [], same: false };
export const useDraft = create<{ d: Draft; set(p: Partial<Draft>): void }>()(keep('bring', (set) => ({ d: EMPTY, set: (p) => set((s) => ({ d: { ...s.d, ...p } })) })));
const now = () => useDraft.getState().d, change = (p: Partial<Draft>) => useDraft.getState().set(p);
const names = (d: Draft) => [...d.photos.map((p) => p.name), ...(d.sound ? [d.sound.name] : [])];
export async function clearDraft() { const old = names(now()); change(EMPTY); for (const n of old) await localDrop(n).catch(() => {}); }

async function hold(uri: string, type: string) { const body = new Uint8Array(await bytes(uri)); return localPut(`bring-${uuid()}`, body, type); }
export async function holdPhoto(p: Photo): Promise<Kept> { return { name: await hold(p.uri, p.type), type: p.type, width: p.width, height: p.height }; }
export async function holdDrawing(base64: string, width: number, height: number): Promise<Kept> { return { name: await localPut(`bring-${uuid()}`, fromBase64(base64), 'image/png'), type: 'image/png', width, height }; }
export async function holdSound(s: PickedSound): Promise<Draft['sound']> { return { name: await hold(s.file.uri, s.file.type ?? 'audio/mpeg'), file: s.file.name ?? 'sound.m4a', type: s.file.type ?? 'audio/mpeg', bytes: s.file.bytes ?? 0, seconds: s.seconds ?? 0, wave: s.wave }; }
/** Адрес для показа. null, если браузер вычистил память: тогда просим принести ещё раз. */
export function useKept(name: string | undefined) { return useQuery({ queryKey: ['file', 'bring', name], queryFn: () => localGet(name!).catch(() => null), enabled: !!name, staleTime: Infinity, gcTime: 0 }).data; }

/** Краски вещи. Если картинку прочитать не вышло, мир всё равно будет: из слов рассказа. */
export async function look(d: Draft): Promise<Read> {
  const spare = () => readWords(d.words || d.title || d.how || 'вещь');
  if (d.same && d.thing) try {
    const list = await db.list('thing_files', { where: { thing_id: d.thing }, order: [['sort', 'asc']] }), pic = list.find((f) => f.kind === 'image'), sound = list.find((f) => f.kind === 'audio');
    return pic ? await lookAt(await store.url('things', pic.thumb_path ?? pic.path)) : sound ? readWave((sound.meta as { wave?: number[] } | null)?.wave ?? null, sound.seconds ?? 0) : spare();
  } catch { return spare(); }
  if (d.kind === 'sound' && d.sound) return readWave(d.sound.wave, d.sound.seconds);
  if (!d.photos[0]) return spare();
  try { return await lookAt(await localGet(d.photos[0].name)); } catch { return spare(); }
}
export async function lookAt(uri: string): Promise<Read> {
  const small = await (await ImageManipulator.manipulate(uri).resize({ width: 56, height: 56 }).renderAsync()).saveAsync({ format: SaveFormat.PNG, base64: true });
  if (!small.base64) throw new DbError('no_file'); return read(decodePng(fromBase64(small.base64)));
}

/** Вещь вернули с вопросом: открываем её же, со всем, что уже рассказано. */
export async function reopen(x: Row<'things'>, person: string, ai: (tools: string) => string | null) {
  const [files, topics, labels] = await Promise.all([db.list('thing_files', { where: { thing_id: x.id } }), db.list('thing_topics', { where: { thing_id: x.id } }), db.list('thing_labels', { where: { thing_id: x.id } })]), tools = ai(x.tools);
  change({ ...EMPTY, step: 'story', kind: files.some((f) => f.kind === 'audio') ? 'sound' : files.length ? 'photo' : 'words', words: files.length ? '' : x.body, person, title: x.title, how: x.how, ai: tools !== null, tools: tools ?? '', topics: topics.map((t) => t.topic_id), labels: labels.map((l) => l.label as Label), thing: x.id, same: true });
}

/** Чего не хватает на шаге. null: можно дальше. */
export type Lack = 'photo' | 'draw' | 'sound' | 'words' | 'person' | 'title' | 'how' | 'tools' | null;
export function lackOf(d: Draft, first: boolean): Lack {
  if (d.step === 'thing') return d.kind === 'words' ? (d.words.trim().length < 12 ? 'words' : null) : d.kind === 'sound' ? (d.sound ? null : 'sound') : d.photos.length ? null : d.kind === 'draw' ? 'draw' : 'photo';
  if (d.step === 'story') return first && !d.person.trim() ? 'person' : !d.title.trim() ? 'title' : d.how.trim().length < 12 ? 'how' : d.ai && d.tools.trim().length < 4 ? 'tools' : null;
  return null;
}

/** Положить черновик в базу и отдать на просмотр. Обрыв посередине не страшен: повтор продолжит с того же места. */
export async function send(me: Row<'profiles'>, texts: { craft: string; noAi: string; ai: (x: string) => string }, apply: boolean): Promise<string> {
  const d = now(), row = { kind: d.kind === 'sound' ? ('sound' as const) : ('work' as const), title: d.title.trim(), body: d.kind === 'words' ? d.words.trim() : '', craft: texts.craft, how: d.how.trim(), tools: d.ai ? texts.ai(d.tools.trim()) : texts.noAi, poster: d.kind === 'words' ? 'pad' : (d.topics[0] ?? 'calm') };
  let thing = d.thing; if (thing) { if (!(await db.update('things', { id: thing }, d.same ? { title: row.title, how: row.how, tools: row.tools, ...(d.kind === 'words' ? { body: row.body } : {}) } : row)).length) thing = null; }
  if (!thing) { thing = (await db.insert('things', { ...row, state: 'draft' })).id; change({ thing, done: [] }); }
  await saveLabels(thing, d.labels);
  const had = (await db.list('thing_topics', { where: { thing_id: thing } })).map((x) => x.topic_id);
  for (const topic_id of had) if (!d.topics.includes(topic_id)) await db.remove('thing_topics', { thing_id: thing, topic_id });
  for (const topic_id of d.topics) if (!had.includes(topic_id)) await db.insert('thing_topics', { thing_id: thing, topic_id });
  if (!d.same) {
    const mark = (name: string) => change({ done: [...now().done, name] }), fresh = (name: string) => !now().done.includes(name);
    // Другая вещь вместо прежней: старые файлы убираем до новых.
    if (!now().done.length) for (const f of await db.list('thing_files', { where: { thing_id: thing } })) { await db.remove('thing_files', { id: f.id }); for (const p of [f.path, f.thumb_path]) if (p) await store.drop('things', p); }
    for (const [sort, p] of d.photos.entries()) if (fresh(p.name)) { const ratio = p.width / p.height, show = d.kind === 'draw' ? 'leaf' : ratio > 0.8 && ratio < 1.25 ? 'print' : 'raw'; await db.insert('thing_files', { thing_id: thing, sort, label: '', meta: { look: show, ...(await photoMeta({ ...p, uri: await localGet(p.name) })) }, ...(await uploadPhoto({ ...p, uri: await localGet(p.name) })) }); mark(p.name); }
    if (d.sound && fresh(d.sound.name)) { await soundFile(thing, { seconds: d.sound.seconds, wave: d.sound.wave, file: { uri: await localGet(d.sound.name), name: d.sound.file, type: d.sound.type, bytes: d.sound.bytes } }, d.title.trim().slice(0, 60)); mark(d.sound.name); }
  }
  if (me.status !== 'member') {
    if (d.person.trim() && d.person.trim() !== me.name) await db.update('profiles', { id: me.id }, { name: d.person.trim() });
    if (d.suit) await db.update('worlds', { id: me.id }, { ...d.suit, updated_at: new Date().toISOString() });
    if (apply) await db.rpc('apply_with', { thing });
  }
  return thing;
}
