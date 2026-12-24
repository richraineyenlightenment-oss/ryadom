// Мир автора за содержимым экрана: пятно за вещью или весь фон, как выбрал автор. Каждый эффект рисует по-своему, громкость у всех одна и приходит из темы.
import { useQuery } from '@tanstack/react-query';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { LinearGradient } from 'expo-linear-gradient';
import { useIsFocused, usePathname } from 'expo-router';
import { useEffect, useMemo, type ComponentType } from 'react';
import { StyleSheet, View, useWindowDimensions, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useMood, useTheme } from '@/core/design/theme';
import { contrast, inkOn, mix, type Effect, type World } from '@/core/design/worlds';
import { Motif, T, useDock, useInsets, useWidth } from '@/core/ui';
import { decodePng, fromBase64 } from '../png';
import { CrashBehind } from './Crash';
import { GroveBehind } from './Grove';
import { DoorsBehind, HallBehind } from './Ways';
import type { Rear } from './stage';
import { Come, Loop, useTurn } from './motion';
import { Fill, Piece } from './Piece';
import { cutAt, useScenes, type Scene } from './scenes';
import { LEAF, VEINS, arcs, halftone, leafColor, petals, rand, rows, torn, twig, wedge } from './shapes';

const FEED = ['/feed', '/look'];
const REAR: Partial<Record<Effect, ComponentType<Rear>>> = { glitch: CrashBehind, forest: GroveBehind, trip: DoorsBehind, lamp: HallBehind };
export interface Fx { w: World; k: number; W: number; H: number; calm: boolean; scenes: Scene[]; seed: string; /** Рисуем не весь экран, а пятно за вещью. */ spot?: boolean }

export function Back() {
  const world = useMood((s) => s.world), { loud, calm, parts } = useTheme(), focused = useIsFocused(), W = useWidth(), H = useWindowDimensions().height, scenes = useScenes(world?.by), ins = useInsets(), text = useDock((s) => s.text), card = useDock((s) => s.card), path = usePathname(), spot = !parts.has('back');
  if (!world || !loud || !focused || (spot && !parts.has('spot'))) return null; const Draw = DRAW[world.fx]; if (!Draw) return null;
  const same = { w: world, k: loud, calm, scenes, seed: world.by ?? world.name }, key = `${world.by}${world.fx}`, feed = FEED.includes(path), /** В ленте фон автора лежит в его же воздухе. */ quiet = { overflow: 'hidden', opacity: loud < 0.5 ? 0.6 : feed ? 0.5 : 1 } as const;
  if (spot) {
    // В ленте мир приходит с краёв, а не из-под вещи. Цвет автора уже в воздухе, поэтому сзади только глубина.
    const Behind = REAR[world.fx];
    if (text !== null || FEED.includes(path)) return !Behind || text === null ? null : <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden key={key} style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}><Behind {...same} W={W} top={ins.top} text={text} card={card} /></View>;
    const top = ins.top + 58, h = Math.round((text ?? top + W * 0.98) - top + 26), hole = holeOf(world.fx, W, h);
    return <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden style={[StyleSheet.absoluteFill, quiet]}>{h < 120 ? null : <Come key={key} way="grow" turn={hole.turn} calm={calm} style={[{ left: (W - hole.w) / 2, top, width: hole.w, height: h, overflow: world.fx === 'glitch' ? 'visible' : 'hidden' }, hole.edge]}><Draw {...same} W={hole.w} H={h} spot /></Come>}</View>;
  }
  return <Animated.View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden style={[StyleSheet.absoluteFill, quiet]}><Come way="fade" calm={calm} style={StyleSheet.absoluteFill}><Draw key={key} {...same} W={W} H={H} /></Come></Animated.View>;
}
/** Вырез для пятна. У каждого мира своя форма: дверной проём, кусок стены, куст, кривой круг. Сбой рвёт края сам. */
function holeOf(fx: Effect, W: number, h: number): { w: number; turn: number; edge: ViewStyle } {
  const w = W * 0.94, s = Math.min(w, h), four = (a: number, b: number, c: number, d: number): ViewStyle => ({ borderTopLeftRadius: s * a, borderTopRightRadius: s * b, borderBottomRightRadius: s * c, borderBottomLeftRadius: s * d });
  if (fx === 'trip') return { w: W * 0.78, turn: 0, edge: { borderTopLeftRadius: W * 0.39, borderTopRightRadius: W * 0.39 } };
  if (fx === 'wheel') return { w: Math.min(w, h), turn: 0, edge: { borderRadius: s / 2 } };
  if (fx === 'clay') return { w, turn: -3, edge: four(0.5, 0.44, 0.5, 0.4) };
  if (fx === 'forest') return { w, turn: 0, edge: four(0.3, 0.5, 0.22, 0.44) };
  if (fx === 'print') return { w, turn: 2, edge: four(0.42, 0.16, 0.46, 0.2) };
  if (fx === 'stamp') return { w, turn: 0, edge: four(0.46, 0.5, 0.3, 0.5) };
  return { w, turn: fx === 'cut' ? -3 : fx === 'lamp' ? 1.4 : 0, edge: { borderRadius: 2 } };
}

