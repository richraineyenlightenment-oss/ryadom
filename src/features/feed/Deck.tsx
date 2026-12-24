// Лента: те же вещи, что в сетке, но вблизи. Плитка раскрывается в вещь, вещь садится обратно в свою плитку.
import { router, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, FlatList, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedReaction, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withSpring, withTiming, Easing, interpolate, Extrapolation, type SharedValue } from 'react-native-reanimated';
import { useMood, useTheme } from '@/core/design/theme';
import { SIZE } from '@/core/design/tokens';
import { words } from '@/core/i18n';
import { Slot, slotFilled } from '@/core/slots';
import { Clear, Gel, Glass, Icon, Poster, Press, T, ThingArt, useInsets, useThingFiles, useWorld, type Thing } from '@/core/ui';
import type { Pick } from './pick';
import { Plate } from './Plate';

const useT = words({
  uk: { all: 'Усе разом', of: (a: number, b: number) => `${a} з ${b}`, end: 'На сьогодні все', endText: 'Завтра прийдуть інші речі.', near: 'Піти до своїх', put: 'Покласти своє', back: (n: string) => `Повернутися: ${n}`, feed: 'Сьогодні, по одній речі' },
  ru: { all: 'Всё сразу', of: (a: number, b: number) => `${a} из ${b}`, end: 'На сегодня всё', endText: 'Завтра придут другие вещи.', near: 'Пойти к своим', put: 'Положить своё', back: (n: string) => `Вернуться: ${n}`, feed: 'Сегодня, по одной вещи' },
});
export interface Box { x: number; y: number; w: number; h: number }
export interface Item { thing: Thing; pick?: Pick }
interface Props { items: Item[]; start: number; box: Box; size: { w: number; h: number }; /** Где сейчас плитка этой вещи. */ find: (i: number) => Promise<Box | null>; onClose: () => void }

const List = Animated.createAnimatedComponent(FlatList<Item | null>);
const GO = { duration: 460, easing: Easing.bezier(0.22, 0.8, 0.24, 1) };

export function Deck({ items, start, box, size, find, onClose }: Props) {
  const t = useT(), c = useTheme(), ins = useInsets(), focused = useIsFocused(), [i, setI] = useState(start), [still, setStill] = useState<number | null>(null), [open, setOpen] = useState(false);
  const z = useSharedValue(c.calm ? 1 : 0), from = useSharedValue(box), y = useSharedValue(start * size.h), list = useRef<FlatList<Item | null>>(null), closing = useRef(false), now = useRef(start);
  const ready = useCallback(() => setOpen(true), []);
  useEffect(() => { if (c.calm) ready(); else z.value = withTiming(1, GO, (ok) => { if (ok) runOnJS(ready)(); }); }, [c.calm, ready, z]);
  // Повернули телефон или сменился размер окна: остаёмся на той же вещи.
  useEffect(() => { list.current?.scrollToOffset({ offset: now.current * size.h, animated: false }); }, [size.h]);

  const close = useCallback(async () => {
    if (closing.current) return; closing.current = true; setOpen(false); setStill(null);
    const b = await find(Math.min(now.current, items.length - 1)); if (b) from.value = b;
    if (c.calm) return onClose(); z.value = withTiming(0, { ...GO, duration: 380 }, () => { runOnJS(onClose)(); });
  }, [c.calm, find, from, items.length, onClose, z]);
  useEffect(() => { if (!focused) return; const s = BackHandler.addEventListener('hardwareBackPress', () => { void close(); return true; }); return () => s.remove(); }, [close, focused]);

  // Мир начинает вытекать, только когда человек остановился.
  useEffect(() => { if (!open) return; const w = setTimeout(() => setStill(i), 180); return () => { clearTimeout(w); setStill(null); }; }, [i, open]);
  const land = useCallback((n: number) => { if (n !== now.current && !closing.current) { now.current = n; setI(n); } }, []);
  const scroll = useAnimatedScrollHandler((e) => { y.value = e.contentOffset.y; });
  useAnimatedReaction(() => Math.max(0, Math.min(items.length, Math.round(y.value / size.h))), (n, was) => { if (was !== null && n !== was) runOnJS(land)(n); });

  const clip = useAnimatedStyle(() => { const b = from.value, p = z.value; return { left: b.x * (1 - p), top: b.y * (1 - p), width: b.w + (size.w - b.w) * p, height: b.h + (size.h - b.h) * p, borderRadius: 16 * (1 - p) }; });
  const inner = useAnimatedStyle(() => ({ transform: [{ scale: (from.value.w + (size.w - from.value.w) * z.value) / size.w }] }));
  const head = useAnimatedStyle(() => ({ opacity: interpolate(z.value, [0.5, 1], [0, 1], Extrapolation.CLAMP), transform: [{ translateY: (1 - z.value) * -50 }] }));
  const pinch = Gesture.Pinch().onUpdate((e) => { if (e.scale < 0.86) runOnJS(close)(); });
  const jump = (n: number) => list.current?.scrollToOffset({ offset: n * size.h, animated: !c.calm });
  const world = items[still ?? -1]?.thing.author_id;

  return (
    <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} pointerEvents="box-none">
      {world && focused ? <Infect author={world} /> : null}
      <GestureDetector gesture={pinch}>
        <Animated.View style={[{ position: 'absolute', overflow: 'hidden', backgroundColor: c.back }, clip]}>
          <Animated.View style={[{ width: size.w, height: size.h, transformOrigin: 'top left' }, inner]}>
            <List ref={list as never} data={[...items, null]} keyExtractor={(x) => x?.thing.id ?? 'end'} accessibilityLabel={t.feed} pagingEnabled showsVerticalScrollIndicator={false} onScroll={scroll} scrollEventThrottle={16} initialScrollIndex={start} getItemLayout={(_, n) => ({ length: size.h, offset: size.h * n, index: n })} initialNumToRender={1} windowSize={3} maxToRenderPerBatch={2} decelerationRate="fast"
              renderItem={({ item, index }) => (item ? <Post item={item} index={index} y={y} size={size} active={open && index === i} /> : (
                <View style={{ height: size.h, width: size.w, paddingHorizontal: 12, paddingTop: ins.top + 76, paddingBottom: SIZE.tabs + ins.bottom + 12, gap: 14 }}>
                  <Poster name="near" />
                  <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignContent: 'center', justifyContent: 'center', gap: 12 }}>{items.map((x, n) => <Press key={x.thing.id} label={t.back(x.thing.title)} onPress={() => jump(n)} style={{ width: size.w * 0.2, height: Math.min(size.w * 0.25, size.h * 0.13), alignItems: 'center', justifyContent: 'center', transform: [{ rotate: `${(n % 3 - 1) * 5}deg` }] }}><ThingArt thing={x.thing} width={size.w * 0.2} max={Math.min(size.w * 0.25, size.h * 0.13)} /></Press>)}</View>
                  <Glass style={{ gap: 10 }}><T look="face">{t.end}</T><T>{t.endText}</T><Gel title={t.near} onPress={() => router.navigate('/near')} /><Clear title={t.put} onPress={() => router.push('/make')} /></Glass>
                </View>
              ))} />
          </Animated.View>
        </Animated.View>
      </GestureDetector>
      <Animated.View pointerEvents="box-none" style={[{ position: 'absolute', left: 12, right: 12, top: ins.top + 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, head]}>
        <Press label={t.all} onPress={() => void close()}><Glass flat style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, minHeight: 48 }}><Icon name="grid" size={20} /><T look="bold">{t.all}</T></Glass></Press>
        {i < items.length ? <Glass flat style={{ paddingHorizontal: 14, minHeight: 40, justifyContent: 'center' }}><T look="bold" accessibilityLiveRegion="polite">{t.of(i + 1, items.length)}</T></Glass> : null}
      </Animated.View>
    </View>
  );
}
/** Держит мир автора на экране. Если другой экран снял его при закрытии, ставит обратно. */
function Infect({ author }: { author: string }) {
  const world = useWorld(author), now = useMood((s) => s.world), infect = useMood((s) => s.infect);
  useEffect(() => { if (now !== world) infect(world, 0.5); }, [world, now, infect]);
  useEffect(() => () => infect(null, 0), [infect]);
  return null;
}

