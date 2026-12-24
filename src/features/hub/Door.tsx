// Кнопка направления это окно в него. В «Смотреть» выглядывает свежая работа, в «Слушать» стоит волна настоящего трека, в «Делать» начат контур, в «Вместе» двое тянутся друг к другу.
// В покое окно прикрыто. Навёл, коснулся или его назвало слово сверху: приоткрылось. Нажал: растянулось в экран.
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, View, useWindowDimensions, type HostInstance } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useRow, useRows } from '@/core/data/query';
import { useTheme } from '@/core/design/theme';
import { alpha } from '@/core/design/worlds';
import { useLang, words } from '@/core/i18n';
import type { Way } from '@/core/places';
import { Buddy, T, ThingArt, openWindow, useWorld } from '@/core/ui';
import { usePlayer, useTrack } from '@/features/music/player';
import { audioOf, waveOf } from '@/features/music/tracks';

const useT = words({ uk: { start: 'Почни своє', now: 'Грає' }, ru: { start: 'Начни своё', now: 'Играет' } });
const Line = Animated.createAnimatedComponent(Path);
type Open = SharedValue<number>;
interface Seen { art: (o: Open) => React.ReactNode; /** Что там прямо сейчас. */ now: string }

export function Door({ way, lit }: { way: Way; /** Слово сверху сейчас называет это направление. */ lit: boolean }) {
  const V = { see: See, listen: Listen, make: Make, together: Together }[way.id]; return <V>{(seen) => <Frame way={way} lit={lit} {...seen} />}</V>;
}
type Give = { children: (s: Seen) => React.ReactNode };