// ---------- Второй слой: экран чернеет полосами, картинка недогружается ----------
function Glitch({ w, k, W, H, calm, scenes, seed, spot }: Fx) {
  const turn = useTurn(1700, calm), n = 3 + Math.round(k * 6);
  const parts = useMemo(() => { const r = rand(seed), at = [[0.42, 0, 0.62, 104], [-0.02, 0.36, 1.04, 84], [0.24, 0.13, 0.8, 26], [-0.04, 0.56, 0.5, 40], [0.5, 0.66, 0.6, 90], [-0.02, 0.8, 0.7, 30], [0.3, 0.9, 0.8, 60], [0.6, 0.26, 0.42, 16], [0, 0.22, 0.3, 60]]; return at.slice(0, n).map(([x, y, a, h], i) => { const width = Math.round(W * a); return { x: x * W, y: y * H, width, h, ...(i % 3 === 0 || i === 4 ? { arcs: arcs(width, h, r) } : { rows: rows(width, h, r) }) }; }); }, [seed, n, W, H]);
  const dark = useMemo(() => { const r = rand(`${seed}d`); return Array.from({ length: 12 }, (_, i) => ({ y: (i * H) / 12, delay: Math.round(r() * 520), left: spot ? r() * W * 0.2 - 10 : -40, right: spot ? r() * W * 0.2 - 10 : -40 })); }, [seed, H, W, spot]), jolt = rand(`${seed}${turn}`), hit = turn ? Math.floor(jolt() * parts.length) : -1, cut = cutAt(scenes, turn, seed), by = jolt();
  return (
    <>
      {dark.map((d) => <Come key={d.y} way="step" delay={d.delay} calm={calm} style={{ left: d.left, right: d.right, top: d.y, height: H / 12 + 1, backgroundColor: k === 1 ? '#070707' : '#070707e6' }}>{null}</Come>)}
      <Come way="fade" delay={700} turn={7} calm={calm} style={{ left: W * 0.72, top: -40, width: 14, height: H * 0.7, backgroundColor: `${w.a}2e`, boxShadow: `0 0 40px 14px ${w.a}24` }}>{null}</Come>
      {parts.map((p, i) => <Come key={i} way="step" delay={560 + i * 90} calm={calm} style={{ left: p.x + (i === hit ? (by - 0.5) * 90 : 0), top: p.y }}><Svg width={p.width} height={p.h}><Rect width={p.width} height={p.h} fill="#0b0b0b" />{'rows' in p && p.rows ? <><Path d={p.rows.dim} fill="#6c6a64" /><Path d={p.rows.bright} fill={mix(w.a, '#ffffff', 0.3)} /></> : 'arcs' in p && p.arcs ? <><Path d={p.arcs[0]} fill="#3a2bf0" /><Path d={p.arcs[1]} fill="#1fb5a8" /><Path d={p.arcs[2]} fill="#ff5a5a" /></> : null}</Svg></Come>)}
      {cut ? [0, 1, 2].map((i) => <Come key={`${turn}${i}`} way="step" delay={i * 60} calm={calm} style={{ left: (by * 0.5 - 0.1) * W + (i - 1) * 26, top: H * (0.2 + by * 0.44) + i * 34 }}><Piece cut={cut} w={Math.round(W * 0.62)} h={34} path={`M0 0H${Math.round(W * 0.62)}V31H0z`} world={w} /></Come>) : null}
    </>
  );
}

