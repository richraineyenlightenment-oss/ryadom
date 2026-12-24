// Карта: посередине C, это сам главный. Рядом с ней «Я» и «Настройки», а дальше четыре линии, как в метро. На линии станции, то есть разделы.
// Если от станции уже что-то растёт, у неё есть росток с числом: нажал, и она раскрывается вглубь (Graph).
// Открывается с любой C: она сама выезжает на середину. Нажал на неё ещё раз, и ты на главном. Можно вести палец, не отпуская, и отпустить над станцией. Сжал два пальца, и ты за C, в тишине.
import { router, usePathname, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { BackHandler, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, FadeIn, FadeOut, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '@/core/design/theme';
import { useLang, words } from '@/core/i18n';
import { CENTER_NAME, WAYS, hrefOf, type Place, type Way } from '@/core/places';
import { Slot } from '@/core/slots';
import { ALL, Alive, Clear, Icon, IconButton, Press, T, cellsOf, useInsets, useTurns, useWidth } from '@/core/ui';
import { REST } from '@/core/ui/alive/suits';
import { Graph } from './Graph';
import { TINT, upper } from './looks';
import { keyOf, useGrowth, useWalk, type Node } from './roots';
import { useHub } from './state';

const useT = words({ uk: { shut: 'Закрити карту', home: 'На головний', soon: 'ще будується', quiet: 'Тиша', beside: (n: string) => `Поруч: ${n}`, me: 'Моя сторінка, відгуки, збережене', settings: 'Налаштування', back: 'Назад на карту', grow: (n: string) => `Розкрити: ${n}`, open: 'Відкрити', tune: 'Налаштувати', feed: 'З цього складається твоя стрічка', other: 'Твоє на карті' }, ru: { shut: 'Закрыть карту', home: 'На главный', soon: 'ещё строится', quiet: 'Тишина', beside: (n: string) => `Рядом: ${n}`, me: 'Моя страница, отклики, сохранённое', settings: 'Настройки', back: 'Назад на карту', grow: (n: string) => `Раскрыть: ${n}`, open: 'Открыть', tune: 'Настроить', feed: 'Из этого складывается твоя лента', other: 'Твоё на карте' } });
const Line = Animated.createAnimatedComponent(Path), HEAD = 46, EDGE = 24, TEXT = 42, LONG = 1400, BIG = 66;
/** Шаг вглубь: что посередине и откуда оно приехало. */
interface Step { node: Node; from: { x: number; y: number }; tint: string }
interface Spot { id: string; go: string; x: number; y: number; w: number; h: number }
export function MapLayer() { const map = useHub((s) => s.map); return map ? <Sheet from={map} /> : null; }

function Sheet({ from }: { from: { x: number; y: number } }) {
  const c = useTheme(), t = useT(), lang = useLang((s) => s.lang), ins = useInsets(), W = useWidth(), H = useWindowDimensions().height, path = usePathname(), turns = useTurns(1, !c.calm, 1500), finger = useHub((s) => s.finger), drop = useHub((s) => s.drop), was = useRef(drop), p = useSharedValue(c.calm ? 1 : 0);
  const growth = useGrowth(), [walk, setWalk] = useState<Step[]>([]), last = walk.at(-1), further = useWalk(last?.node ?? null), branches = last ? (last.node.kind === 'place' ? (growth[last.node.id] ?? []) : further) : [], back = () => setWalk((v) => v.slice(0, -1));
  const shut = () => useHub.setState({ map: null, finger: null }), to = (go: string) => { shut(); router.navigate(go as Href); };
  useEffect(() => { p.value = c.calm ? 1 : withTiming(1, { duration: 620, easing: Easing.bezier(0.4, 0, 0.15, 1) }); }, [p, c.calm]);
  useEffect(() => { const key = BackHandler.addEventListener('hardwareBackPress', () => { if (walk.length) setWalk((v) => v.slice(0, -1)); else useHub.setState({ map: null, finger: null }); return true; }); return () => key.remove(); }, [walk.length]);

  // Высота станции одна на всю карту, остаток уходит в воздух вокруг середины.
  const top = ins.top + 18, foot = H - ins.bottom - 70, up = Math.max(WAYS[0].places.length, WAYS[1].places.length), down = Math.max(WAYS[2].places.length, WAYS[3].places.length), step = Math.max(28, Math.min(46, (foot - top - 2 * HEAD - 150) / (up + down))), free = foot - top - 2 * HEAD - (up + down) * step, mid = top + HEAD + up * step + free / 2, low = foot - HEAD - down * step, half = W / 2, side = 50;
  const quads = WAYS.map((way, i) => ({ way, right: i % 2 === 1, y: i < 2 ? top : low, n: way.places.length, over: i < 2 }));
  const spots: Spot[] = [...quads.flatMap((q) => q.way.places.map((x, i) => ({ id: x.id, go: hrefOf(x), x: q.right ? half : 0, y: q.y + HEAD + i * step, w: half, h: step }))), { id: 'me', go: '/to/center', x: 0, y: mid - 44, w: half - side, h: 88 }, { id: 'settings', go: '/settings', x: half + side, y: mid - 44, w: half - side, h: 88 }, { id: 'quiet', go: '/quiet', x: W - 130, y: H - ins.bottom - 62, w: 130, h: 62 }];
  const aim = finger ? spots.find((s) => finger.x >= s.x && finger.x < s.x + s.w && finger.y >= s.y && finger.y < s.y + s.h) : undefined;
  useEffect(() => { if (drop === was.current) return; was.current = drop; if (aim) to(aim.go); else useHub.setState({ finger: null }); }, [drop]); // eslint-disable-line react-hooks/exhaustive-deps
  const deep = H - ins.top - ins.bottom - 150, deepAt = ins.top + 70 + deep / 2;
  // Линия выходит из C, сворачивает к краю и идёт через станции до имени направления или от него.
  const road = (q: (typeof quads)[number]) => {
    const e = q.right ? W - EDGE : EDGE, s = q.right ? 1 : -1, x = half + s * 16, last = q.y + HEAD + (q.n - 0.5) * step, head = q.y + HEAD / 2 - 4;
    return q.over ? `M${x} ${mid - 40}C${x} ${mid - 40 - free * 0.22} ${e} ${last + 34} ${e} ${last}V${head}` : `M${x} ${mid + 64}C${x} ${mid + 64 + free * 0.16} ${e} ${head - 40} ${e} ${head}V${last}`;
  };
  const arms = `M${half - 38} ${mid}H${half - 84}M${half + 38} ${mid}H${half + 84}`;
  const glide = useAnimatedStyle(() => { const q = 1 - p.value, x = from.x < 0 ? half : from.x; return { transform: [{ translateX: (x - half) * q }, { translateY: (from.y - mid) * q }] }; }, [half, mid, from.x, from.y]);
  const behind = Gesture.Pinch().runOnJS(true).enabled(!last).onEnd((e) => { if (e.scale < 0.8) to('/quiet'); });
  return (
    <GestureDetector gesture={behind}><Animated.View testID="map" accessibilityViewIsModal entering={c.calm ? undefined : FadeIn.duration(180)} exiting={c.calm ? undefined : FadeOut.duration(160)} style={[StyleSheet.absoluteFill, { zIndex: 40, backgroundColor: c.back, overflow: 'hidden' }]}>
      <Svg width={W} height={H} style={StyleSheet.absoluteFill} pointerEvents="none">
        {quads.map((q, i) => <Drawn key={q.way.id} d={road(q)} color={TINT[q.way.id]} p={p} i={i} />)}
        <Drawn d={arms} color={c.ink} p={p} i={0} thin />
      </Svg>
      {quads.map((q, i) => <Late key={q.way.id} i={i + 1} still={c.calm} x={q.right ? half : 0} y={q.y} w={half}><Head way={q.way} right={q.right} room={half - TEXT - 8} lang={lang} onPress={() => to(`/to/${q.way.id}`)} />{q.way.places.map((x) => <Station key={x.id} place={x} lang={lang} soon={t.soon} right={q.right} h={step} tint={TINT[q.way.id]} on={aim ? aim.id === x.id : path === x.go} buds={growth[x.id]?.length ?? 0} grow={t.grow(x[lang][0])} onGrow={(spot) => setWalk([{ node: { kind: 'place', id: x.id, name: x[lang][0], go: hrefOf(x) }, from: { x: spot.x - half, y: spot.y - deepAt }, tint: TINT[q.way.id] }])} onPress={() => to(hrefOf(x))} />)}</Late>)}
      <Late i={0} still={c.calm} x={half - 84 - 76} y={mid - 38} w={76}><Side icon="me" name={CENTER_NAME[lang]} label={`${CENTER_NAME[lang]}. ${t.me}`} on={aim?.id === 'me'} mark onPress={() => to('/to/center')} /></Late>
      <Late i={0} still={c.calm} x={half + 84} y={mid - 38} w={92}><Side icon="gear" name={t.settings} label={t.settings} on={aim?.id === 'settings'} onPress={() => to('/settings')} /></Late>
      <Animated.View style={[{ position: 'absolute', left: half - 44, top: mid - BIG / 2, width: 88, alignItems: 'center' }, glide]}><Press label={t.home} onPress={() => to('/')} style={{ alignItems: 'center', width: 88 }}><Alive text="C" w={BIG * 0.86} h={BIG} suits={ALL} turn={turns[0]} seed={4} /><T look="bold" numberOfLines={1} style={{ fontSize: 13, lineHeight: 17, marginTop: 5 }}>{t.home}</T></Press></Animated.View>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: ins.bottom + 10, alignItems: 'center' }}><IconButton name="close" label={t.shut} onPress={shut} size={50} /></View>
      <View pointerEvents="none" style={{ position: 'absolute', left: EDGE - 5, bottom: ins.bottom + 24, flexDirection: 'row', alignItems: 'center', gap: 9 }}><View style={[S.dot, { borderColor: c.soft, backgroundColor: c.back }]} /><T color={c.soft} style={{ fontSize: 14, lineHeight: 18 }}>{t.soon}</T></View>
      <View style={{ position: 'absolute', right: 10, bottom: ins.bottom + 10 }}><Press label={t.quiet} onPress={() => to('/quiet')} style={{ height: 50, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8 }}><Icon name="quiet" size={20} color={aim?.id === 'quiet' ? c.soft : c.ink} /><T look="bold" style={{ fontSize: 15, lineHeight: 20 }}>{t.quiet}</T></Press></View>
      {last ? <Animated.View key={walk.length + keyOf(last.node)} testID="graph" entering={c.calm ? undefined : FadeIn.duration(200)} exiting={c.calm ? undefined : FadeOut.duration(140)} style={[StyleSheet.absoluteFill, { backgroundColor: c.back }]}>
        <View style={{ height: 70, marginTop: ins.top, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}><IconButton name="back" label={t.back} onPress={back} /><T look="bold" numberOfLines={2} style={{ flex: 1, fontSize: 17, lineHeight: 22 }}>{walk.length > 1 ? t.beside(last.node.name) : last.node.id === 'feed' ? t.feed : t.other}</T></View>
        <Graph node={last.node} list={branches} tint={last.tint} W={W} H={deep} from={last.from} onOpen={() => to(last.node.go)} onNode={(n, at) => { if (n.kind === 'topic' || n.kind === 'person') setWalk((v) => [...v, { node: n, from: at, tint: last.tint }]); else to(n.go); }} />
        <View style={{ height: 70, paddingHorizontal: 16, flexDirection: 'row', gap: 10 }}><View style={{ flex: 1 }}><Clear title={t.open} label={`${t.open}: ${last.node.name}`} onPress={() => to(last.node.go)} /></View>{last.node.id === 'feed' ? <View style={{ flex: 1 }}><Clear title={t.tune} onPress={() => to('/day')} /></View> : null}</View>
      </Animated.View> : null}
    </Animated.View></GestureDetector>
  );
}
function Drawn({ d, color, p, i, thin }: { d: string; color: string; p: SharedValue<number>; i: number; thin?: boolean }) {
  const props = useAnimatedProps(() => ({ strokeDashoffset: LONG * (1 - Math.max(0, Math.min(1, p.value * 1.25 - 0.1 - i * 0.05))) }));
  return <Line d={d} fill="none" stroke={color} strokeWidth={thin ? 2 : 5} strokeLinecap="round" strokeDasharray={[LONG, LONG]} animatedProps={props} />;
}
function Late({ i, x, y, w, still, children }: { i: number; x: number; y: number; w: number; still: boolean; children: React.ReactNode }) {
  const o = useSharedValue(still ? 1 : 0); useEffect(() => { o.value = still ? 1 : withDelay(200 + i * 60, withTiming(1, { duration: 260 })); }, [o, i, still]);
  const style = useAnimatedStyle(() => ({ opacity: o.value })); return <Animated.View style={[{ position: 'absolute', left: x, top: y, width: w }, style]}>{children}</Animated.View>;
}
/** Имя направления: конечная станция. */
function Head({ way, right, room, lang, onPress }: { way: Way; right: boolean; room: number; lang: 'uk' | 'ru'; onPress: () => void }) {
  const c = useTheme(), text = upper(way[lang]), [first] = cellsOf(`О${text}`, 1000, 0), h = 25, w = Math.min(room, h * 0.92 * (1000 / first.w - 1));
  return <Press label={way[lang]} onPress={onPress} style={{ height: HEAD, paddingTop: 4, alignItems: right ? 'flex-end' : 'flex-start', paddingHorizontal: TEXT }}><View style={[S.stop, { [right ? 'right' : 'left']: EDGE - 9, top: HEAD / 2 - 13, borderColor: TINT[way.id], backgroundColor: c.back }]} /><Alive text={text} w={w} h={h} suits={[REST]} turn={0} still /></Press>;
}
/** «Я» и «Настройки» стоят по бокам от C. */
function Side({ icon, name, label, on, mark, onPress }: { icon: 'me' | 'gear'; name: string; label: string; on: boolean; mark?: boolean; onPress: () => void }) {
  const c = useTheme();
  return <Press label={label} onPress={onPress} style={{ height: 76, alignItems: 'center', justifyContent: 'center', gap: 4 }}><View style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: c.ink, backgroundColor: on ? c.ink : c.back, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={23} color={on ? c.back : c.ink} />{mark ? <View style={{ position: 'absolute', right: -3, top: -3 }}><Slot name="tab.mark" props={{ tab: 'me' }} /></View> : null}</View><T look="bold" numberOfLines={1} style={{ fontSize: 14, lineHeight: 18 }}>{name}</T></Press>;
}
function Station({ place, lang, soon, right, h, tint, on, buds, grow, onGrow, onPress }: { place: Place; lang: 'uk' | 'ru'; soon: string; right: boolean; h: number; tint: string; on: boolean; /** Сколько ветвей уже растёт отсюда. */ buds: number; grow: string; onGrow: (at: { x: number; y: number }) => void; onPress: () => void }) {
  const c = useTheme();
  return (
    <View style={{ height: h, flexDirection: right ? 'row-reverse' : 'row', alignItems: 'center', gap: 2, [right ? 'paddingRight' : 'paddingLeft']: TEXT - 7 }}>
      <View style={[S.dot, { position: 'absolute', [right ? 'right' : 'left']: EDGE - 5, top: h / 2 - 5, borderColor: place.go ? tint : c.soft, backgroundColor: c.back, borderWidth: place.go ? 3 : 2 }]} />
      <Press label={`${place[lang][0]}. ${place.go ? '' : `${soon}. `}${place[lang][1]}`} onPress={onPress} style={{ height: h, justifyContent: 'center' }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, backgroundColor: on ? c.ink : 'transparent' }}><T look="bold" numberOfLines={1} color={on ? c.back : place.go ? c.ink : c.soft} style={{ fontSize: 15.5, lineHeight: 21 }}>{place[lang][0]}</T>{place.id === 'talks' ? <Slot name="tab.mark" props={{ tab: 'people' }} /> : null}</View></Press>
      {buds ? <Press label={grow} onPress={(e) => onGrow({ x: e.nativeEvent.pageX, y: e.nativeEvent.pageY })} style={{ minWidth: 44, height: h, alignItems: 'center', justifyContent: 'center' }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, height: 24, paddingHorizontal: 7, borderRadius: 12, borderWidth: 1.5, borderColor: tint }}><Icon name="map" size={13} color={c.ink} /><T look="bold" style={{ fontSize: 13, lineHeight: 16 }}>{String(buds)}</T></View></Press> : null}
    </View>
  );
}
const S = StyleSheet.create({ dot: { width: 11, height: 11, borderRadius: 6, borderWidth: 2 }, stop: { position: 'absolute', width: 18, height: 18, borderRadius: 9, borderWidth: 5 } });