function Frame({ way, lit, art, now }: { way: Way; lit: boolean } & Seen) {
  const c = useTheme(), lang = useLang((s) => s.lang), high = useWindowDimensions().height < 700 ? 76 : 94, box = useRef<HostInstance>(null), [near, setNear] = useState(false), o = useSharedValue(0), full = useSharedValue(1), aim = near ? 1 : lit ? 0.6 : 0;
  useEffect(() => { o.value = c.calm ? aim : withSpring(aim, { damping: 15, stiffness: 170 }); }, [aim, c.calm, o]);
  const go = () => box.current?.measureInWindow((x, y, w, h) => { setNear(false); openWindow({ x: x - left(w), y, w, h }, <>{art(full)}</>, () => router.navigate(`/to/${way.id}`)); }), W = useWindowDimensions().width, left = (_: number) => Math.max(0, (W - 500) / 2);
  const edge = useAnimatedStyle(() => ({ transform: [{ translateY: -4 * o.value }], borderWidth: 1.5 + o.value })), text = useAnimatedStyle(() => ({ opacity: 1 - 0.3 * o.value }));
  return (
    <View ref={box} collapsable={false} style={{ flex: 1, height: high }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${way[lang]}. ${way.line[lang]}`} onPress={go} onHoverIn={() => setNear(true)} onHoverOut={() => setNear(false)} onPressIn={() => setNear(true)} onPressOut={() => setNear(false)} onFocus={() => setNear(true)} onBlur={() => setNear(false)} style={{ flex: 1 }}>
        <Animated.View style={[{ flex: 1, overflow: 'hidden', borderRadius: 14, borderColor: near || lit ? c.ink : alpha(c.ink, 0.42), backgroundColor: c.back }, edge]}>
          <View pointerEvents="none" style={{ position: 'absolute', inset: 0 }}>{art(o)}</View>
          <View pointerEvents="none" style={{ position: 'absolute', left: 12, right: 12, top: 9 }}><T look="bold" style={{ fontSize: 17, lineHeight: 22 }}>{way[lang]}</T></View>
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 12, bottom: 8, width: '42%' }, text]}><T numberOfLines={2} color={c.soft} style={{ fontSize: 13, lineHeight: 16 }}>{now}</T></Animated.View>
        </Animated.View>
      </Pressable>
    </View>
  );
}
/** Свежая работа выглядывает из-за края и поднимается. */
function See({ children }: Give) {
  const thing = useRows('things', { where: { state: 'live' }, order: [['live_at', 'desc']], limit: 12 }).data?.find((x) => x.kind === 'work');
  return children({ now: thing?.title ?? '', art: (o) => (thing ? <Peek o={o}><ThingArt thing={thing} width={74} max={86} /></Peek> : null) });
}
function Peek({ o, children }: { o: Open; children: React.ReactNode }) {
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: 30 * (1 - o.value) }, { rotate: `${10 - 14 * o.value}deg` }, { scale: 1 + 0.08 * o.value }] }));
  return <Animated.View style={[{ position: 'absolute', right: 10, top: 6, width: 78, alignItems: 'center' }, style]}>{children}</Animated.View>;
}
/** Волна того, что играет, а если тихо, то последнего трека. */
function Listen({ children }: Give) {
  const t = useT(), track = useTrack(), playing = usePlayer((s) => s.playing), last = useRows('things', { where: { state: 'live', kind: 'sound' }, order: [['live_at', 'desc']], limit: 1 }).data?.[0], files = useRows('thing_files', { where: { thing_id: last?.id } }, { enabled: !!last }).data ?? [], file = audioOf(files)[0], wave = (track?.wave?.length ? track.wave : file ? waveOf(file) : null) ?? [];
  const bars = Array.from({ length: 9 }, (_, i) => (wave.length ? wave[Math.floor((i / 9) * wave.length)] / 100 : 0.15));
  return children({ now: track ? (playing ? `${t.now}: ${track.title}` : track.title) : (last?.title ?? ''), art: (o) => <View style={{ position: 'absolute', right: 12, top: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: 3 }}>{bars.map((v, i) => <Bar key={i} v={v} i={i} o={o} />)}</View> });
}
function Bar({ v, i, o }: { v: number; i: number; o: Open }) {
  const c = useTheme(), style = useAnimatedStyle(() => ({ transform: [{ scaleY: 0.22 + 0.78 * Math.max(0, Math.min(1, o.value * 1.7 - i * 0.05)) }] }));
  return <Animated.View style={[{ width: 3.5, borderRadius: 2, height: 10 + 58 * v, backgroundColor: i % 4 === 1 ? '#ff2b9d' : c.ink }, style]} />;
}
/** Контур начат и брошен на середине: окно открылось, и его дорисовывают. */
const SHAPE = 'M14 60C4 40 14 14 38 10 60 6 76 22 70 40 66 54 50 50 46 60 42 72 22 74 14 60z', LONG = 210;
function Make({ children }: Give) { const t = useT(); return children({ now: t.start, art: (o) => <Drawing o={o} /> }); }
function Drawing({ o }: { o: Open }) {
  const c = useTheme(), line = useAnimatedProps(() => ({ strokeDashoffset: LONG * 0.62 * (1 - o.value) })), fill = useAnimatedProps(() => ({ fillOpacity: Math.max(0, o.value * 1.6 - 0.6) }));
  return <View style={{ position: 'absolute', right: 8, top: 4 }}><Svg width={84} height={84} viewBox="0 0 84 84"><Path d={SHAPE} fill="none" stroke={c.soft} strokeWidth={1.5} strokeDasharray={[2, 6]} /><Line d={SHAPE} fill="#ffd400" stroke="none" animatedProps={fill} /><Line d={SHAPE} fill="none" stroke={c.ink} strokeWidth={3.5} strokeLinecap="round" strokeDasharray={[LONG, LONG]} animatedProps={line} /></Svg></View>;
}
/** Двое из тех, чьи работы сейчас в приложении. Окно открылось, и они касаются. */
function Together({ children }: Give) {
  const all = useRows('things', { where: { state: 'live' }, order: [['live_at', 'desc']], limit: 20 }).data ?? [], [a, b] = [...new Set(all.map((x) => x.author_id))].slice(0, 2), pa = useRow('profiles', { id: a }).data, pb = useRow('profiles', { id: b }).data, wa = useWorld(a), wb = useWorld(b);
  return children({ now: [pa?.name, pb?.name].filter(Boolean).join(', '), art: (o) => <View style={{ position: 'absolute', right: 6, bottom: -4, width: 96, height: 60 }}><Lean o={o} side={-1}><Buddy color={wa.edge} size={50} /></Lean><Lean o={o} side={1}><Buddy color={wb.edge} size={50} /></Lean></View> });
}
function Lean({ o, side, children }: { o: Open; side: 1 | -1; children: React.ReactNode }) {
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: side * (24 - 9 * o.value) }, { translateY: 14 * (1 - o.value) }, { rotate: `${-side * 9 * o.value}deg` }] }));
  return <Animated.View style={[{ position: 'absolute', left: 23, bottom: 0 }, style]}>{children}</Animated.View>;
}
