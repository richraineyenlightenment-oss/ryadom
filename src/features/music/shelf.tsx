// Полка музыки: в чужом мире и в «Я». Свои треки целиком, чужие песни карточками.
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useAct, useRow, useRows } from '@/core/data/query';
import type { Slots } from '@/core/slots';
import { Clear, Glass, Line, T, useThingFiles, type Thing } from '@/core/ui';
import { clock, play } from './player';
import { AddSong, Song } from './song';
import { PlayButton } from './sound';
import { playThing, tracksOf, useAuthor, useIsOn, useVersion } from './tracks';
import { useT } from './words';

function SoundLine({ thing, note, by }: { thing: Thing; note?: string; by?: boolean }) {
  const { file } = useVersion(thing.id, useThingFiles(thing.id)), state = useIsOn({ thing: thing.id }), go = useAct(() => playThing(thing.id)), author = useAuthor(by ? thing.author_id : undefined);
  if (!file) return null;
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><PlayButton state={state} size={48} label={thing.title} busy={go.busy} onPress={() => go.run()} /><View style={{ flex: 1 }}><Line title={thing.title} text={[author?.name, note ?? thing.craft, file.seconds ? clock(file.seconds) : ''].filter(Boolean).join(', ')} onPress={() => router.push(`/thing/${thing.id}`)} /></View></View>;
}
/** Вещи, у которых правда есть звук, в том же порядке. */
function useSounds(things: Thing[]) {
  const files = useRows('thing_files', { where: { thing_id: { in: things.map((x) => x.id) }, kind: 'audio' } }, { enabled: things.length > 0 }).data ?? [], has = new Set(files.map((f) => f.thing_id));
  return things.filter((x) => has.has(x.id));
}
function Sounds({ title, things, first, by }: { title: string; things: Thing[]; first?: string | null; by?: boolean }) {
  const tr = useT(), list = [...things].sort((a, b) => Number(b.id === first) - Number(a.id === first)), row = useAct(async () => play(await tracksOf(list)));
  if (!list.length) return null;
  return <Glass style={{ gap: 6 }}><T look="title">{title}</T>{list.map((x) => <SoundLine key={x.id} thing={x} by={by} note={x.id === first ? tr.world : undefined} />)}{list.length > 1 ? <Clear title={tr.inRow} icon="play" busy={row.busy} onPress={() => row.run()} /> : null}</Glass>;
}
export function WorldMusic({ profile }: Slots['world.sections']) {
  const tr = useT(), things = useRows('things', { where: { author_id: profile.id, state: 'live' }, order: [['live_at', 'desc']] }).data ?? [], sounds = useSounds(things), world = useRow('worlds', { id: profile.id }).data;
  const songs = useRows('songs', { where: { owner_id: profile.id }, order: [['created_at', 'desc']] }).data ?? [];
  return <><Sounds title={tr.sounds} things={sounds} first={world?.sound_thing_id} />{songs.length ? <Head title={tr.songs} /> : null}{songs.map((s) => <Song key={s.id} song={s} />)}</>;
}
const Head = ({ title, text }: { title: string; text?: string }) => <Glass style={{ paddingVertical: 12 }}><T look="title">{title}</T>{text ? <T look="soft">{text}</T> : null}</Glass>;

export function MyMusic({ profile }: Slots['me.sections']) {
  const tr = useT(), [adding, setAdding] = useState(false), saves = useRows('saves', { where: { owner_id: profile.id }, order: [['created_at', 'desc']] }).data ?? [];
  const kept = useRows('things', { where: { id: { in: saves.map((s) => s.thing_id) } } }, { enabled: saves.length > 0 }).data ?? [], saved = useSounds(kept);
  const songs = useRows('songs', { where: { owner_id: profile.id }, order: [['created_at', 'desc']] }).data ?? [];
  return (
    <>
      <Sounds title={tr.saved} things={saved} by />
      <Glass style={{ gap: 10 }}><T look="title">{tr.songs}</T>{songs.length ? null : <T look="soft">{tr.songEmpty}</T>}{adding || profile.status !== 'member' ? null : <Clear title={tr.addSong} icon="plus" onPress={() => setAdding(true)} />}</Glass>
      {adding ? <AddSong onClose={() => setAdding(false)} /> : null}
      {songs.map((s) => <Song key={s.id} song={s} />)}
    </>
  );
}
