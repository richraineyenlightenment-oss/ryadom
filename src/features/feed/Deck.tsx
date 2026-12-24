// Лента: те же вещи, что в сетке, но вблизи. Плитка раскрывается в вещь, вещь садится обратно в свою плитку.
import { Image } from 'expo-image';
import { router, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { BackHandler, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedReaction, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withTiming, Easing, interpolate, Extrapolation, type SharedValue } from 'react-native-reanimated';
import { ASSETS, type AssetName } from '@/core/data/assets.gen';
import { airOf } from '@/core/design/air';
import { body, poke, useBody } from '@/core/design/body';
import { InWorld, useMood, useTheme } from '@/core/design/theme';
import { SIZE } from '@/core/design/tokens';
import { words } from '@/core/i18n';
import { Slot, slotFilled } from '@/core/slots';
import { Air, Clear, Gel, Glass, Icon, Poster, Press, T, ThingArt, useInsets, useDock, useThingFiles, useWorld, type Thing } from '@/core/ui';
import { Veil } from '@/features/safety';
import { Cracked } from '@/features/worlds/fx/Crash';
import { Infect } from './Infect';
import type { Pick } from './pick';
import { Plate, type Tight } from './Plate';

const useT = words({
  uk: { all: 'Усе разом', of: (a: number, b: number) => `${a} з ${b}`, end: 'На сьогодні все', endText: 'Завтра прийдуть інші речі.', near: 'Піти до своїх', put: 'Покласти своє', back: (n: string) => `Повернутися: ${n}`, feed: 'Сьогодні, по одній речі' },
  ru: { all: 'Всё сразу', of: (a: number, b: number) => `${a} из ${b}`, end: 'На сегодня всё', endText: 'Завтра придут другие вещи.', near: 'Пойти к своим', put: 'Положить своё', back: (n: string) => `Вернуться: ${n}`, feed: 'Сегодня, по одной вещи' },
});
export interface Box { x: number; y: number; w: number; h: number }
export interface Item { thing: Thing; pick?: Pick }
interface Props { items: Item[]; start: number; box: Box; size: { w: number; h: number }; /** Где сейчас плитка этой вещи. */ find: (i: number) => Promise<Box | null>; onClose: () => void }

const { slide } = body, GO = { duration: 460, easing: Easing.bezier(0.22, 0.8, 0.24, 1) };

export function Deck({ items, start, box, size, find, onClose }: Props) {
  const t = useT(), c = useTheme(), ins = useInsets(), focused = useIsFocused(), dock = useDock((s) => s.height), [i, setI] = useState(start), [still, setStill] = useState<number | null>(null), [open, setOpen] = useState(false);
  const z = useSharedValue(c.calm ? 1 : 0), from = useSharedValue(box), y = useSharedValue(start * size.h), list = useRef<ComponentRef<typeof Animated.ScrollView>>(null), closing = useRef(false), now = useRef(start);
  const stay = useCallback(() => list.current?.scrollTo({ y: now.current * size.h, animated: false }), [size.h]), stand = useRef(stay), live = useRef(false);
  const ready = useCallback(() => { stand.current(); live.current = true; setOpen(true); }, []);
  useEffect(() => { if (c.calm) ready(); else z.value = withTiming(1, GO, (ok) => { if (ok) runOnJS(ready)(); }); }, [c.calm, ready, z]);
  // Повернули телефон или сменился размер окна: остаёмся на той же вещи.
  useLayoutEffect(() => { stand.current = stay; stay(); }, [stay]);

  const close = useCallback(async () => {
    if (closing.current) return; closing.current = true; setOpen(false); setStill(null);
    const b = await find(Math.min(now.current, items.length - 1)); if (b) from.value = b;
    if (c.calm) return onClose(); z.value = withTiming(0, { ...GO, duration: 380 }, () => { runOnJS(onClose)(); });
  }, [c.calm, find, from, items.length, onClose, z]);
  useEffect(() => { if (!focused) return; const s = BackHandler.addEventListener('hardwareBackPress', () => { void close(); return true; }); return () => s.remove(); }, [close, focused]);

  // Мир начинает вытекать, только когда человек остановился. Прошлый мир держится до этого, поэтому между вещами нет пустого мига.
  useEffect(() => { if (!open) return; const w = setTimeout(() => setStill(i), 180); return () => clearTimeout(w); }, [i, open]);
  useEffect(() => () => { body.slide.value = 0; }, []);
  const land = useCallback((n: number) => { if (live.current && n !== now.current && !closing.current) { now.current = n; setI(n); } }, []);
  const scroll = useAnimatedScrollHandler((e) => { y.value = e.contentOffset.y; slide.value = y.value - Math.round(y.value / size.h) * size.h; }, [size.h]);
  useAnimatedReaction(() => Math.max(0, Math.min(items.length, Math.round(y.value / size.h))), (n, was) => { if (was !== null && n !== was) runOnJS(land)(n); });

  const clip = useAnimatedStyle(() => { const b = from.value, p = z.value; return { left: b.x * (1 - p), top: b.y * (1 - p), width: b.w + (size.w - b.w) * p, height: b.h + (size.h - b.h) * p, borderRadius: 16 * (1 - p) }; });
  const inner = useAnimatedStyle(() => ({ transform: [{ scale: (from.value.w + (size.w - from.value.w) * z.value) / size.w }] }));
  const head = useAnimatedStyle(() => ({ opacity: interpolate(z.value, [0.5, 1], [0, 1], Extrapolation.CLAMP), transform: [{ translateY: (1 - z.value) * -50 }] }));
  const pinch = Gesture.Pinch().onUpdate((e) => { if (e.scale < 0.86) runOnJS(close)(); });
  const jump = (n: number) => list.current?.scrollTo({ y: n * size.h, animated: !c.calm });
  const small = Math.min(size.w * 0.25, (size.h - ins.top - ins.bottom - SIZE.tabs - dock - 76 - 12 - 14 - 232 - 12) / 2); // вещи в конце дня, два ряда над карточкой
  const left = useBody(1, -2.5), right = useBody(2, 6), world = items[still ?? -1]?.thing.author_id;

  return (
    <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} pointerEvents="box-none">
      {world && focused ? <Infect author={world} /> : null}
      <GestureDetector gesture={pinch} touchAction="pan-y">
        <Animated.View onStartShouldSetResponderCapture={(e) => { if (!c.calm) poke(e.nativeEvent.pageX, e.nativeEvent.pageY); return false; }} style={[{ position: 'absolute', overflow: 'hidden', backgroundColor: c.back }, clip]}>
          <Animated.View style={[{ width: size.w, height: size.h, transformOrigin: 'top left' }, inner]}>
            {/* Страницы стоят на местах всегда, внутри наполнены только соседние. Список, который сам убирает дальние строки, Safari прилипанием уводит на чужую вещь. */}
            <Animated.ScrollView ref={list} accessibilityLabel={t.feed} pagingEnabled showsVerticalScrollIndicator={false} onScroll={scroll} scrollEventThrottle={16} contentOffset={{ x: 0, y: start * size.h }} decelerationRate="fast">
              {items.map((item, n) => <View key={item.thing.id} style={{ height: size.h, width: size.w }}>{Math.abs(n - i) < 2 ? <Post item={item} index={n} y={y} size={size} active={open && n === i} here={still === n} /> : null}</View>)}
              <View key="end" style={{ height: size.h, width: size.w }}>{i < items.length - 1 ? null : (
                <View style={{ height: size.h, width: size.w, paddingHorizontal: 12, paddingTop: ins.top + 76, paddingBottom: SIZE.tabs + ins.bottom + dock + 12, gap: 14 }}>
                  <Poster name="near" />
                  <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignContent: 'center', justifyContent: 'center', gap: 12 }}>{(small < 36 ? [] : items).map((x, n) => <Press key={x.thing.id} label={t.back(x.thing.title)} onPress={() => jump(n)} style={{ width: size.w * 0.2, height: small, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: `${(n % 3 - 1) * 5}deg` }] }}><Veil thing={x.thing} small><ThingArt thing={x.thing} width={size.w * 0.2} max={small} /></Veil></Press>)}</View>
                  <Glass style={{ gap: 10 }}><T look="face">{t.end}</T><T>{t.endText}</T><Gel title={t.near} onPress={() => router.navigate('/near')} /><Clear title={t.put} onPress={() => router.push('/make')} /></Glass>
                </View>
              )}</View>
            </Animated.ScrollView>
          </Animated.View>
        </Animated.View>
      </GestureDetector>
      <Animated.View pointerEvents="box-none" style={[{ position: 'absolute', left: 12, right: 12, top: ins.top + 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, head]}>
        <Animated.View style={left}><Press label={t.all} onPress={() => void close()}><Glass flat style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, minHeight: 48 }}><Icon name="grid" size={20} /><T look="bold">{t.all}</T></Glass></Press></Animated.View>
        {i < items.length ? <Animated.View style={right}><Glass flat style={{ paddingHorizontal: 14, minHeight: 40, justifyContent: 'center' }}><T look="bold" accessibilityLiveRegion="polite">{t.of(i + 1, items.length)}</T></Glass></Animated.View> : null}
      </Animated.View>
    </View>
  );
}
interface PostProps { item: Item; index: number; y: SharedValue<number>; size: { w: number; h: number }; active: boolean; /** Человек остановился на этой вещи, мир автора на экране. */ here: boolean }
/** Страница ленты всегда в мире своего автора, поэтому соседняя вещь приезжает уже в своих цветах. */
function Post(p: PostProps) { return <InWorld world={useWorld(p.item.thing.author_id)} level={0.5} mine><Page {...p} /></InWorld>; }
function Page({ item: { thing, pick }, index, y, size, active, here }: PostProps) {
  const own = useWorld(thing.author_id), air = useMemo(() => { const [x, y] = airOf([own], true), first = airOf([{ a: own.a, b: own.a, edge: own.a }])[0], lead = first === y ? y : x; return [lead, lead === x ? y : x, lead]; }, [own]);
  const c = useTheme(), art = thing.poster && thing.poster !== 'calm' ? ASSETS[`posters/${c.art}-${thing.poster}` as AssetName] : undefined, ins = useInsets(), focused = useIsFocused(), files = useThingFiles(thing.id), dock = useDock((s) => s.height), free = size.h - ins.top - ins.bottom - 70 - SIZE.tabs - dock - 20, sound = files.some((f) => f.kind === 'audio'), seen = useSharedValue(1), step = useSharedValue(1), calm = c.calm;
  // Слои едут с разной скоростью: плакат медленнее, вещь быстрее.
  const far = useAnimatedStyle(() => ({ transform: [{ translateY: calm ? 0 : -(index - y.value / size.h) * size.h * 0.2 }] }));
  const near = useAnimatedStyle(() => { const d = calm ? 0 : Math.max(-1, Math.min(1, index - y.value / size.h)); return { transform: [{ translateY: d * 110 }, { rotate: `${d * -8}deg` }, { scale: (1 - Math.abs(d) * 0.16) * seen.value * step.value }] }; });
  useEffect(() => { if (active && !calm) { seen.value = 0.97; seen.value = withTiming(1, { duration: 520, easing: Easing.out(Easing.back(2)) }); } }, [active, calm, seen]);
  // Тесно: вещь уменьшается до least, дальше карточка прячет лишнее по шагу. Обратно только при новой высоте, поэтому не дрожит.
  const least = sound ? 196 : 150, [fit, setFit] = useState<{ free: number; tight: Tight; plate: number }>({ free, tight: 0, plate: 300 }), [open, setOpen] = useState(false), now = fit.free === free ? fit : { free, tight: 0 as Tight, plate: fit.plate };
  const measured = (plate: number) => setFit((f) => { const tight = f.free === free ? f.tight : 0; return { free, plate, tight: !open && tight < 3 && free - plate < least ? ((tight + 1) as Tight) : tight }; });
  useEffect(() => setOpen(false), [free, sound]);
  const room = Math.max(0, free - now.plate), body = { thing, files, large: false, room }, text = ins.top + 70 + room - (sound && room >= 190 ? 70 : 0);
  // Миры приходят с боков. Широкая вещь чуть отступает, чтобы им было где встать, и возвращается, когда мир ушёл.
  const fx = useMood((s) => (s.world?.by === thing.author_id ? s.world.fx : null)), [wide, setWide] = useState(0), crowd = active && c.parts.has('bits') && !!fx && fx !== 'bare' && (sound || wide > size.w * 0.54);
  useEffect(() => { if (!active || !focused) return; const bottom = size.h - SIZE.tabs - ins.bottom - dock - 10; useDock.setState({ text: crowd && sound ? text - room * 0.08 : text, card: { top: bottom - now.plate, bottom }, thing: thing.id, by: thing.author_id }); return () => useDock.setState({ text: null, card: null, thing: null, by: null }); }, [active, text, size.h, ins.bottom, dock, now.plate, thing.id, thing.author_id, focused, crowd, sound, room]);
  useEffect(() => { const to = crowd ? (sound ? 0.82 : (size.w * 0.54) / wide) : 1; step.value = calm ? to : withTiming(to, { duration: 520, easing: Easing.bezier(0.22, 0.8, 0.24, 1) }); }, [crowd, sound, wide, size.w, calm, step]);
  return (
    <View style={{ height: size.h, width: size.w, overflow: 'hidden', paddingTop: ins.top + 70, paddingBottom: SIZE.tabs + ins.bottom + dock + 10, paddingHorizontal: 12, gap: 10 }}>
      <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: 0, height: size.h }, far]}><Air colors={air} move={active} />{art ? <Image source={art} accessible={false} contentFit="cover" contentPosition="top" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, opacity: c.dark ? 0.24 : 0.3 }} /> : null}{active && c.loud ? <Slot name="world.back" props={{}} /> : null}</Animated.View>
      <View style={{ flex: 1, minHeight: 0 }}>
        <Animated.View style={[{ flex: 1, alignItems: 'center', justifyContent: 'center' }, near]}>{room < 56 ? null : <View onLayout={(e) => setWide(e.nativeEvent.layout.width)}><Veil thing={thing} room={room}>{slotFilled('thing.body', body) ? <Slot name="thing.body" props={body} only /> : <Press label={thing.title} onPress={() => router.push(`/thing/${thing.id}`)}><ThingArt thing={thing} files={files} width={size.w * 0.8} max={room * 0.96} /></Press>}</Veil></View>}</Animated.View>
      </View>
      <View key={`${free}${sound}${now.tight}`} onLayout={(e) => measured(e.nativeEvent.layout.height)}><Cracked on={active}><Plate thing={thing} pick={pick} tight={now.tight} open={open} onOpen={setOpen} caught={active && here} /></Cracked></View>
    </View>
  );
}
