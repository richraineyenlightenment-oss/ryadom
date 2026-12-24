// Человечки над дорожкой. Это отклики (replies), у которых в anchor есть файл и секунда. Сам список показывает направление «Отклики».
import { View } from 'react-native';
import { useAct, useRows } from '@/core/data/query';
import { useWaiting } from '@/core/data/sending';
import { useMe } from '@/core/data/who';
import type { Row } from '@/core/db/types';
import { Buddy, Press, useWorld, type Thing, type ThingFile } from '@/core/ui';
import { clock } from './player';
import { playSpan } from './tracks';
import { useT } from './words';

type Reply = Row<'replies'>;
interface Note { reply: Reply; t: number; to?: number }
const place = (r: Reply) => { const a = r.anchor as { file?: string; t?: number; to?: number } | null; return a && typeof a.t === 'number' && Number.isFinite(a.t) ? { file: a.file, t: a.t, to: typeof a.to === 'number' ? a.to : undefined } : null; };

export function useNotes(thing: string, file: string | undefined): Note[] {
  const me = useMe(), sent = useRows('replies', { where: { thing_id: thing }, order: [['created_at', 'asc']] }, { enabled: !!me, live: true }).data ?? [], waiting = useWaiting('replies', { thing_id: thing });
  const rows = [...sent, ...waiting.map((w) => w.row).filter((r) => !sent.some((x) => x.id === r.id))];
  return rows.flatMap((reply) => { const p = place(reply); return p && p.file === file ? [{ reply, t: p.t, to: p.to }] : []; }).sort((x, y) => x.t - y.t);
}

/** Человечки над дорожкой на своих секундах. */
export function Dots({ thing, file, duration, width }: { thing: Thing; file: ThingFile; duration: number; width: number }) {
  const notes = useNotes(thing.id, file.id), go = useAct((n: Note) => playSpan(thing, file, n.t, n.to));
  if (!duration) return null;
  return <>{notes.map((n) => <Dot key={n.reply.id} note={n} left={Math.min(width - 11, Math.max(11, (n.t / duration) * width))} onPress={() => go.run(n)} />)}</>;
}
function Dot({ note, left, onPress }: { note: Note; left: number; onPress: () => void }) {
  const tr = useT(), world = useWorld(note.reply.author_id);
  return <View style={{ position: 'absolute', left: left - 11, top: -8 }}><Press label={`${tr.from(clock(note.t))}. ${note.reply.body}`} hitSlop={12} onPress={onPress} style={{ width: 22, height: 22 }}><Buddy color={world.edge} size={22} /></Press></View>;
}

