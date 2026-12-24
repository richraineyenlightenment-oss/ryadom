// Воздух: фон всего приложения. Запотевшее стекло, за которым чей-то свет. Дымку красят люди: по одному мягкому пятну от каждого, у кого сегодня вышла вещь.
// Когда на экран выходит чей-то мир, дымка сама собирается в его цвета, поэтому шва между приложением и миром нет.
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useIsFocused } from 'expo-router';
import { useEffect, useId, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import { ASSETS } from '../data/assets.gen';
import { useRows } from '../data/query';
import { airy, airOf, spread } from '../design/air';
import { mix } from '../design/worlds';
import { useMood, useTheme } from '../design/theme';
import { CLIP } from '../design/tokens';

/** Где висят пятна: доли ширины и высоты, размер в долях ширины. Соседние по списку не стоят рядом, и все одного веса. */
const SEATS = [[0.05, 0.1, 1.5], [0.98, 0.34, 1.5], [0.08, 0.6, 1.5], [0.92, 0.84, 1.5], [0.95, 0.02, 1.3], [0.2, 0.98, 1.4]] as const;

/** Цвета дня: люди, чьи вещи вышли последними. Каждый один раз, сколько бы вещей у него ни было. */
function useDay(on: boolean) {
  const things = useRows('things', { where: { state: 'live' }, order: [['live_at', 'desc']], limit: 40 }, { enabled: on }).data, ids = useMemo(() => [...new Set(things?.map((x) => x.author_id))].slice(0, 6).sort(), [things]);
  const worlds = useRows('worlds', { where: { id: { in: ids } } }, { enabled: on && ids.length > 0 }).data;
  return useMemo(() => spread(airOf(ids.flatMap((id) => worlds?.find((w) => w.id === id) ?? []))), [ids, worlds]);
}
/** colors: от одного до шести цветов, поровну. Пусто: цвета дня, а когда на экране чей-то мир, цвета его автора. move={false}: облака стоят, для соседних страниц ленты. drops={false}: без капель, для экрана, где стекло уже есть. */
export function Air({ colors, move = true, drops = true }: { colors?: readonly string[]; move?: boolean; drops?: boolean }) {
  const t = useTheme(), world = useMood((s) => s.world), here = useIsFocused(), day = useDay(!colors), guest = here && world && t.loud > 0 && (t.parts.has('spot') || t.parts.has('back')) ? airOf([world], true) : null;
  const list = (colors ?? guest ?? day).slice(0, 6).map((c) => airy(c, t.id)), key = `${t.id}${list.join()}`, still = t.calm || !here || !move, /** Чей-то цвет нарочно: чужой мир, вход. Обычный экран это чистая тема и слабый отсвет дня. */ thick = !!colors || !!guest;
  const base = t.back;
  return (
    <View pointerEvents="none" accessible={false} aria-hidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, { ...CLIP, backgroundColor: base }]}>
      <Animated.View key={key + thick} entering={t.calm ? undefined : FadeIn.duration(900)} exiting={t.calm ? undefined : FadeOut.duration(900)} style={[StyleSheet.absoluteFill, { backgroundColor: base }]}>
        {SEATS.map(([x, y, size], i) => <Cloud key={i} x={x} y={y} size={size} color={list[i % list.length]} ms={19000 + i * 4100} way={i % 2 ? -1 : 1} still={still} faint={thick ? 1 : t.dark ? 0.34 : 0.3} />)}
        {t.dark || !thick ? null : <Cloud x={0.5} y={0.42} size={1.1} color="#ffffff" ms={27000} way={1} still={still} soft />}
      </Animated.View>
      {drops && thick ? <Image source={ASSETS['posters/glass']} accessible={false} contentFit="cover" style={[StyleSheet.absoluteFill, { opacity: t.dark ? 0.5 : 0.9 }]} /> : null}
    </View>
  );
}
function Cloud({ x, y, size, color, ms, way, still, soft, faint = 1 }: { faint?: number; x: number; y: number; size: number; color: string; ms: number; way: number; still: boolean; soft?: boolean }) {
  const id = useId().replace(/\W/g, ''), t = useSharedValue(0);
  useEffect(() => { t.value = still ? t.value : withRepeat(withTiming(1, { duration: ms, easing: Easing.inOut(Easing.ease) }), -1, true); }, [still, ms, t]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: way * t.value * 60 }, { translateY: -way * t.value * 44 }, { scale: 1 + t.value * 0.14 }] }));
  return (
    <Animated.View style={[{ opacity: faint, position: 'absolute', left: `${(x - size / 2) * 100}%`, top: `${y * 100}%`, width: `${size * 100}%`, aspectRatio: 1 }, style]}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100" style={{ transform: [{ translateY: '-50%' }] }}><Defs><RadialGradient id={id} cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor={color} stopOpacity={soft ? 0.5 : 0.95} /><Stop offset=".45" stopColor={color} stopOpacity={soft ? 0.25 : 0.6} /><Stop offset="1" stopColor={color} stopOpacity={0} /></RadialGradient></Defs><Ellipse cx="50" cy="50" rx="50" ry="50" fill={`url(#${id})`} /></Svg>
    </Animated.View>
  );
}
/** Тот же воздух для маленького места: плитка, превью. Не двигается. */
export function Puff({ colors }: { colors: readonly [string, string] }) {
  const { id } = useTheme(); return <LinearGradient colors={[airy(colors[0], id), airy(colors[1], id)]} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={StyleSheet.absoluteFill} />;
}
