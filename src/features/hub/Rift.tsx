// Кнопки главного и разлом. Кнопка белая и тихая, на ней только тонкая трещина. Нажал: трещина бежит через экран, расходится, и внутри лежат разделы этого направления. Всё сделано из одного теста: кнопка мнётся под пальцем, края разлома тянутся, разделы вылепливаются из комков, а раздел перетекает в свой экран.
import { router, useIsFocused, type Href } from 'expo-router';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, View, useWindowDimensions, type HostInstance } from 'react-native';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, G, Path, Pattern, Rect } from 'react-native-svg';
import { InSkin, useTheme } from '@/core/design/theme';
import { mix } from '@/core/design/worlds';
import { useLang, words } from '@/core/i18n';
import { hrefOf, type Place, type Way, type WayId } from '@/core/places';
import { Slot } from '@/core/slots';
import { Icon, Press, T, Grain, Strand, along, dint, flowThrough, knead, line, lump, pose, roll, ropes, slab, tangle, useGrain, useDock, useInsets, useWidth, type Box } from '@/core/ui';
import { Sea, bloom, type Bloom } from '@/features/worlds/Sea';
import { Word } from '@/features/worlds/Word';
import { FILLS } from '@/features/worlds/letters';
import { crack, outline, shard, useSeen, type Crack } from './crack';

const useT = words({ uk: { soon: 'Ще будується', close: 'Закрити' }, ru: { soon: 'Ещё строится', close: 'Закрыть' } });
/** Одежда букв без самых бледных: название раздела читается сразу. */
const CLEAR = FILLS.filter((x) => x !== 'stitch' && x !== 'moth' && x !== 'raw');
const Line = Animated.createAnimatedComponent(Path);
/** Трещины на кнопках, по одной на направление: от края к середине. Клетка 100 на 100, растянута на кнопку. */
const HINT: Record<WayId, string> = { see: 'M100 14L88 30 91 41 76 52 79 66 66 74', listen: 'M83 0L79 21 86 33 75 49 78 62 69 78', make: 'M100 80L87 66 89 55 77 47 78 33 67 25', together: 'M80 100L84 80 76 69 81 53 71 41 73 26' };

