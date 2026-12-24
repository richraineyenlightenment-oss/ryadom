// Кнопки главного и разлом. Кнопка белая и тихая, на ней только тонкая трещина. Нажал: трещина бежит через экран, расходится, и внутри лежат разделы этого направления.
import { router, useIsFocused, type Href } from 'expo-router';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, View, useWindowDimensions, type HostInstance } from 'react-native';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, Path, Pattern, Rect } from 'react-native-svg';
import { InSkin, useTheme } from '@/core/design/theme';
import { useLang, words } from '@/core/i18n';
import { hrefOf, type Place, type Way, type WayId } from '@/core/places';
import { Slot } from '@/core/slots';
import { Icon, Press, T, openWindow, useDock, useInsets, useWidth, type Box } from '@/core/ui';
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
  const c = useTheme(), lang = useLang((s) => s.lang), low = useWindowDimensions().height < 700, box = useRef<HostInstance>(null), [near, setNear] = useState(false), o = useSharedValue(0), aim = near ? 1 : lit ? 0.7 : 0;
  useEffect(() => { o.value = c.calm ? aim : withTiming(aim, { duration: 260, easing: Easing.out(Easing.quad) }); }, [aim, c.calm, o]);
  const line = useAnimatedProps(() => ({ strokeDashoffset: 110 * (0.5 - 0.5 * o.value) })), jolt = useAnimatedStyle(() => ({ transform: [{ scale: 1 - 0.02 * o.value }] }));
  return (
    <View ref={box} collapsable={false} style={{ flex: 1, height: low ? 56 : 68 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${way[lang]}. ${way.line[lang]}`} onPress={() => box.current?.measureInWindow((x, y, w, h) => onPress({ x, y, w, h }))} onHoverIn={() => setNear(true)} onHoverOut={() => setNear(false)} onPressIn={() => setNear(true)} onPressOut={() => setNear(false)} onFocus={() => setNear(true)} onBlur={() => setNear(false)} style={{ flex: 1 }}>
        <Animated.View style={[{ flex: 1, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 12, overflow: 'hidden', backgroundColor: '#ffffff', borderWidth: c.id === 'white' ? 1.5 : 0, borderColor: '#000000' }, jolt]}>
          <View pointerEvents="none" style={StyleSheet.absoluteFill}><Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none"><Line d={HINT[way.id]} fill="none" stroke="#000000" strokeWidth={1.6} strokeLinejoin="bevel" strokeDasharray={[110, 110]} animatedProps={line} vectorEffect="non-scaling-stroke" /></Svg></View>
          <T look="bold" color="#000000" style={{ fontSize: 18, lineHeight: 24 }}>{way[lang]}</T>
        </Animated.View>
      </Pressable>
    </View>
  );
}

/** Разлом поверх главного. box: кнопка, из которой он пошёл (точки экрана). */
export function Rift({ way, box, onClose }: { way: Way; box: Box; onClose: () => void }) {
  const t = useT(), c = useTheme(), ins = useInsets(), dock = useDock((s) => s.height), W = useWidth(), { width, height: H } = useWindowDimensions(), focus = useIsFocused(), n = way.places.length, id = useId().replace(/\W/g, '');
  const top = ins.top + 6, end = H - ins.bottom - dock - 4, [first] = useState(() => !useSeen.getState().seen.includes(way.id)), [k] = useState(() => crack(W, top, end, { x: box.x + box.w / 2 - Math.max(0, (width - W) / 2), y: box.y + box.h / 2 }));
  // Первый раз: трещина бежит, экран вздрагивает, края расходятся. Потом то же самое почти сразу.
  const tear = first ? 420 : 120, part = first ? 620 : 240, wait = tear + part * 0.45, run = useSharedValue(c.calm ? 1 : 0), open = useSharedValue(c.calm ? 1 : 0), shake = useSharedValue(0), shut = useRef(false);
  useEffect(() => {
    useSeen.getState().see(way.id); if (c.calm) return;
    run.value = withTiming(1, { duration: tear, easing: Easing.in(Easing.quad) }); open.value = withDelay(tear, withTiming(1, { duration: part, easing: Easing.bezier(0.2, 1.25, 0.4, 1) }));
    if (first) shake.value = withDelay(tear - 60, withSequence(...[5, -4, 3, -2, 0].map((v) => withTiming(v, { duration: 46 }))));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const close = () => { if (shut.current) return; shut.current = true; if (c.calm) return onClose(); open.value = withTiming(0, { duration: 200, easing: Easing.in(Easing.quad) }); setTimeout(onClose, 210); };
  const leave = useRef(onClose); useEffect(() => { leave.current = onClose; }); useEffect(() => { if (!focus) leave.current(); }, [focus]);
  const back = useRef(close); useEffect(() => { back.current = close; }); useEffect(() => { const s = BackHandler.addEventListener('hardwareBackPress', () => { back.current(); return true; }); return () => s.remove(); }, []);
  const body = useAnimatedProps(() => ({ d: outline(k, run.value, open.value) })), print = useAnimatedProps(() => ({ d: outline(k, run.value, open.value) })), rim = useAnimatedProps(() => ({ d: outline(k, run.value, open.value, 5 * Math.min(1, open.value * 2)) }));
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
      <Chips k={k} open={open} calm={c.calm} />
      <Sea calm={c.calm} finds={finds} room={150} />
      {way.places.map((p, i) => <Piece key={p.id} p={p} i={i} n={n} w={Math.min(W - 92, 360)} h={high} y={start + i * (high + gap)} W={W} delay={wait + i * (first ? 95 : 35)} at={{ x: box.x + box.w / 2 - Math.max(0, (width - W) / 2) - W / 2, y: box.y }} soon={t.soon} />)}
      <Animated.View pointerEvents="box-none" style={[{ position: 'absolute', left: 0, right: 0, top: end - 66, alignItems: 'center' }, key]}>
        <Press label={t.close} onPress={close} style={{ height: 48, paddingHorizontal: 18, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#000000' }}><Icon name="close" size={20} color="#ffffff" /><T look="bold" color="#ffffff">{t.close}</T></Press>
      </Animated.View>
    </Animated.View>
  );
}
/** Раздел: осколок той самой белой кнопки. Летит от неё на своё место. */
function Piece({ p, i, n, w, h, y, W, delay, at, soon }: { p: Place; i: number; n: number; w: number; h: number; y: number; W: number; delay: number; at: { x: number; y: number }; soon: string }) {
  const { calm } = useTheme(), lang = useLang((s) => s.lang), box = useRef<HostInstance>(null), [name, line] = p[lang], v = useSharedValue(calm ? 1 : 0), side = Math.max(0, (useWindowDimensions().width - W) / 2), [tilt] = useState(() => (calm ? 0 : (i % 2 ? 1 : -1) * (0.6 + Math.random() * 1.6))), d = useMemo(() => shard(w, h), [w, h]), x = i % 2 ? W - w - 18 : 18, big = Math.min(40, h * 0.36);
  useEffect(() => { if (!calm) v.value = withDelay(delay, withSpring(1, { damping: 14, stiffness: 150 })); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, v.value * 3), transform: [{ translateX: (at.x - x + (W - w) / 2) * (1 - v.value) }, { translateY: (at.y - y) * (1 - v.value) }, { rotate: `${tilt + (i % 2 ? -26 : 26) * (1 - v.value)}deg` }, { scale: 0.3 + 0.7 * v.value }] }));
  const face = <><Svg width={w} height={h} style={StyleSheet.absoluteFill}><Path d={d} fill="#ffffff" stroke="#000000" strokeWidth={p.go ? 1.5 : 2} strokeDasharray={p.go ? undefined : [6, 6]} /></Svg><View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 18, gap: 2 }}><Word text={name} w={w - 36} h={big} fills={CLEAR} /><T numberOfLines={2} color="#000000" style={{ fontSize: 14, lineHeight: 18 }}>{p.go ? line : `${soon}. ${line}`}</T></View></>;
  const go = () => box.current?.measureInWindow((bx, by) => openWindow({ x: bx - side, y: by, w, h }, <InSkin skin="white">{face}</InSkin>, () => router.navigate(hrefOf(p) as Href)));
  return (
    <Animated.View style={[{ position: 'absolute', left: x, top: y, width: w, height: h, zIndex: n - i }, style]}>
      <InSkin skin="white"><View ref={box} collapsable={false} style={{ flex: 1 }}><Press label={`${name}. ${p.go ? '' : `${soon}. `}${line}`} onPress={go} style={{ width: w, height: h }}>{face}{p.id === 'talks' ? <View pointerEvents="none" style={{ position: 'absolute', right: 14, top: 12 }}><Slot name="tab.mark" props={{ tab: 'people' }} /></View> : null}</Press></View></InSkin>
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
  return <Animated.View style={[{ position: 'absolute', left: x, top: y }, style]}><Svg width={s} height={s} viewBox="0 0 10 10"><Path d="M1 0L10 4 3 10Z" fill={color} /></Svg></Animated.View>;
}
