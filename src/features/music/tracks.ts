// Из вещи в трек: какая версия выбрана, кто автор, что дальше в очереди.
import * as DocumentPicker from 'expo-document-picker';
import { create } from 'zustand';
import { db } from '@/core/data/client';
import { files, type Picked } from '@/core/data/files';
import { useRow } from '@/core/data/query';
import { DbError, type JsonValue } from '@/core/db/types';
import type { Thing, ThingFile } from '@/core/ui';
import { LIMITS } from '@/core/config';
import { decode } from './decode';
import type { Measured } from './measure';
import { pauseMusic, play, seek, swap, toggle, usePlayer, type Track } from './player';

export const audioOf = (list: ThingFile[]) => list.filter((f) => f.kind === 'audio').sort((a, b) => a.sort - b.sort);
export const waveOf = (f: ThingFile) => { const w = (f.meta as { wave?: unknown } | null)?.wave; return Array.isArray(w) && w.length > 3 && w.every((v) => typeof v === 'number') ? (w as number[]) : null; };

/** Какую версию слушают. Пока не выбрал, самую новую. */
const useChosen = create<Record<string, string>>(() => ({}));
const pick = (thing: string, list: ThingFile[], chosen = useChosen.getState()[thing]) => list.find((f) => f.id === chosen) ?? list.at(-1) ?? null;
export function useVersion(thing: string, all: ThingFile[]) { const chosen = useChosen((s) => s[thing]), list = audioOf(all); return { list, file: pick(thing, list, chosen) }; }

export const toTrack = (thing: Thing, file: ThingFile, by: string): Track => ({ key: file.id, title: thing.title, by, bucket: 'things', path: file.path, thingId: thing.id, authorId: thing.author_id, label: file.label, seconds: file.seconds, wave: waveOf(file) });
export function chooseVersion(thing: Thing, file: ThingFile, by: string) {
  useChosen.setState({ [thing.id]: file.id });
  const s = usePlayer.getState(); if (s.list[s.at]?.thingId === thing.id) swap(toTrack(thing, file, by));
}
/** Собрать очередь из вещей. Вещи без звука пропускаем. */
export async function tracksOf(things: Thing[]): Promise<Track[]> {
  if (!things.length) return [];
  const [sounds, people] = await Promise.all([db.list('thing_files', { where: { thing_id: { in: things.map((x) => x.id) }, kind: 'audio' } }), db.list('profiles', { where: { id: { in: [...new Set(things.map((x) => x.author_id))] } } })]);
  return things.flatMap((x) => { const f = pick(x.id, audioOf(sounds.filter((s) => s.thing_id === x.id))); return f ? [toTrack(x, f, people.find((p) => p.id === x.author_id)?.name ?? '')] : []; });
}
/** Включить вещь. Если она уже играет, поставить на паузу. Дальше в очереди остальные звуки автора. */
export async function playThing(id: string, time = 0) {
  const s = usePlayer.getState(); if (s.list[s.at]?.thingId === id && !time) return toggle();
  const thing = await db.one('things', { id }); if (!thing) throw new DbError('no_thing');
  const rest = await db.list('things', { where: { author_id: thing.author_id, state: 'live', id: { neq: id } }, order: [['live_at', 'desc']] });
  const list = await tracksOf([thing, ...rest]); if (list[0]?.thingId !== id) throw new DbError('no_file');
  play(list, 0, time);
}
let unwatch: (() => void) | null = null;
/** Включить кусок: с секунды t, а если есть to, то до неё. Человек перемотал или сменил трек: больше не вмешиваемся. */
export async function playSpan(thing: Thing, file: ThingFile, t: number, to?: number) {
  unwatch?.(); unwatch = null;
  chooseVersion(thing, file, (await db.one('profiles', { id: thing.author_id }))?.name ?? '');
  const s = usePlayer.getState(); if (s.playing && s.list[s.at]?.key === file.id) seek(t); else await playThing(thing.id, Math.max(0.01, t));
  if (to === undefined) return;
  // Сразу после перемотки проигрыватель ещё сообщает прежнюю секунду.
  const calm = Date.now() + 700, off = usePlayer.subscribe((x) => {
    const done = () => { off(); if (unwatch === off) unwatch = null; };
    if (x.list[x.at]?.key !== file.id) return done();
    if (Date.now() < calm || x.loading || !x.playing) return;
    if (x.time < t - 1.5 || x.time > to + 1.5) return done();
    if (x.time >= to) { done(); pauseMusic(); }
  });
  unwatch = off;
}
/** Играет ли сейчас эта вещь, песня или файл. */
export function useIsOn(match: { thing?: string; key?: string }) {
  return usePlayer((s) => { const x = s.list[s.at]; return !x || !(match.thing ? x.thingId === match.thing : x.key === match.key) ? 'off' : s.playing ? 'on' : 'paused'; });
}
export const useAuthor = (id: string | undefined) => useRow('profiles', { id }).data ?? null;

// ---------- Свой звук в приложение ----------

export interface PickedSound extends Measured { file: Picked }
const PLAYS = ['mp3', 'm4a', 'aac', 'wav', 'flac', 'mp4'];
/** Выбрать звук с телефона. null: передумал. */
export async function pickSound(): Promise<PickedSound | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: 'audio/*', copyToCacheDirectory: true, base64: false }); if (r.canceled) return null;
  const a = r.assets[0]; if ((a.size ?? 0) > LIMITS.upload) throw new DbError('too_big');
  // Ogg и Opus айфон не играет, поэтому берём только то, что услышат все.
  if (!PLAYS.includes(/\.([a-z0-9]+)$/i.exec(a.name)?.[1].toLowerCase() ?? '')) throw new DbError('bad_sound');
  const m = await decode(a.uri).catch(() => ({ seconds: null, wave: null })); if (!m.seconds) throw new DbError('bad_sound');
  return { ...m, file: { uri: a.uri, name: a.name, type: a.mimeType, bytes: a.size } };
}
/** Положить звук в вещь новой версией. Вызывать после согласия «это моё, вместе с семплами». */
export async function soundFile(thing: string, s: PickedSound, label = ''): Promise<ThingFile> {
  const path = await files.put('things', s.file), had = await db.list('thing_files', { where: { thing_id: thing } });
  const meta: JsonValue = s.wave ? { wave: s.wave, own: true } : { own: true };
  try {
    const row = await db.insert('thing_files', { thing_id: thing, kind: 'audio', path, label, sort: Math.max(0, ...had.map((f) => f.sort)) + 1, seconds: s.seconds, bytes: s.file.bytes ?? null, meta });
    useChosen.setState({ [thing]: row.id }); return row;
  } catch (e) { await files.drop('things', path).catch(() => {}); throw e; }
}
export async function dropVersion(f: ThingFile) { await db.remove('thing_files', { id: f.id }); await files.drop('things', f.path).catch(() => {}); }
