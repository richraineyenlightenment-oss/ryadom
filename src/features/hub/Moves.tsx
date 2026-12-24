// Четыре движения вокруг вещи. Глубже: развести пальцы, попадёшь в мир автора. Рядом: быстрый сдвиг вбок. Изнанка: потянуть нижний угол наискось. Поворот: повернуть двумя пальцами.
// У каждого движения есть кнопка внизу, поэтому жесты можно не знать.
import { router, useIsFocused, type Href } from 'expo-router';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { useRow, useRows } from '@/core/data/query';
import { useTheme } from '@/core/design/theme';
import { CLIP, SIZE } from '@/core/design/tokens';
import { words } from '@/core/i18n';
import { ALL, Alive, Icon, Press, T, passThrough, say, useInsets, useTurns, useWidth, useWorld, type IconName } from '@/core/ui';
import { useLink } from '@/features/feed/lens';
import { Inside } from './Inside';
import { useHub } from './state';
import { twist } from './turn';

const useT = words({
  uk: { deep: 'Глибше', deepLong: 'Глибше: у світ автора', side: 'Поруч', sideLong: 'Поруч: наступна річ', home: 'На головний', back: 'Виворіт', face: 'Лице', backLong: 'Виворіт: як це зроблено', faceLong: 'Повернути обличчям', turn: 'Поворот', by: (w: string) => `Поруч: ${w}`, now: { theme: 'за темою', color: 'за кольором', sound: 'за звуком', author: 'за автором' } as never as string, alone: 'Поруч поки нічого немає' },
  ru: { deep: 'Глубже', deepLong: 'Глубже: в мир автора', side: 'Рядом', sideLong: 'Рядом: следующая вещь', home: 'На главный', back: 'Изнанка', face: 'Лицо', backLong: 'Изнанка: как это сделано', faceLong: 'Повернуть лицом', turn: 'Поворот', by: (w: string) => `Рядом: ${w}`, now: { theme: 'по теме', color: 'по цвету', sound: 'по звуку', author: 'по автору' } as never as string, alone: 'Рядом пока ничего нет' },
});
const N = 6, IN = { duration: 260, easing: Easing.out(Easing.cubic) };