// ---------- Бесконечная дверь ----------
function Trip({ w, k, W, H, calm }: Fx) {
  const D = Math.hypot(W, H) * 0.62, R = D / 2, box = { position: 'absolute' as const, left: W / 2 - R, top: H / 2 - R, width: D, height: D };
  const layers = useMemo(() => [[16, 0.62, 1, w.a, 1, 52000], [14, 0.72, 0.9, '#9a62ff', -1, 41000], [16, 0.74, 0.74, w.b, 1, 33000], [18, 0.6, 0.58, '#ffe14a', -1, 27000], [14, 0.8, 0.42, mix(w.a, '#ffffff', 0.55), 1, 21000], [20, 0.7, 0.24, w.b, -1, 17000]].map(([n, wide, size, color, way, ms]) => ({ d: petals(R * (size as number), n as number, wide as number), color: color as string, way: way as number, ms: ms as number })), [R, w.a, w.b]);
  return (
    <>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: mix(w.b, '#2b0a5e', 0.45) }]} />
      <View style={{ position: 'absolute', left: 0, top: -H * 0.09, width: W, height: H, transform: [{ scale: 2 }] }}>{layers.slice(0, 3 + Math.round(k * 3)).map((l, i) => <Loop key={i} kind="spin" ms={l.ms} by={l.way} calm={calm} style={box}><Svg width={D} height={D} viewBox={`${-R} ${-R} ${D} ${D}`}><Path d={l.d} fill={l.color} fillOpacity={0.86} stroke="#ffffff" strokeOpacity={0.4} strokeWidth={0.7} /></Svg></Loop>)}</View>
      {[0, 1, 2, 3].slice(0, 2 + Math.round(k * 2)).map((i) => <Door key={i} i={i} W={W} H={H} calm={calm} color={i % 2 ? w.a : '#17130f'} />)}
    </>
  );
}
/** Проём за проёмом: сколько ни иди, дверь впереди. */
function Door({ i, W, H, calm, color }: { i: number; W: number; H: number; calm: boolean; color: string }) {
  const t = useSharedValue(calm ? i / 4 : 0); useEffect(() => { t.value = calm ? i / 4 : withDelay(i * 1500, withRepeat(withTiming(1, { duration: 6000, easing: Easing.bezier(0.2, 0.5, 0.6, 1) }), -1)); }, [calm, i, t]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, t.value * 5), transform: [{ scale: 1.7 * (1 - t.value) + 0.02 }] }));
  return <Animated.View style={[{ position: 'absolute', left: W * 0.14, top: H * 0.4 - W * 0.62, width: W * 0.72, height: W * 1.24, borderWidth: 16, borderBottomWidth: 0, borderColor: color, borderTopLeftRadius: 8, borderTopRightRadius: 8 }, style]} />;
}

