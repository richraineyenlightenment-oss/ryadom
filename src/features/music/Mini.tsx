import { LinearGradient } from 'expo-linear-gradient';
import { router, usePathname, useSegments } from 'expo-router';
import { useEffect, useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useRow } from '@/core/data/query';
import { InWorld, useMood, useTheme } from '@/core/design/theme';
import { SIZE } from '@/core/design/tokens';
import { IconButton, Press, T, ThingArt, useDock, useInsets, useWorld } from '@/core/ui';
import { stop, toggle, usePlayer, useTrack, type Track } from './player';
import { Cover, OpenIn } from './song';
import { useT } from './words';

const HIGH = 66;
export function TrackArt({ track, size }: { track: Track; size: number }) {
  const thing = useRow('things', { id: track.thingId }).data;
  return thing ? <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}><ThingArt thing={thing} width={size} max={size} /></View> : <Cover uri={track.song?.cover} size={size} />;
}
/** Мини-плеер: лежит поверх всех экранов, пока что-то играет. */
export function Mini() {
  const track = useTrack(), path = usePathname(), tabs = (useSegments() as string[])[0] === '(tabs)', world = useWorld(track?.authorId), immune = useMood((s) => s.immune), [typing, setTyping] = useState(false);
  useEffect(() => { const a = Keyboard.addListener('keyboardDidShow', () => setTyping(true)), b = Keyboard.addListener('keyboardDidHide', () => setTyping(false)); return () => { a.remove(); b.remove(); }; }, []);
  const shown = !!track && !typing && path !== '/listen' && path !== '/enter', high = HIGH + (track?.song ? 58 : 0);
  // Кнопка «плюс» выступает над панелью, поэтому во вкладках поднимаемся чуть выше неё.
  const lift = tabs ? 18 : 0;
  useEffect(() => { useDock.setState({ height: shown ? high + 10 + lift : 0 }); }, [shown, high, lift]);
  if (!shown) return null;
  const bar = <Bar track={track} high={high} bottom={(tabs ? SIZE.tabs + lift : 10)} />;
  return track.authorId && !immune ? <InWorld world={world} level={0.5}>{bar}</InWorld> : bar;
}
function Bar({ track, high, bottom }: { track: Track; high: number; bottom: number }) {
  const t = useTheme(), tr = useT(), ins = useInsets(), playing = usePlayer((s) => s.playing);
  return (
    <Animated.View entering={t.calm ? undefined : FadeInDown} exiting={t.calm ? undefined : FadeOutDown} style={{ position: 'absolute', left: 10, right: 10, bottom: bottom + ins.bottom, height: high }}>
      <View style={{ flex: 1, borderRadius: Math.min(22, t.radius), overflow: 'hidden', backgroundColor: t.dark ? '#0b0e14' : '#ffffff', boxShadow: t.edge }}>
        <LinearGradient colors={t.panel} style={StyleSheet.absoluteFill} />
        <View style={{ height: HIGH, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, gap: 4 }}>
          <View style={{ flex: 1 }}><Press label={`${tr.open}. ${track.title}, ${track.by}`} onPress={() => router.push('/listen')} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56 }}><TrackArt track={track} size={46} /><View style={{ flex: 1 }}><T look="lead" numberOfLines={1}>{track.title}</T><T look="small" numberOfLines={1}>{track.by}</T></View></Press></View>
          <IconButton name={playing ? 'pause' : 'play'} label={playing ? tr.pause : tr.play} onPress={toggle} /><IconButton name="close" label={tr.close} onPress={stop} />
        </View>
        {track.song ? <View style={{ paddingHorizontal: 10 }}><OpenIn url={track.song.url} /></View> : null}
        <Progress />
      </View>
    </Animated.View>
  );
}
function Progress() {
  const t = useTheme(), part = usePlayer((s) => (s.duration > 0 ? Math.min(1, s.time / s.duration) : 0));
  return <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, backgroundColor: t.line }}><View style={{ width: `${part * 100}%`, height: 3, backgroundColor: t.gel }} /></View>;
}
