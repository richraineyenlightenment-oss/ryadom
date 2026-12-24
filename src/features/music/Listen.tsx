import { router } from 'expo-router';
import { View } from 'react-native';
import { useRow } from '@/core/data/query';
import { useInfect } from '@/core/design/theme';
import { Buddy, Clear, Empty, Glass, IconButton, Line, Press, Screen, T, useThingFiles, useWidth, useWorld } from '@/core/ui';
import { TrackArt } from './Mini';
import { Responses } from '@/features/responses';
import { clock, jumpTo, seek, setRepeat, skip, toggle, usePlayer, useTrack, type Track } from './player';
import { OpenIn } from './song';
import { PlayButton, ThingWave } from './sound';
import { useAuthor, useVersion } from './tracks';
import { Wave } from './wave';
import { useT } from './words';

/** Большой плеер. Экран берёт мир автора трека. */
export function Listen() {
  const tr = useT(), track = useTrack(), width = useWidth(), world = useWorld(track?.authorId), author = useAuthor(track?.authorId), { playing, repeat, list, at } = usePlayer();
  const thing = useRow('things', { id: track?.thingId }).data, files = useThingFiles(track?.thingId), { file } = useVersion(track?.thingId ?? '', files);
  useInfect(track?.authorId ? world : null, 0.5);
  if (!track) return <Screen back title={tr.title}><Empty title={tr.silent} text={tr.silentText} /></Screen>;
  const next = list.slice(at + 1);
  return (
    <Screen back poster={thing?.poster}>
      <View style={{ minHeight: width * 0.7, alignItems: 'center', justifyContent: 'center', paddingVertical: 8 }}><TrackArt track={track} size={Math.min(330, width * 0.7)} /></View>
      <Glass style={{ gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1 }}><T look="face" numberOfLines={2}>{track.title}</T>
            <Press label={track.by} disabled={!author} onPress={() => author && router.push(`/world/${author.handle}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 46 }}>{author ? <Buddy color={world.edge} size={26} /> : null}<T look="bold">{track.by}</T>{track.label && list.length ? <T look="small">{track.label}</T> : null}</Press></View>
          {track.song ? null : <IconButton name="repeat" label={tr.repeat} on={repeat} onPress={() => setRepeat(!repeat)} />}
        </View>
        {thing && file ? <ThingWave thing={thing} file={file} height={72} dots /> : <Plain track={track} />}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 26 }}>
          <IconButton name="prior" size={56} label={tr.prior} onPress={() => skip(-1)} /><PlayButton state={playing ? 'on' : 'paused'} size={78} label={track.title} onPress={toggle} /><IconButton name="skip" size={56} label={tr.next} disabled={!next.length} onPress={() => skip(1)} />
        </View>
        {track.song ? <><OpenIn url={track.song.url} /><T look="small">{tr.excerpt}</T></> : thing ? <Clear title={tr.toThing} onPress={() => router.push(`/thing/${thing.id}`)} /> : null}
      </Glass>
      {thing?.state === 'live' ? <Responses key={thing.id} thing={thing} files={files} /> : null}
      {next.length ? <Glass style={{ gap: 4 }}><T look="title">{tr.queue}</T>{next.map((x, i) => <Line key={x.key} title={x.title} text={[x.by, x.seconds ? clock(x.seconds) : ''].filter(Boolean).join(', ')} left={<TrackArt track={x} size={44} />} onPress={() => jumpTo(at + 1 + i)} />)}</Glass> : null}
    </Screen>
  );
}
function Plain({ track }: { track: Track }) {
  const tr = useT(), { time, duration } = usePlayer();
  return <View><Wave wave={track.wave} time={time} duration={duration} label={`${tr.track}. ${track.title}`} onSeek={seek} /><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T look="small">{clock(time)}</T><T look="small">{duration ? clock(duration) : ''}</T></View></View>;
}