// ---------- Подъезд: лампа на датчике, крашеная стена, объявления ----------
const ADS = ['ищу звук лифта', 'куплю тишину', 'пропал свет', 'сниму окно', 'запишу двор'], TAGS = ['M4 30c10-30 16 20 24-6s12 22 22-4', 'M6 34 20 6l12 28M10 24h18', 'M20 6c-22 4-18 32 2 28s16-30-2-28zM10 14l22 14', 'M4 10h34M8 10v24M34 10v24M8 22h26', 'M6 6c20 10 20 20 0 30M34 6c-20 10-20 20 0 30'];
function Lamp({ w, k, W, H, calm, seed }: Fx) {
  const n = 1 + Math.round(k * 4), bits = useMemo(() => { const r = rand(seed); return Array.from({ length: n }, (_, i) => ({ x: [0.08, 0.62, 0.04, 0.66, 0.36][i] * W, y: [0.17, 0.13, 0.37, 0.34, 0.07][i] * H, a: r() * 12 - 6, tx: [0.6, 0.06, 0.4, 0.78, 0.2][i] * W, ty: [0.46, 0.5, 0.42, 0.24, 0.29][i] * H, b: r() * 30 - 15 })); }, [seed, n, W, H]);
  const dusk = useSharedValue(calm ? 0.1 : 0.72); useEffect(() => { dusk.value = calm ? 0.1 : withDelay(500, withRepeat(withSequence(withTiming(0.3, { duration: 160 }), withTiming(0.55, { duration: 260 }), withTiming(0.08, { duration: 420 }), withDelay(6800, withTiming(0.72, { duration: 700, easing: Easing.steps(5) })), withDelay(1600, withTiming(0.72, { duration: 10 }))), -1)); }, [calm, dusk]);
  const shade = useAnimatedStyle(() => ({ opacity: dusk.value })), glow = useAnimatedStyle(() => ({ opacity: 1 - dusk.value }));
  return (
    <>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: mix(w.a, '#8a7f63', 0.55) }]} /><View style={{ position: 'absolute', left: 0, right: 0, top: H * 0.56, bottom: 0, backgroundColor: w.b, borderTopWidth: 7, borderColor: mix(w.b, '#000000', 0.5) }} />
      <Svg width={W} height={H} style={StyleSheet.absoluteFill}>{bits.map((b, i) => <Path key={i} d={TAGS[i % 5]} transform={`translate(${b.tx} ${b.ty}) rotate(${b.b}) scale(1.9)`} stroke={i % 2 ? '#17130f' : w.b} strokeOpacity={0.6} strokeWidth={2.2} strokeLinecap="round" fill="none" />)}</Svg>
      {bits.map((b, i) => <Come key={i} way="slap" delay={260 + i * 140} turn={b.a} calm={calm} style={{ left: b.x, top: b.y, backgroundColor: '#fffdf2', paddingHorizontal: 10, paddingTop: 8, paddingBottom: 20, boxShadow: '0 5px 9px -4px #00000099' }}><T look="hand" color="#17130f">{ADS[i]}</T><View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 13, flexDirection: 'row' }}>{[0, 1, 2, 3, 4, 5].map((q) => <View key={q} style={{ flex: 1, borderLeftWidth: q ? 1 : 0, borderTopWidth: 1, borderColor: '#17130f66' }} />)}</View></Come>)}
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#0b0a14' }, shade]} />
      <Loop kind="sway" ms={4300} by={7} calm={calm} style={{ position: 'absolute', left: W * 0.5 - 40, top: 0, width: 80, height: 170, transformOrigin: 'top' }}><Animated.View style={[{ position: 'absolute', left: -110, top: -10, width: 300, height: 300 }, glow]}><Svg width={300} height={300}><Defs><RadialGradient id="lit"><Stop offset="0" stopColor="#fff1b8" stopOpacity={0.85} /><Stop offset=".5" stopColor="#ffe9a0" stopOpacity={0.35} /><Stop offset="1" stopColor="#ffe9a0" stopOpacity={0} /></RadialGradient></Defs><Circle cx={150} cy={150} r={150} fill="url(#lit)" /></Svg></Animated.View><Svg width={80} height={170} viewBox="-10 0 80 150"><Path d="M30 0v96" stroke="#15120c" strokeWidth={3} /><Path d="M22 94h16v14H22z" fill="#15120c" /><Path d="M24 108c-16 10-10 34 6 34s22-24 6-34z" fill="#fff1b8" stroke="#15120c" strokeWidth={1.5} /></Svg></Loop>
    </>
  );
}