export function RiftKey({ way, lit, onPress }: { way: Way; /** Слово сверху сейчас называет это направление. */ lit: boolean; onPress: (box: Box) => void }) {
  const c = useTheme(), lang = useLang((s) => s.lang), high = useWindowDimensions().height < 700 ? 56 : 68, box = useRef<HostInstance>(null), [near, setNear] = useState(false), o = useSharedValue(0), aim = near ? 1 : lit ? 0.7 : 0;
  useEffect(() => { o.value = c.calm ? aim : withTiming(aim, { duration: 260, easing: Easing.out(Easing.quad) }); }, [aim, c.calm, o]);
  const crackle = useAnimatedProps(() => ({ strokeDashoffset: 110 * (0.5 - 0.5 * o.value) }));
  // Кнопка из теста: в покое ровная, под пальцем продавливается там, где нажали, а края расходятся и потом возвращаются.
  const [size, setSize] = useState({ w: 170, h: high }), dent = useSharedValue(0), at = useSharedValue([80, 30]), rest = useMemo(() => slab(1, 1, size.w - 2, size.h - 2, 12), [size]), seed = useMemo(() => Math.random() * 6, []);
  const press = (down: boolean, x = 0, y = 0) => { setNear(down); if (c.calm) return; if (down) at.value = [x, y]; dent.value = down ? withTiming(1, { duration: 130 }) : withSpring(0, { damping: 6, stiffness: 190 }); };
  const body = useAnimatedProps(() => { const q = dent.value, [tx, ty] = at.value, out: number[] = []; for (let i = 0; i < rest.length; i += 2) { const dx = rest[i] - tx, dy = rest[i + 1] - ty, near2 = Math.exp(-(dx * dx) / 5200), side = dy > 0 ? 1 : -1; out.push(rest[i] + (dx > 0 ? 1 : -1) * 3 * q * (1 - near2) + 1.5 * q * lump(i / 2, 40, seed), rest[i + 1] - side * 9 * q * near2 + side * 3 * q * (1 - near2) + 2.5 * q * lump(i / 2, 40, seed + 2)); } return { d: line(out, 0.12 + 0.38 * Math.min(1, Math.abs(q))) }; });
  return (
    <View ref={box} collapsable={false} style={{ flex: 1, height: high }} onLayout={(e) => { const { width: w, height: h } = e.nativeEvent.layout; setSize({ w, h }); }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${way[lang]}. ${way.line[lang]}`} onPress={() => box.current?.measureInWindow((x, y, w, h) => onPress({ x, y, w, h }))} onHoverIn={() => setNear(true)} onHoverOut={() => setNear(false)} onPressIn={(e) => press(true, e.nativeEvent.locationX, e.nativeEvent.locationY)} onPressOut={() => press(false)} onFocus={() => setNear(true)} onBlur={() => setNear(false)} style={{ flex: 1 }}>
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'visible' }]}>
          <Svg width={size.w} height={size.h} style={{ overflow: 'visible' }}><Line animatedProps={body} fill="#ffffff" stroke="#000000" strokeWidth={c.id === 'white' ? 1.5 : 0} /></Svg>
          <View style={StyleSheet.absoluteFill}><Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none"><Line d={HINT[way.id]} fill="none" stroke="#000000" strokeWidth={1.6} strokeLinejoin="bevel" strokeDasharray={[110, 110]} animatedProps={crackle} vectorEffect="non-scaling-stroke" /></Svg></View>
        </View>
        <View pointerEvents="none" style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 16 }}><T look="bold" color="#000000" style={{ fontSize: 18, lineHeight: 24 }}>{way[lang]}</T></View>
      </Pressable>
    </View>
  );
}

/** Разлом поверх главного. box: кнопка, из которой он пошёл (точки экрана). */
export function Rift({ way, box, onClose }: { way: Way; box: Box; onClose: () => void }) {
  const t = useT(), c = useTheme(), ins = useInsets(), dock = useDock((s) => s.height), W = useWidth(), { width, height: H } = useWindowDimensions(), focus = useIsFocused(), n = way.places.length, id = useId().replace(/\W/g, '');
  const top = ins.top + 6, end = H - ins.bottom - dock - 4, [first] = useState(() => !useSeen.getState().seen.includes(way.id)), [k] = useState(() => crack(W, top, end, { x: box.x + box.w / 2 - Math.max(0, (width - W) / 2), y: box.y + box.h / 2 }));
  // Первый раз: из точки в кнопке вырастает клубок жгутов и рвёт экран, края расходятся, жгуты уходят в разделы. Потом то же самое быстрее.
  const tear = first ? 460 : 170, part = first ? 960 : 520, wait = tear + part * 0.4, run = useSharedValue(c.calm ? 1 : 0), open = useSharedValue(c.calm ? 1 : 0), shake = useSharedValue(0), knot = useSharedValue(0), shut = useRef(false), [gone, setGone] = useState(false);
  useEffect(() => {
    useSeen.getState().see(way.id); if (c.calm) return;
    run.value = withTiming(1, { duration: tear, easing: Easing.in(Easing.quad) }); open.value = withDelay(tear, withTiming(1, { duration: part, easing: Easing.bezier(0.3, 0.1, 0.25, 1) }));
    knot.value = withSequence(withTiming(1, { duration: tear + part * 0.42, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: part * 0.5, easing: Easing.in(Easing.quad) }));
    if (first) shake.value = withDelay(tear - 60, withSequence(...[5, -4, 3, -2, 0].map((v) => withTiming(v, { duration: 46 }))));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const close = () => { if (shut.current) return; shut.current = true; if (c.calm) return onClose(); open.value = withTiming(0, { duration: 340, easing: Easing.inOut(Easing.quad) }); setGone(true); setTimeout(onClose, 350); };
  const leave = useRef(onClose); useEffect(() => { leave.current = onClose; }); useEffect(() => { if (!focus) leave.current(); }, [focus]);
  const back = useRef(close); useEffect(() => { back.current = close; }); useEffect(() => { const s = BackHandler.addEventListener('hardwareBackPress', () => { back.current(); return true; }); return () => s.remove(); }, []);
  // Три пласта жгутов один над другим: так видно, что они перевиты. Растут позами, в каждой позе чуть шевелятся.
  const grain = useGrain(), [knots] = useState(() => { const x = box.x + box.w / 2 - Math.max(0, (width - W) / 2), y = box.y + box.h / 2; return [0, 1, 2].map((i) => tangle(x, y, first ? 5 : 3, (first ? 300 : 210) - i * 60)); });
  const rope0 = useDerivedValue(() => (knot.value <= 0 ? '' : ropes(knots[0], pose(knot.value, 9), Math.floor(knot.value * 9) * 0.9 + 0))), rope1 = useDerivedValue(() => (knot.value <= 0 ? '' : ropes(knots[1], pose(knot.value, 9), Math.floor(knot.value * 9) * 0.9 + 1))), rope2 = useDerivedValue(() => (knot.value <= 0 ? '' : ropes(knots[2], pose(knot.value, 9), Math.floor(knot.value * 9) * 0.9 + 2))), tangled = useAnimatedStyle(() => ({ opacity: knot.value > 0 ? 1 : 0 }));
  const lip = useDerivedValue(() => (open.value > 0 && open.value < 1 ? outline(k, run.value, pose(open.value, 9)) : '')), lipped = useAnimatedStyle(() => ({ opacity: open.value > 0 && open.value < 1 ? 1 : 0 }));
  const form = useDerivedValue(() => outline(k, run.value, pose(open.value, 9))), body = useAnimatedProps(() => ({ d: form.value })), print = useAnimatedProps(() => ({ d: form.value })), rim = useAnimatedProps(() => ({ d: outline(k, run.value, pose(open.value, 9), 5 * Math.min(1, open.value * 2)) }));
  const move = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] })), dim = useAnimatedStyle(() => ({ opacity: 0.55 * open.value })), key = useAnimatedStyle(() => ({ opacity: open.value }));
  const from = top + (end - top) * 0.075, room = end - 74 - from, gap = 12, high = Math.min(132, (room - gap * (n - 1)) / n), start = from + (room - high * n - gap * (n - 1)) / 2;
  // Те же вещи, что вылетают из слова: ложатся у края, рядом с разделами.
  const [finds, setFinds] = useState<Bloom[]>([]); useEffect(() => { const add = () => setFinds(way.places.map((_, i) => ({ ...bloom(i % 2 ? 52 : W - 52, start + i * (high + gap) + high * 0.4, c.calm ? 0 : i * 110, way.id), ms: 26_000 }))), t1 = setTimeout(add, c.calm ? 0 : wait), t2 = setInterval(add, 24_000); return () => { clearTimeout(t1); clearInterval(t2); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const { back: ground, mark, rim: glow, print: kind } = k.inside;
  return (
    <Animated.View testID="rift" accessibilityViewIsModal style={[StyleSheet.absoluteFill, { zIndex: 40, overflow: 'hidden' }, move]}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: c.back }, dim]} />
      <Pressable accessible={false} aria-hidden tabIndex={-1} onPress={close} style={StyleSheet.absoluteFill}>
        <Svg width={W} height={H}>
          <Defs><Pattern id={id} width={16} height={16} patternUnits="userSpaceOnUse">{kind === 'dots' ? <Rect x={6} y={6} width={4} height={4} rx={2} fill={mark} /> : <Path d={kind === 'grid' ? 'M0 0H16M0 0V16' : 'M-4 12L12 -4M4 20L20 4'} stroke={mark} strokeWidth={1.6} />}</Pattern></Defs>
          <Line animatedProps={rim} fill={glow} /><Line animatedProps={body} fill={ground} stroke={c.ink} strokeWidth={1.4} strokeLinejoin="bevel" /><Line animatedProps={print} fill={`url(#${id})`} />
        </Svg>
      </Pressable>
      {c.calm ? null : <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, lipped]}><Svg width={W} height={H}><Grain id={`${grain}l`} /><Strand d={lip} w={15} color={glow} grain={`${grain}l`} /></Svg></Animated.View>}
      {c.calm ? null : <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, tangled]}><Svg width={W} height={H}><Grain id={grain} /><Strand d={rope0} w={first ? 30 : 24} color={mix(ground, '#000000', 0.12)} grain={grain} /><Strand d={rope1} w={first ? 26 : 20} color={glow} grain={grain} /><Strand d={rope2} w={18} color="#f4f1ff" grain={grain} /></Svg></Animated.View>}
      <Chips k={k} open={open} calm={c.calm} />
      <Sea calm={c.calm} finds={finds} room={150} />
      {way.places.map((p, i) => <Piece key={p.id} p={p} i={i} n={n} w={Math.min(W - 92, 360)} h={high} y={start + i * (high + gap)} W={W} delay={wait + i * (first ? 95 : 35)} at={{ x: box.x + box.w / 2 - Math.max(0, (width - W) / 2) - W / 2, y: box.y }} soon={t.soon} gone={gone} to={k.inside.back} clay={glow} />)}
      <Animated.View pointerEvents="box-none" style={[{ position: 'absolute', left: 0, right: 0, top: end - 66, alignItems: 'center' }, key]}>
        <Press label={t.close} onPress={close} style={{ height: 48, paddingHorizontal: 18, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#000000' }}><Icon name="close" size={20} color="#ffffff" /><T look="bold" color="#ffffff">{t.close}</T></Press>
      </Animated.View>
    </Animated.View>
  );
}
/** Раздел: осколок той самой белой кнопки. Летит от неё на своё место. */
function Piece({ p, i, n, w, h, y, W, delay, at, soon, gone, to, clay }: { p: Place; i: number; n: number; w: number; h: number; y: number; W: number; delay: number; at: { x: number; y: number }; soon: string; /** Разлом закрывают: обратно в комок. */ gone: boolean; /** Цвет разлома: им обведено лепное окно, в котором откроется раздел. */ to: string; /** Цвет валика, из которого раздел вылеплен. */ clay: string }) {
  const { calm } = useTheme(), lang = useLang((s) => s.lang), box = useRef<HostInstance>(null), [name, about] = p[lang], v = useSharedValue(calm ? 1 : 0), side = Math.max(0, (useWindowDimensions().width - W) / 2), [tilt] = useState(() => (calm ? 0 : (i % 2 ? 1 : -1) * (0.6 + Math.random() * 1.6))), [seed] = useState(() => Math.random() * 6), x = i % 2 ? W - w - 18 : 18, big = Math.min(40, h * 0.36), dent = useSharedValue(0);
  const full = useMemo(() => along(shard(w, h), 40), [w, h]), bent = useMemo(() => roll(w / 2, h * 0.42, w * 0.62, 17, (i % 2 ? -1 : 1) * h * 0.55, seed), [w, h, i, seed]), bar = useMemo(() => roll(w / 2, h / 2, w * 0.96, 20, 0, seed), [w, h, seed]), grain = useGrain();
  useEffect(() => { if (!calm) v.value = withDelay(delay, withTiming(1, { duration: 780, easing: Easing.bezier(0.35, 0, 0.35, 1) })); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (gone && !calm) v.value = withTiming(0, { duration: 260 }); }, [gone, calm, v]);
  // От клубка отделяется гнутый жгут, выпрямляется в валик, а валик расплющивается в осколок. Слова проступают, когда форма уже есть.
  const fly = useAnimatedStyle(() => { const q = Math.min(1, v.value * 1.5), e = 1 - (1 - q) ** 3; return { opacity: Math.min(1, v.value * 8), transform: [{ translateX: (at.x - x + (W - w) / 2) * (1 - e) }, { translateY: (at.y - y) * (1 - e) }, { rotate: `${tilt * v.value}deg` }, { scaleX: 1 - 0.02 * dent.value }, { scaleY: 1 - 0.05 * dent.value }] }; });
  const shape = useDerivedValue(() => { const p = pose(v.value, 9), n = Math.floor(v.value * 9), r = p < 0.58 ? knead(bent, bar, p / 0.58, seed, 0.2, 4) : knead(bar, full, (p - 0.58) / 0.42, seed, 0.6, 14); return line(v.value >= 1 ? r : dint(r, 2.2 * (1 - v.value), seed + n), 0.5 - 0.44 * Math.max(0, (v.value - 0.85) / 0.15)); });
  const form = useAnimatedProps(() => ({ d: shape.value })), raw = useAnimatedProps(() => ({ d: shape.value, opacity: Math.max(0, Math.min(1, (0.97 - v.value) / 0.3)) })), text = useAnimatedStyle(() => ({ opacity: Math.max(0, (v.value - 0.78) / 0.22) }));
  const press = (down: boolean) => { if (!calm) dent.value = down ? withTiming(1, { duration: 110 }) : withSpring(0, { damping: 6, stiffness: 190 }); };
  const label = <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 18, gap: 2 }}><Word text={name} w={w - 36} h={big} fills={CLEAR} /><T numberOfLines={2} color="#000000" style={{ fontSize: 14, lineHeight: 18 }}>{p.go ? about : `${soon}. ${about}`}</T></View>;
  const go = () => box.current?.measureInWindow((bx, by) => flowThrough({ x: bx - side, y: by, w, h }, '#ffffff', to, () => router.navigate(hrefOf(p) as Href), { from: full.map((z, k) => z + (k % 2 ? by : bx - side)), art: <InSkin skin="white">{label}</InSkin> }));
  return (
    <Animated.View style={[{ position: 'absolute', left: x, top: y, width: w, height: h, zIndex: n - i }, fly]}>
      <InSkin skin="white"><View ref={box} collapsable={false} style={{ flex: 1 }}><Pressable accessibilityRole="button" accessibilityLabel={`${name}. ${p.go ? '' : `${soon}. `}${about}`} onPress={go} onPressIn={() => press(true)} onPressOut={() => press(false)} style={{ width: w, height: h }}>
        <Svg width={w} height={h} style={[StyleSheet.absoluteFill, { overflow: 'visible' }]}>{calm ? null : <><Grain id={grain} /><G transform="translate(4 7)"><Line animatedProps={raw} fill={mix(clay, '#140a3c', 0.58)} stroke="#000000" strokeWidth={3} /></G></>}<Line animatedProps={form} fill="#ffffff" stroke="#000000" strokeWidth={p.go ? 1.5 : 2} strokeDasharray={p.go ? undefined : [6, 6]} />{calm ? null : <><Line animatedProps={raw} fill={clay} stroke="#000000" strokeWidth={1.5} /><Line animatedProps={raw} fill={`url(#${grain})`} fillOpacity={0.4} /></>}</Svg>
        <Animated.View style={[{ flex: 1 }, text]}>{label}</Animated.View>
        {p.id === 'talks' ? <View pointerEvents="none" style={{ position: 'absolute', right: 14, top: 12 }}><Slot name="tab.mark" props={{ tab: 'people' }} /></View> : null}
      </Pressable></View></InSkin>
    </Animated.View>
  );
}
/** Крошки, которые откололись от края. */
function Chips({ k, open, calm }: { k: Crack; open: SharedValue<number>; calm: boolean }) {
  const [all] = useState(() => Array.from({ length: 9 }, (_, i) => { const at = 1 + ((Math.random() * (k.y.length - 2)) | 0); return { x: k.mid[at], y: k.y[at], dx: (i % 2 ? 1 : -1) * (60 + Math.random() * 150), dy: -40 + Math.random() * 130, turn: Math.random() * 420, s: 7 + Math.random() * 13 }; }));
  return calm ? null : <View pointerEvents="none" style={StyleSheet.absoluteFill}>{all.map((x, i) => <Chip key={i} {...x} open={open} color={i % 3 ? '#ffffff' : k.inside.rim} />)}</View>;
}
function Chip({ x, y, dx, dy, turn, s, open, color }: { x: number; y: number; dx: number; dy: number; turn: number; s: number; open: SharedValue<number>; color: string }) {
  const style = useAnimatedStyle(() => { const q = open.value; return { opacity: q <= 0.02 || q >= 1 ? 0 : Math.min(1, (1 - q) * 4), transform: [{ translateX: dx * q }, { translateY: dy * q * q }, { rotate: `${turn * q}deg` }] }; });
  return <Animated.View style={[{ position: 'absolute', left: x, top: y }, style]}><Svg width={s} height={s} viewBox="0 0 10 10"><Path d="M5 0Q10 1 9 5 8 10 4 9 0 8 0.500 4 1 0 5 0Z" fill={color} /></Svg></Animated.View>;
}