function Post({ item: { thing, pick }, index, y, size, active }: { item: Item; index: number; y: SharedValue<number>; size: { w: number; h: number }; active: boolean }) {
  const c = useTheme(), ins = useInsets(), files = useThingFiles(thing.id), [room, setRoom] = useState(size.h * 0.4), seen = useSharedValue(1), calm = c.calm;
  // Слои едут с разной скоростью: плакат медленнее, вещь быстрее.
  const far = useAnimatedStyle(() => ({ transform: [{ translateY: calm ? 0 : -(index - y.value / size.h) * size.h * 0.2 }] }));
  const near = useAnimatedStyle(() => { const d = calm ? 0 : Math.max(-1, Math.min(1, index - y.value / size.h)); return { transform: [{ translateY: d * 110 }, { rotate: `${d * -8}deg` }, { scale: (1 - Math.abs(d) * 0.16) * seen.value }] }; });
  useEffect(() => { if (active && !calm) { seen.value = 0.97; seen.value = withSpring(1, { damping: 9, stiffness: 90 }); } }, [active, calm, seen]);
  const body = { thing, files, large: false };
  return (
    <View style={{ height: size.h, width: size.w, overflow: 'hidden', paddingTop: ins.top + 70, paddingBottom: SIZE.tabs + ins.bottom + 10, paddingHorizontal: 12, gap: 10 }}>
      <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: 0, height: size.h }, far]}><Poster name={thing.poster} /></Animated.View>
      <View onLayout={(e) => setRoom(e.nativeEvent.layout.height)} style={{ flex: 1, minHeight: 0 }}>
        <Animated.View style={[{ flex: 1, alignItems: 'center', justifyContent: 'center' }, near]}>{slotFilled('thing.body', body) ? <Slot name="thing.body" props={body} only /> : <Press label={thing.title} onPress={() => router.push(`/thing/${thing.id}`)}><ThingArt thing={thing} files={files} width={size.w * 0.8} max={Math.max(90, room * 0.96)} /></Press>}</Animated.View>
      </View>
      <Plate thing={thing} pick={pick} />
    </View>
  );
}