// ---------- Лес: ветки растут с краёв, листья падают ----------
export function LeafArt({ size, color }: { size: number; color: string }) { return <Svg width={size} height={size * 0.62} viewBox="0 0 50 31"><Path d={LEAF} fill={color} /><Path d={VEINS} stroke="#10240c" strokeOpacity={0.45} fill="none" /></Svg>; }
function Forest({ w, k, W, H, calm, seed }: Fx) {
  const n = 2 + Math.round(k * 4), turn = useTurn(2600, calm), branches = useMemo(() => { const r = rand(seed); return Array.from({ length: n }, (_, i) => ({ ...twig(230 + r() * 90, 10, r), left: !(i % 2), y: H * (0.1 + (i * 0.8) / n), a: 8 + r() * 26 })); }, [seed, n, H]);
  const falls = useMemo(() => { const r = rand(`${seed}l`), m = 5 + Math.round(k * 9); return Array.from({ length: m }, () => ({ x: r() * W, y: H * (0.12 + r() * 0.76), size: 22 + r() * 22, a: r() * 360, color: leafColor(r) })); }, [seed, k, W, H]);
  return (
    <>
      <LinearGradient colors={[mix(w.a, '#e9f5c8', 0.72), mix(w.a, '#cfe69a', 0.4), mix(w.a, '#0d2a10', 0.45)]} locations={[0, 0.46, 1]} style={StyleSheet.absoluteFill} />
      {branches.map((b, i) => { const S = b.wood && 300; return <Come key={i} way="grow" delay={i * 130} calm={calm} style={{ top: b.y, [b.left ? 'left' : 'right']: -26, transformOrigin: b.left ? 'left center' : 'right center' }}><Loop kind="sway" ms={5200 + i * 700} by={2.4} calm={calm} style={{ transformOrigin: b.left ? 'left center' : 'right center' }}><Svg width={S} height={b.h + 90} viewBox={`0 -50 ${S} ${b.h + 90}`} style={{ transform: [{ scaleX: b.left ? 1 : -1 }, { rotate: `${-b.a}deg` }] }}><Path d={b.wood} stroke="#5b3d20" strokeWidth={6} strokeLinecap="round" fill="none" />{b.leaves.map((l, q) => <G key={q} transform={`translate(${l.x} ${l.y}) rotate(${l.turn}) scale(${l.size / 26})`}><Path d={LEAF} fill={l.color} transform="translate(0 -16)" /><Path d={VEINS} stroke="#10240c" strokeOpacity={0.4} fill="none" transform="translate(0 -16)" /></G>)}</Svg></Loop></Come>; })}
      {falls.map((l, i) => <Come key={turn && i === turn % falls.length ? `${i}-${turn}` : i} way="fall" delay={i < turn ? 0 : 500 + i * 110} turn={l.a} calm={calm} style={{ left: l.x - 16, top: l.y }}><LeafArt size={l.size} color={l.color} /></Come>)}
    </>
  );
}

// ---------- Гончарный круг: крутится чуть мимо центра, поэтому всё криво ----------
function Clay({ w, k, W, H, calm, seed }: Fx) {
  const D = Math.hypot(W, H) * 1.16, rings = useMemo(() => { const r = rand(seed), soil = [w.a, mix(w.a, '#4a2413', 0.24), mix(w.a, '#ffe8cd', 0.2), mix(w.a, '#4a2413', 0.36), mix(w.a, '#ffe8cd', 0.08)], n = 30; return Array.from({ length: n }, (_, i) => { const q = (1 - i / n) * (D / 2), a = i * 0.21, off = (0.5 + k) * (2.4 + (n - i) * 0.2); return { cx: Math.cos(a) * off, cy: Math.sin(a) * off, rx: q, ry: q * (0.95 + r() * 0.03), color: soil[(i * 7 + (i * i) % 3) % 5], turn: i * 11 }; }); }, [seed, D, k, w.a]);
  return <><View style={[StyleSheet.absoluteFill, { backgroundColor: w.a }]} /><Loop kind="spin" ms={5200} calm={calm} style={{ position: 'absolute', left: W / 2 - D / 2, top: H * 0.3 - D / 2, width: D, height: D }}><Svg width={D} height={D} viewBox={`${-D / 2} ${-D / 2} ${D} ${D}`}>{rings.map((q, i) => <Ellipse key={i} cx={q.cx} cy={q.cy} rx={q.rx} ry={q.ry} fill={q.color} stroke={i % 3 ? 'none' : mix(w.a, '#2b1206', 0.6)} strokeOpacity={0.4} strokeWidth={2.4} transform={`rotate(${q.turn})`} />)}<Path d={`M0 0L${D / 2} ${-D * 0.09}V${D * 0.09}zM0 0L${-D / 2} ${-D * 0.07}V${D * 0.05}z`} fill="#ffe8cd" fillOpacity={0.2} /></Svg></Loop></>;
}

