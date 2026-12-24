// Вкладка «Музыка»: всё, что люди сделали звуком, в одном месте. Нажал на строку, и играет. Дальше идёт следующая.
import { router } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';
import { useAct, useProfile, useRows } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import type { Row } from '@/core/db/types';
import { airOf } from '@/core/design/air';
import { Clear, Empty, Failed, Gel, Glass, Icon, IconButton, Loading, Press, Rule, Screen, T, useThingFiles, useWorld, type Thing } from '@/core/ui';
import { TrackArt } from './Mini';
import { clock, play, toggle, usePlayer, useTrack } from './player';
import { Song } from './song';
import { toTrack, tracksOf, useAuthor, useIsOn, useVersion } from './tracks';
import { inTurn } from './turn';
import { useT } from './words';

const MANY = 40;

export function Music() {
  const tr = useT(), me = useMe(), member = useProfile()?.status === 'member', files = useRows('thing_files', { where: { kind: 'audio' }, order: [['created_at', 'desc']], limit: 200 }), ids = useMemo(() => [...new Set(files.data?.map((f) => f.thing_id))], [files.data]);
  const q = useRows('things', { where: { id: { in: ids }, state: 'live' }, order: [['live_at', 'desc']], limit: MANY }, { enabled: ids.length > 0 }), list = useMemo(() => inTurn(q.data ?? []), [q.data]);
  const songs = useRows('songs', { order: [['created_at', 'desc']], limit: 30 }).data?.filter((s) => s.owner_id !== me) ?? [], wait = files.isPending || (ids.length > 0 && q.isPending), lost = (files.isError && !files.data) || (q.isError && !q.data);
  // Включаем с нажатой строки, остальные встают в очередь за ней.
  const from = useAct(async (id: string) => { const s = usePlayer.getState(); if (s.list[s.at]?.thingId === id) return toggle(); const all = await tracksOf(list), at = all.findIndex((x) => x.thingId === id); if (at >= 0) play(all, at); });
  // Пока играет, воздух берёт цвета автора трека.
  const track = useTrack(), world = useWorld(track?.authorId), air = useMemo(() => (track?.authorId ? airOf([world], true) : undefined), [track?.authorId, world]);
  return (
    <Screen title={tr.music} air={air} tab>
      {lost ? <Failed onPress={() => { void files.refetch(); void q.refetch(); }} /> : wait ? <Loading /> : list.length ? <>
        <Gel title={tr.all} icon="play" busy={from.busy} onPress={() => from.run(list[0].id)} />
        <Glass style={{ paddingVertical: 8 }}>{list.map((x, i) => <View key={x.id}>{i ? <Rule /> : null}<Sound thing={x} onPlay={() => from.run(x.id)} /></View>)}</Glass>
      </> : <Empty title={tr.noMusic} text={tr.noMusicText} />}
      <Clear title={tr.putSound} icon="plus" onPress={() => router.push(member ? '/make?kind=sound' : '/bring')} />
      {songs.length ? <><Glass style={{ gap: 4 }}><T look="title">{tr.loved}</T><T look="soft">{tr.lovedText}</T></Glass>{songs.map((s) => <Loved key={s.id} song={s} />)}</> : null}
    </Screen>
  );
}
function Sound({ thing, onPlay }: { thing: Thing; onPlay: () => void }) {
  const tr = useT(), author = useAuthor(thing.author_id), { file } = useVersion(thing.id, useThingFiles(thing.id)), state = useIsOn({ thing: thing.id }); if (!file) return null;
  const by = author?.name ?? '', on = state === 'on';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ flex: 1 }}><Press label={`${on ? tr.pause : tr.play}. ${thing.title}, ${by}`} onPress={onPlay} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 84 }}>
        <TrackArt track={toTrack(thing, file, by)} size={68} />
        <View style={{ flex: 1 }}><T look="lead" numberOfLines={1}>{thing.title}</T><T look="soft" numberOfLines={1}>{[by, thing.craft, file.seconds ? clock(file.seconds) : ''].filter(Boolean).join(', ')}</T></View>
        <Icon name={on ? 'pause' : 'play'} size={28} />
      </Press></View>
      <IconButton name="next" size={46} label={`${tr.toThing}. ${thing.title}`} onPress={() => router.push(`/thing/${thing.id}`)} />
    </View>
  );
}
function Loved({ song }: { song: Row<'songs'> }) { const who = useAuthor(song.owner_id); return <View style={{ gap: 6 }}>{who ? <Press label={who.name} onPress={() => router.push(`/world/${who.handle}`)} style={{ paddingHorizontal: 6, minHeight: 30, justifyContent: 'center' }}><T look="bold">{who.name}</T></Press> : null}<Song song={song} /></View>; }
