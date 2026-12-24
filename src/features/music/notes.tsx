// Пометки на секундах. Это обычные ответы (replies), у которых в anchor есть файл и секунда.
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { db } from '@/core/data/client';
import { useAct, useProfile, useRow, useRows } from '@/core/data/query';
import { outbox, useWaiting } from '@/core/data/sending';
import { useMe } from '@/core/data/who';
import type { Row } from '@/core/db/types';
import { useTheme } from '@/core/design/theme';
import type { Slots } from '@/core/slots';
import { Buddy, Clear, Field, Gel, Glass, Icon, Press, T, useWorld, type Thing, type ThingFile } from '@/core/ui';
import { clock, seek, usePlayer } from './player';
import { playThing, useIsOn, useVersion } from './tracks';
import { useT } from './words';

type Reply = Row<'replies'>;
interface Note { reply: Reply; t: number; state?: 'waiting' | 'failed' }
const place = (r: Reply) => { const a = r.anchor as { file?: string; t?: number } | null; return a && typeof a.t === 'number' && Number.isFinite(a.t) ? { file: a.file, t: a.t } : null; };
/** Ответ стоит на секунде: его показывает музыка, а не общий список. */
export const isSoundNote = (r: Reply) => !!place(r);

export function useNotes(thing: string, file: string | undefined): Note[] {
  const me = useMe(), sent = useRows('replies', { where: { thing_id: thing }, order: [['created_at', 'asc']] }, { enabled: !!me, live: true }).data ?? [], waiting = useWaiting('replies', { thing_id: thing });
  const rows: { reply: Reply; state?: Note['state'] }[] = [...sent.map((reply) => ({ reply })), ...waiting.filter((w) => !sent.some((r) => r.id === w.row.id)).map((w) => ({ reply: w.row, state: w.error ? ('failed' as const) : ('waiting' as const) }))];
  return rows.flatMap((x) => { const p = place(x.reply); return p && p.file === file ? [{ ...x, t: p.t }] : []; }).sort((a, b) => a.t - b.t);
}
const goTo = (thing: string, on: boolean, t: number) => { if (on && usePlayer.getState().playing) seek(t); else void playThing(thing, Math.max(0.01, t)); };

/** Человечки над дорожкой на своих секундах. */
export function Dots({ thing, file, duration, width }: { thing: Thing; file: ThingFile; duration: number; width: number }) {
  const notes = useNotes(thing.id, file.id), on = useIsOn({ thing: thing.id }) !== 'off';
  if (!duration) return null;
  return <>{notes.map((n) => <Dot key={n.reply.id} note={n} left={Math.min(width - 11, Math.max(11, (n.t / duration) * width))} onPress={() => goTo(thing.id, on, n.t)} />)}</>;
}
function Dot({ note, left, onPress }: { note: Note; left: number; onPress: () => void }) {
  const tr = useT(), world = useWorld(note.reply.author_id);
  return <View style={{ position: 'absolute', left: left - 11, top: -8 }}><Press label={`${tr.from(clock(note.t))}. ${note.reply.body}`} hitSlop={12} onPress={onPress} style={{ width: 22, height: 22 }}><Buddy color={world.edge} size={22} /></Press></View>;
}

export function Notes({ thing, files }: Slots['thing.sections']) {
  const tr = useT(), { file } = useVersion(thing.id, files), notes = useNotes(thing.id, file?.id), profile = useProfile(), on = useIsOn({ thing: thing.id }) !== 'off', time = usePlayer((s) => (on ? Math.floor(s.time) : 0)), [at, setAt] = useState<number | null>(null);
  const may = profile?.status === 'member';
  if (!file || !profile || (!may && !notes.length)) return null;
  return (
    <Glass style={{ gap: 12 }}>
      <T look="title">{tr.notes}</T>
      {notes.length ? notes.map((n) => <NoteLine key={n.reply.id} note={n} thing={thing} on={on} near={on && time >= Math.floor(n.t) && time < n.t + 4} />) : <T look="soft">{tr.noNotes}</T>}
      {!may ? null : at === null ? <Clear title={tr.mark(clock(time))} icon="edit" onPress={() => setAt(on ? usePlayer.getState().time : 0)} /> : <Compose key={at} at={at} thing={thing} file={file} onClose={() => setAt(null)} />}
    </Glass>
  );
}
function Compose({ at, thing, file, onClose }: { at: number; thing: Thing; file: ThingFile; onClose: () => void }) {
  const tr = useT(), [body, setBody] = useState(''), send = useAct(() => outbox.send('replies', { thing_id: thing.id, body: body.trim(), anchor: { file: file.id, t: Math.round(at * 10) / 10 } }), onClose);
  return <View style={{ gap: 8 }}><Field label={tr.markLabel(clock(at))} value={body} onChangeText={setBody} multiline maxLength={1000} autoFocus /><View style={{ flexDirection: 'row', gap: 8 }}><Clear title={tr.cancel} onPress={onClose} style={{ flex: 1 }} /><Gel title={tr.send} disabled={!body.trim()} busy={send.busy} onPress={() => send.run()} style={{ flex: 1 }} /></View></View>;
}
function NoteLine({ note: { reply, t: sec, state }, thing, on, near }: { note: Note; thing: Thing; on: boolean; near: boolean }) {
  const t = useTheme(), tr = useT(), me = useMe(), who = useRow('profiles', { id: reply.author_id }).data, world = useWorld(reply.author_id), owner = me === thing.author_id, own = me === reply.author_id;
  const helped = useAct(() => db.update('replies', { id: reply.id }, { helped: !reply.helped })), drop = useAct(() => (state ? outbox.drop(reply.id) : db.remove('replies', { id: reply.id })));
  const small = (title: string, onPress: () => void, busy: boolean, active = false) => <Press onPress={onPress} disabled={busy} label={title} aria-pressed={active} style={{ minHeight: 46, justifyContent: 'center', paddingRight: 14, flexDirection: 'row', alignItems: 'center', gap: 5 }}>{active ? <Icon name="check" size={16} /> : null}<T look="bold" size={14} color={active ? t.ink : t.soft}>{title}</T></Press>;
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <Press label={tr.from(clock(sec))} onPress={() => goTo(thing.id, on, sec)} style={{ minWidth: 56, minHeight: 46, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center', borderRadius: Math.min(16, t.radius), backgroundColor: near ? t.gel : t.field, borderWidth: 1, borderColor: near ? t.gel : t.line }}><T look="bold" color={near ? t.onGel : t.ink}>{clock(sec)}</T></Press>
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Buddy color={world.edge} size={20} /><T look="bold" size={14}>{who?.name ?? ''}</T>{reply.helped && !owner ? <T look="small">{tr.helped}</T> : null}{state === 'waiting' ? <T look="small">{tr.waiting}</T> : null}</View>
        <T>{reply.body}</T>
        <View style={{ flexDirection: 'row' }}>{state === 'failed' ? small(tr.failed, () => void outbox.retry(reply.id), false) : null}{owner && !own && !state ? small(tr.helped, () => helped.run(), helped.busy, reply.helped) : null}{owner || own ? small(tr.remove, () => drop.run(), drop.busy) : null}{own ? null : small(tr.report, () => router.push(`/report?kind=reply&id=${reply.id}`), false)}</View>
      </View>
    </View>
  );
}