// ---------- Вырезки: коллаж из вещи, куски ложатся один за другим ----------
const SPOTS = [[-0.14, -0.03, 0.62], [0.56, 0.03, 0.6], [-0.18, 0.4, 0.56], [0.6, 0.5, 0.58], [0.12, 0.8, 0.66], [0.26, 0.2, 0.44], [-0.1, 0.64, 0.5], [0.66, 0.28, 0.46], [0.3, 0.6, 0.4], [0.5, 0.76, 0.5]] as const;
function Collage({ w, k, W, H, calm, scenes, seed }: Fx) {
  const n = 4 + Math.round(k * 7), turn = useTurn(3000, calm), list = useMemo(() => Array.from({ length: n + 1 }, (_, q) => { const i = turn + q, r = rand(`${seed}${i}`), [x, y, s] = SPOTS[i % SPOTS.length], pw = Math.round(W * s * (0.82 + r() * 0.4)), ph = Math.round(pw * (0.66 + r() * 0.5)); return { i, x: (x + r() * 0.06) * W, y: (y + r() * 0.05) * H, pw, ph, a: r() * 26 - 13, edge: torn(pw, ph, r, 0, 6), path: torn(pw, ph, r, 6, 6), cut: cutAt(scenes, i, seed) }; }), [turn, n, W, H, scenes, seed]);
  return <><View style={[StyleSheet.absoluteFill, { backgroundColor: mix(w.b, '#ffffff', 0.7) }]} /><View style={{ position: 'absolute', left: -W * 0.3, width: W * 1.6, top: H * 0.3, height: H * 0.2, backgroundColor: w.b, transform: [{ rotate: '-11deg' }] }} /><View style={{ position: 'absolute', left: -W * 0.3, width: W * 1.6, top: H * 0.66, height: H * 0.08, backgroundColor: w.a, transform: [{ rotate: '-11deg' }] }} />
    {list.map((p, q) => p.cut ? <Come key={p.i} way="slap" delay={turn ? 0 : 120 + q * 100} turn={p.a} calm={calm} style={{ left: p.x, top: p.y }}><Piece cut={p.cut} w={p.pw} h={p.ph} path={p.path} edge={p.edge} world={w} /></Come> : <Come key={p.i} way="slap" delay={turn ? 0 : 120 + q * 100} turn={p.a} calm={calm} style={{ left: p.x, top: p.y }}><Motif world={w} size={p.pw * 0.8} color={q % 2 ? w.a : mix(w.b, '#17130f', 0.2)} /></Come>)}</>;
}

// ---------- Калейдоскоп: клин вещи отражается по кругу ----------
function Wheel({ w, k, W, H, calm, scenes, seed }: Fx) {
  const D = Math.hypot(W, H) * 0.64, R = D / 2, n = 8 + 2 * Math.round(k * 2), turn = useTurn(9000, calm), cut = cutAt(scenes, turn, seed), path = wedge(R, n);
  return (
    <>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: w.b }]} />
      <View style={{ position: 'absolute', left: 0, top: -H * 0.08, width: W, height: H, transform: [{ scale: 2 }] }}>
        <Come key={turn} way="fade" calm={calm} style={{ left: W / 2 - R, top: H / 2 - R }}><Loop kind="spin" ms={64000} calm={calm}><Svg width={D} height={D} viewBox={`${-R} ${-R} ${D} ${D}`}>
          <Defs><ClipPath id="wedge"><Path d={path} /></ClipPath></Defs>
          {Array.from({ length: n }, (_, i) => <G key={i} transform={`rotate(${(i * 360) / n}) scale(1 ${i % 2 ? -1 : 1})`}><G clipPath="url(#wedge)">{cut ? [0, 1, 2, 3].map((q) => <G key={q} transform={`translate(${q % 2 ? R * 0.5 : 0} ${q > 1 ? 0 : -R * 0.5})`}><Fill cut={cut} w={R * 0.5} h={R * 0.5} world={w} /></G>) : <><Rect x={0} y={-R} width={R} height={D} fill={i % 2 ? w.a : w.b} /><Path d={petals(R, 5, 0.5)} fill={i % 2 ? w.b : w.a} /></>}</G></G>)}
        </Svg></Loop></Come>
      </View>
    </>
  );
}