export function Moves({ id, children }: { id: string; children: ReactNode }) {
  const t = useT(), c = useTheme(), ins = useInsets(), W = useWidth(), H = useWindowDimensions().height, here = useIsFocused(), thing = useRow('things', { id }).data, author = useRow('profiles', { id: thing?.author_id }).data, world = useWorld(thing?.author_id), lens = useHub((s) => s.lens), kick = useHub((s) => s.kick), [back, setBack] = useState(false), [seen] = useState(() => new Set<string>()), turns = useTurns(1, here && !c.calm, 5200);
  const all = useRows('things', { where: { state: 'live' }, order: [['live_at', 'desc']], limit: 80 }).data, list = useMemo(() => (thing && all ? (all.some((x) => x.id === thing.id) ? all : [thing, ...all]) : []), [all, thing]), link = useLink(list, lens);
  const flip = useSharedValue(0), wipe = useSharedValue(0), spin = useSharedValue(0), [next, setNext] = useState<{ id: string; color: string; way: number } | null>(null);
  useEffect(() => { seen.add(id); setBack(false); flip.value = 0; }, [id, seen, flip]);

  const side = (way: 1 | -1) => {
    if (!thing || next) return; const at = list.findIndex((x) => x.id === thing.id), ring = [...list.slice(at + 1), ...list.slice(0, at)], turned = way > 0 ? ring : ring.reverse(), mine = link(thing), like = turned.filter((x) => link(x) === mine);
    // Сначала то, что связано и ещё не видел, потом всё остальное непросмотренное, потом по кругу.
    const to = like.find((x) => !seen.has(x.id)) ?? turned.find((x) => !seen.has(x.id)) ?? like[0] ?? turned[0]; if (!to) return say(t.alone);
    if (seen.size > list.length * 0.9) seen.clear(); const go = () => router.setParams({ id: to.id, reply: '' }); if (c.calm) return go();
    setNext({ id: to.id, color: world.a, way }); wipe.value = 0; wipe.value = withTiming(1, { duration: 430, easing: Easing.inOut(Easing.cubic) }, (ok) => { if (ok) runOnJS(land)(to.id); });
  };
  const land = (to: string) => { router.setParams({ id: to, reply: '' }); wipe.value = withDelay(90, withTiming(2, { duration: 430, easing: Easing.inOut(Easing.cubic) }, () => { runOnJS(setNext)(null); })); };
  const over = () => { if (c.calm) return setBack((v) => !v); flip.value = withTiming(1, IN, (ok) => { if (ok) runOnJS(other)(); }); }, other = () => { setBack((v) => !v); flip.value = -1; flip.value = withTiming(0, IN); };
  const turn = (by: 1 | -1 = 1) => { twist(by); if (!c.calm) { spin.value = 0; spin.value = withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) }); } say(t.by((t.now as never as Record<string, string>)[useHub.getState().lens])); };
  const deep = () => { if (!author) return; const ch = author.name.toLocaleUpperCase('uk')[0] ?? 'C'; passThrough(ch, { x: 16, y: H - SIZE.tabs - ins.bottom, w: 44, h: 48 }, world.a, () => router.push(`/world/${author.handle}` as Href)); };

  const low = H - SIZE.tabs - ins.bottom;
  // Скорость считаем сами: в браузере жест отдаёт её нулевой.
  const from = useSharedValue({ x: 0, y: 0 }), since = useSharedValue(0);
  const drag = Gesture.Pan().activeOffsetX([-34, 34]).failOffsetY([-60, 60]).maxPointers(1).onBegin((e) => { from.value = { x: e.x, y: e.y }; since.value = Date.now(); }).onEnd((e) => {
    const x0 = from.value.x, dx = e.x - x0, dy = e.y - from.value.y, corner = from.value.y > low - 170 && (x0 < 90 || x0 > W - 90);
    if (corner && Math.abs(dx) > 60 && dy < -45) runOnJS(over)(); else if (Math.abs(dx) > 80 && (Math.abs(dx) > W * 0.4 || Math.abs(dx) / Math.max(1, Date.now() - since.value) > 0.3) && Math.abs(dy) < 50) runOnJS(side)(dx < 0 ? 1 : -1);
  });
  const pinch = Gesture.Pinch().onEnd((e) => { if (e.scale > 1.2) runOnJS(deep)(); }), rotate = Gesture.Rotation().onEnd((e) => { if (Math.abs(e.rotation) > 0.35) runOnJS(turn)(e.rotation > 0 ? 1 : -1); });
  const page = useAnimatedStyle(() => { const s = Math.sin(spin.value * Math.PI); return { transform: [{ perspective: 1100 }, { rotateY: `${flip.value * 90}deg` }, { rotate: `${s * 5}deg` }, { scale: 1 - s * 0.06 - Math.abs(flip.value) * 0.05 }] }; });
  const item = (icon: IconName, name: string, label: string, onPress: () => void) => <View style={{ flex: 1 }}><Press label={label} onPress={onPress} style={{ height: SIZE.tabs - 8, alignItems: 'center', justifyContent: 'center', gap: 3 }}><Icon name={icon} size={25} color={c.ink} /><T look="bold" numberOfLines={1} style={{ fontSize: 12, lineHeight: 15 }}>{name}</T></Press></View>;
  if (!thing || thing.state !== 'live') return children;
  return (
    <View style={{ flex: 1, backgroundColor: c.back }}>
      <SafeAreaInsetsContext.Provider value={{ ...ins, bottom: 0 }}>
        <GestureDetector gesture={Gesture.Simultaneous(drag, pinch, rotate)} touchAction="pan-y">
          <Animated.View collapsable={false} style={[{ flex: 1, ...CLIP }, page]}>{back ? <Inside thing={thing} /> : children}</Animated.View>
        </GestureDetector>
      </SafeAreaInsetsContext.Provider>
      {next ? <View pointerEvents="auto" style={[StyleSheet.absoluteFill, CLIP, { bottom: SIZE.tabs + ins.bottom }]}>{Array.from({ length: N }, (_, i) => <Strip key={i} i={i} w={W / N} color={next.color} way={next.way} p={wipe} />)}</View> : null}
      <View style={{ height: SIZE.tabs + ins.bottom, paddingBottom: ins.bottom, paddingHorizontal: 6, backgroundColor: c.bar, flexDirection: 'row', alignItems: 'center' }}>
        {item('deep', t.deep, t.deepLong, deep)}{item('side', t.side, t.sideLong, () => side(1))}
        <View style={{ width: 70, alignItems: 'center' }}><Press label={t.home} onPress={() => router.navigate('/')} style={{ width: 66, height: SIZE.tabs - 6, alignItems: 'center', justifyContent: 'center' }}><Alive text="C" w={42} h={46} suits={ALL} turn={turns[0] + kick} seed={4} /></Press></View>
        {item('flip', back ? t.face : t.back, back ? t.faceLong : t.backLong, over)}{item('turn', t.turn, t.turn, () => turn(1))}
      </View>
    </View>
  );
}
/** Полосы сходятся, под ними меняется вещь, и полосы расходятся дальше в ту же сторону. */
function Strip({ i, w, color, way, p }: { i: number; w: number; color: string; way: number; p: SharedValue<number> }) {
  const style = useAnimatedStyle(() => { const order = way > 0 ? N - 1 - i : i, late = (order / N) * 0.45, a = Math.max(0, Math.min(1, (Math.min(1, p.value) - late) / 0.55)), b = Math.max(0, Math.min(1, (Math.max(0, p.value - 1) - late) / 0.55)), up = i % 2 ? 1 : -1; return { transform: [{ translateY: `${up * ((1 - a) * 100 - b * 100)}%` }] }; }, [i, way]);
  return <Animated.View style={[{ position: 'absolute', left: i * w, top: 0, bottom: 0, width: w + 1, backgroundColor: color }, style]} />;
}