// ---------- Печать: вещь распадается на точки ----------
const COLS = 26;
function Print({ w, k, W, H, calm, scenes, seed }: Fx) {
  const step = W / COLS, lines = Math.ceil(H / step) + 1, turn = useTurn(8000, calm), cut = cutAt(scenes, turn, seed), night = contrast(w.a, '#ffffff') < 2.2, paper = night ? mix(w.b, '#05060a', 0.72) : mix(w.b, '#ffffff', 0.74);
  const { data } = useQuery({ queryKey: ['file', 'dots', cut?.scene.uri ?? cut?.scene.word ?? seed, lines, night, cut?.zoom], staleTime: Infinity, gcTime: 60_000, placeholderData: (x) => x, queryFn: async () => halftone(cut?.scene.uri ? await small(cut.scene.uri, COLS, lines, cut.zoom, cut.x, cut.y) : wave(cut?.scene.word ?? seed, lines), step, night) });
  return (
    <>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: paper }]} />
      {data ? <Come key={turn} way="fade" calm={calm} style={StyleSheet.absoluteFill}><Loop kind="breathe" ms={5200} calm={calm} style={StyleSheet.absoluteFill}><Svg width={W} height={H} style={{ overflow: 'visible' }}>{k > 0.4 ? <Path d={data} fill={w.b} transform={`translate(${step * 0.36} ${step * 0.36})`} /> : null}<Path d={data} fill={w.a} /></Svg></Loop></Come> : null}
    </>
  );
}
async function small(uri: string, width: number, height: number, zoom: number, x: number, y: number) {
  const whole = await ImageManipulator.manipulate(uri).renderAsync(), scale = Math.min(whole.width / width, whole.height / height) / zoom, w = Math.max(1, Math.floor(width * scale)), h = Math.max(1, Math.floor(height * scale));
  const shot = await (await ImageManipulator.manipulate(uri).crop({ originX: Math.floor((whole.width - w) * x), originY: Math.floor((whole.height - h) * y), width: w, height: h }).resize({ width, height }).renderAsync()).saveAsync({ format: SaveFormat.PNG, base64: true });
  return decodePng(fromBase64(shot.base64!));
}
/** У слов и звука точек нет, поэтому волна считается из самих букв. */
function wave(text: string, height: number) { const r = rand(text), a = 0.2 + r() * 0.5, b = 0.1 + r() * 0.3, c = r() * 6, data = new Uint8Array(COLS * height * 4); for (let i = 0; i < COLS * height; i++) { const x = i % COLS, y = (i / COLS) | 0, v = 127 + 60 * Math.sin(x * a + Math.sin(y * b) * 3 + c) + 60 * Math.sin(y * a * 0.8 - x * b); data.set([v, v, v, 255], i * 4); } return { width: COLS, height, data }; }

// ---------- След: знак автора отпечатан на экране ----------
function Stamp({ w, k, W, H, calm, seed }: Fx) {
  const n = 3 + Math.round(k * 5), turn = useTurn(3200, calm), list = useMemo(() => Array.from({ length: n }, (_, q) => { const i = turn + q, r = rand(`${seed}${i}`), [x, y, s] = SPOTS[i % SPOTS.length]; return { i, x: x * W, y: y * H, size: W * s * (0.8 + r() * 0.5), a: r() * 60 - 30 }; }), [turn, n, W, H, seed]);
  return <><View style={[StyleSheet.absoluteFill, { backgroundColor: mix(w.b, '#ffffff', 0.35) }]} />{list.map((p, q) => <Come key={p.i} way="slap" delay={turn ? 0 : 100 + q * 120} turn={p.a} calm={calm} style={{ left: p.x, top: p.y }}><Loop kind="breathe" ms={4600 + q * 300} calm={calm}>{q % 3 === 2 ? <View style={{ width: p.size * 0.7, height: p.size * 0.7, borderRadius: p.size, borderWidth: p.size * 0.08, borderColor: w.a }} /> : <Motif world={w} size={p.size * 0.8} color={q % 2 ? w.a : mix(w.a, inkOn(w.a), 0.12)} />}</Loop></Come>)}</>;
}

const DRAW: Partial<Record<Effect, ComponentType<Fx>>> = { glitch: Glitch, trip: Trip, lamp: Lamp, forest: Forest, clay: Clay, cut: Collage, wheel: Wheel, print: Print, stamp: Stamp };
