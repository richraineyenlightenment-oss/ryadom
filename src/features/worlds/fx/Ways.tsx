// Остальные способы заразить ленту. У каждого мира свой материал и своё поведение, а мест, размеров и громкости поровну у всех.
// Вещи автора стоят у боков целиком. Кромка карточки меняется, но слова и кнопки остаются свободны.
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, makeMutable, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Circle, ClipPath, Defs, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { body, usePoke } from '@/core/design/body';
import { useTheme } from '@/core/design/theme';
import { inkOn, mix, type World } from '@/core/design/worlds';
import { Motif } from '@/core/ui';
import { Come, Loop, useTurn } from './motion';
import { Fill, Piece } from './Piece';
import { cutAt, type Cut } from './scenes';
import { cutOf, dots, glaze, perf, petals, rand, shred, torn, wedge } from './shapes';
import { Gust, Thumb, seatsOf, type Rear, type Seat, type Stage } from './stage';

type Way = 'slap' | 'grow' | 'fall' | 'fade';
/** Вещи по местам. По очереди место меняет вещь, остальные стоят. */
function Places({ p, tall = 1, way, tilt = 0, children }: { p: Stage; tall?: number; way: Way; tilt?: number; children: (cut: Cut, seat: Seat, i: number) => ReactNode }) {
  const turn = useTurn(4600, p.calm), seats = seatsOf(p, tall), m = seats.length;
  return <>{seats.map((q, i) => { const n = i + m * Math.floor((turn + m - 1 - i) / m), cut = cutAt(p.scenes, n, p.seed), a = tilt * (i % 2 ? 1 : -1) * (0.6 + (n % 3) * 0.3); return cut ? <Come key={n} way={way} delay={turn ? 0 : 260 + i * 300} turn={a} calm={p.calm} style={{ left: q.x, top: q.y, width: q.s, height: q.s * tall }}><View testID="scene">{children(cut, q, n)}</View></Come> : null; })}</>;
}

// ---------- Бесконечная дверь: карточка на петлях, в воздухе открываются двери, за каждой вещь ----------
export function Doors(p: Stage) {
  const { w, card, W, calm } = p, metal = mix(w.a, '#ffffff', 0.62), edge = mix(w.a, '#000000', 0.35);
  return (
    <>
      <Places p={p} tall={1.3} way="grow">{(cut, q, n) => <DoorTo cut={cut} s={q.s} n={n} left={q.left} world={w} calm={calm} />}</Places>
      {card ? <>{[0.16, 0.78].map((t) => <Come key={t} way="fade" delay={500} calm={calm} style={{ left: 5, top: card.top + (card.bottom - card.top) * t, width: 15, height: 34, borderRadius: 4, backgroundColor: metal, boxShadow: `0 0 0 1.5px ${edge}, inset 0 -6px 6px -4px ${edge}`, alignItems: 'center', justifyContent: 'space-evenly' }}>{[0, 1, 2].map((i) => <View key={i} style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: edge }} />)}</Come>)}
        <Come way="grow" delay={760} calm={calm} style={{ left: W - 22, top: (card.top + card.bottom) / 2 + 26 }}><Gust by={70}><View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: metal, boxShadow: `0 0 0 1.5px ${edge}, inset 3px 3px 5px #ffffff, 0 4px 7px -2px #00000088`, alignItems: 'center', justifyContent: 'center' }}><View style={{ width: 3, height: 9, borderRadius: 2, backgroundColor: edge }} /></View></Gust></Come></> : null}
    </>
  );
}
function DoorTo({ cut, s, n, left, world, calm }: { cut: Cut; s: number; n: number; left: boolean; world: World; calm: boolean }) {
  const h = Math.round(s * 1.3), frame = n % 2 ? world.b : world.a, t = useSharedValue(calm ? 1 : 0), { wind } = body, side = left ? -1 : 1;
  useEffect(() => { t.value = calm ? 1 : withDelay(500, withTiming(1, { duration: 1100, easing: Easing.out(Easing.back(1.4)) })); }, [calm, t]);
  // Касание прикрывает двери, и они распахиваются снова.
  const leaf = useAnimatedStyle(() => ({ transform: [{ perspective: 420 }, { rotateY: `${side * 118 * Math.max(0, t.value - Math.abs(wind.value) * 0.8)}deg` }] }), [side]);
  return (
    <View style={{ width: s, height: h, borderTopLeftRadius: s / 2, borderTopRightRadius: s / 2, backgroundColor: frame, padding: 5, paddingBottom: 0, boxShadow: `0 0 0 1.5px ${mix(frame, '#000000', 0.35)}, 0 12px 20px -10px #000000aa` }}>
      <View style={{ flex: 1, borderTopLeftRadius: s / 2 - 5, borderTopRightRadius: s / 2 - 5, overflow: 'hidden' }}><Svg width={s - 10} height={h - 5}><Fill cut={cut} w={s - 10} h={h - 5} world={world} /></Svg><LinearGradient colors={['#00000066', '#00000000']} start={{ x: left ? 0 : 1, y: 0 }} end={{ x: left ? 0.4 : 0.6, y: 0 }} style={StyleSheet.absoluteFill} /></View>
      <Animated.View style={[{ position: 'absolute', left: 5, right: 5, top: 5, bottom: 0, borderTopLeftRadius: s / 2 - 5, borderTopRightRadius: s / 2 - 5, backgroundColor: mix(frame, '#ffffff', 0.25), transformOrigin: left ? 'left center' : 'right center', boxShadow: `inset 0 0 0 2px ${mix(frame, '#000000', 0.2)}` }, leaf]}><View style={{ position: 'absolute', [left ? 'right' : 'left']: 7, top: '54%', width: 7, height: 7, borderRadius: 4, backgroundColor: mix(frame, '#000000', 0.45) }} /></Animated.View>
    </View>
  );
}
/** Сзади коридор из проёмов: они начинаются от краёв экрана и уходят в глубину. */
export function DoorsBehind({ W, top, text, w, k, calm }: Rear) {
  const H = text - top + 40; return <View style={{ position: 'absolute', left: 0, top: 0, width: W, height: top + H, overflow: 'hidden' }}>{[0, 1, 2, 3, 4].slice(0, k > 0.5 ? 5 : 3).map((i) => <Arch key={i} i={i} W={W} H={top + H} color={i % 2 ? w.b : w.a} calm={calm} />)}</View>;
}
function Arch({ i, W, H, color, calm }: { i: number; W: number; H: number; color: string; calm: boolean }) {
  const t = useSharedValue(i / 5); useEffect(() => { t.value = i / 5; if (!calm) t.value = withSequence(withTiming(1, { duration: 15000 * (1 - i / 5), easing: Easing.linear }), withTiming(0, { duration: 0 }), withRepeat(withTiming(1, { duration: 15000, easing: Easing.linear }), -1)); }, [calm, i, t]);
  const move = useAnimatedStyle(() => ({ opacity: Math.min(1, t.value * 8, (1 - t.value) * 5) * 0.8, transform: [{ scale: 1.12 * (1 - t.value) ** 1.35 + 0.16 }] }));
  return <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: W, height: H * 1.02, borderWidth: 15, borderBottomWidth: 0, borderColor: color, borderTopLeftRadius: W * 0.46, borderTopRightRadius: W * 0.46 }, move]} />;
}

// ---------- Подъезд: лампа на датчике, вещи висят объявлениями, по рамке карточки идёт провод ----------
/** 1 лампа горит, 0 погасла. Один датчик на переднюю и заднюю часть. */
const lit = makeMutable(1);
export function Hall(p: Stage) {
  const { w, W, top, card, calm, k } = p, n = usePoke((s) => s.n), long = top + 46;
  // Датчик старый: лампа изредка гаснет на секунду и загорается сама, а от касания сразу.
  useEffect(() => { lit.value = calm ? 1 : withSequence(withTiming(1, { duration: 60 }), withTiming(0.55, { duration: 90 }), withTiming(1, { duration: 160 }), withRepeat(withSequence(withDelay(7000, withTiming(0, { duration: 450, easing: Easing.steps(2) })), withDelay(1100, withTiming(1, { duration: 200 }))), -1)); }, [n, calm]);
  const glass = useAnimatedStyle(() => ({ opacity: lit.value })), wire = useMemo(() => { if (!card) return null; const h = card.bottom - card.top, x = W - 10; let d = `M${W * 0.62} 1`; for (let i = W * 0.62; i < x - 22; i += 14) d += `L${i} ${Math.sin(i) * 1.6}`; d += `Q${x} 0 ${x} 22`; for (let y = 34; y < h * 0.8; y += 16) d += `L${x + Math.sin(y) * 1.6} ${y}`; return { d, h, x }; }, [card, W]);
  return (
    <>
      <Places p={p} tall={1.24} way="slap" tilt={5}>{(cut, q, i) => <Gust by={i % 2 ? 9 : -9} origin="top"><Notice cut={cut} s={q.s} i={i} world={w} /></Gust>}</Places>
      {wire && k > 0.5 ? <Come way="fade" delay={600} calm={calm} style={{ left: 0, top: card!.top }}><Svg width={W} height={wire.h} style={{ overflow: 'visible' }}><Path d={wire.d} stroke="#1c1a17" strokeWidth={3.4} fill="none" strokeLinecap="round" />{[0.3, 0.55].map((t) => <Rect key={t} x={wire.x - 5} y={wire.h * t} width={10} height={5} rx={1.5} fill="#8d8779" />)}<Rect x={wire.x - 9} y={wire.h * 0.8} width={17} height={27} rx={3} fill="#efe9d8" stroke="#8d8779" /><Rect x={wire.x - 4.5} y={wire.h * 0.8 + 6} width={8} height={15} rx={1.5} fill="#cfc7b2" /></Svg></Come> : null}
      <Come way="fade" delay={200} calm={calm} style={{ left: W / 2 - 24, top: 0, width: 48, height: long + 30 }}><Gust by={16} origin="top"><Loop kind="sway" ms={4300} by={5} calm={calm} style={{ width: 48, height: long + 30, transformOrigin: 'top' }}>
        <Svg width={48} height={long + 30}><Path d={`M24 0V${long - 16}`} stroke="#15120c" strokeWidth={2.6} /><Path d={`M17 ${long - 18}h14v13H17z`} fill="#15120c" /><Path d={`M19 ${long - 5}c-15 9-9 31 5 31s20-22 5-31z`} fill={mix(w.b, '#ffffff', 0.55)} stroke="#15120c" strokeWidth={1.4} /></Svg>
        <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, glass]}><Svg width={48} height={long + 30}><Path d={`M19 ${long - 5}c-15 9-9 31 5 31s20-22 5-31z`} fill="#fff3b0" stroke="#15120c" strokeWidth={1.4} /><Path d={`M20 ${long + 4}l3 8 3-8 3 8`} stroke="#e08a1c" strokeWidth={1.4} fill="none" /></Svg></Animated.View>
      </Loop></Gust></Come>
    </>
  );
}
function Notice({ cut, s, i, world }: { cut: Cut; s: number; i: number; world: World }) {
  const h = Math.round(s * 1.24), tabs = 5, gone = i % tabs;
  return (
    <View style={{ width: s, height: h }}>
      <View style={{ width: s, height: h - 17, backgroundColor: i % 2 ? '#fff7cf' : '#fffdf2', padding: 5, alignItems: 'center', justifyContent: 'center', boxShadow: '0 8px 12px -7px #000000aa' }}><Thumb cut={cut} size={Math.min(s - 10, h - 29)} path={cutOf('lamp', Math.min(s - 10, h - 29), i, rand(i))} world={world} /></View>
      <View style={{ flexDirection: 'row' }}>{Array.from({ length: tabs }, (_, q) => <View key={q} style={{ width: s / tabs - 1, marginRight: 1, height: q === gone ? 3 : 17, backgroundColor: i % 2 ? '#fff7cf' : '#fffdf2', alignItems: 'center', paddingTop: 4, transform: [{ rotate: `${((q * 7 + i) % 5) - 2}deg` }] }}>{q === gone ? null : <View style={{ width: 1.5, height: 9, backgroundColor: '#17130f66' }} />}</View>)}</View>
      <View style={{ position: 'absolute', left: s / 2 - 17, top: -7, width: 34, height: 14, backgroundColor: '#e9d9a0c9', transform: [{ rotate: `${(i % 3) * 5 - 5}deg` }] }} />
    </View>
  );
}
/** Сзади свет лампы и тени от него. Когда лампа гаснет, темнеет только воздух, текст остаётся как был. */
export function HallBehind({ W, top, text, card, k, calm }: Rear) {
  const D = W * 1.5, sway = useSharedValue(0), glow = useAnimatedStyle(() => ({ opacity: lit.value })), dusk = useAnimatedStyle(() => ({ opacity: (1 - lit.value) * (k > 0.5 ? 0.4 : 0.16) }));
  useEffect(() => { sway.value = calm ? 0 : withRepeat(withTiming(1, { duration: 2150, easing: Easing.inOut(Easing.sin) }), -1, true); }, [calm, sway]);
  const shade = useAnimatedStyle(() => ({ opacity: lit.value * 0.3, transform: [{ translateX: (0.5 - sway.value) * 34 }] }));
  return (
    <>
      <Animated.View style={[{ position: 'absolute', left: (W - D) / 2, top: top + 52 - D / 2 }, glow]}><Svg width={D} height={D}><Defs><RadialGradient id="hall"><Stop offset="0" stopColor="#fffbe0" stopOpacity={1} /><Stop offset=".3" stopColor="#fff0a8" stopOpacity={0.75} /><Stop offset="1" stopColor="#ffe9a0" stopOpacity={0} /></RadialGradient></Defs><Circle cx={D / 2} cy={D / 2} r={D / 2} fill="url(#hall)" /></Svg></Animated.View>
      {card ? <Animated.View style={[{ position: 'absolute', left: 16, width: W - 32, top: card.top + 16, height: card.bottom - card.top, borderRadius: 26, backgroundColor: '#1c1608' }, shade]} /> : null}
      <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: 0, height: text + 500, backgroundColor: '#1a1440' }, dusk]} />
    </>
  );
}

// ---------- Глина: вещи стоят на маленьких кругах и мнутся от касания, с карточки и сверху течёт глазурь ----------
export function Kiln(p: Stage) {
  const { w, W, card, k, calm, seed, top, scenes } = p, coat = mix(w.b, '#ffffff', 0.12), pour = useMemo(() => ({ card: glaze(W - 26, 1 + k * 3, rand(`${seed}k`)), sky: glaze(W, 1 + k * 4, rand(`${seed}s`)) }), [W, k, seed]);
  const Drip = ({ d, wide }: { d: string; wide: number }) => <Svg width={wide} height={36}><Path d={d} fill={coat} /><Path d={d} fill="none" stroke="#ffffff" strokeOpacity={0.6} strokeWidth={2.2} strokeDasharray="22 54" transform="translate(3 -4)" /></Svg>;
  return (
    <>
      <Come way="pour" delay={200} calm={calm} style={{ left: 0, top: top - 12 }}>{top ? <View style={{ position: 'absolute', left: 0, right: 0, bottom: 35, height: top, backgroundColor: coat }} /> : null}<Drip d={pour.sky} wide={W} /></Come>
      <Places p={p} tall={1.16} way="grow">{(cut, q, n) => <Pot cut={cut} s={q.s} n={n} world={w} calm={calm} solo={scenes.length < 2} />}</Places>
      {card && k > 0.5 ? <View style={{ position: 'absolute', left: 13, top: card.top - 6, height: 36, width: W - 26, overflow: 'hidden', borderTopLeftRadius: 24, borderTopRightRadius: 24 }}><Come way="pour" delay={700} calm={calm} style={{ left: 0, top: 0 }}><Drip d={pour.card} wide={W - 26} /></Come></View> : null}
    </>
  );
}
function Pot({ cut, s, n, world, calm, solo }: { cut: Cut; s: number; n: number; world: World; calm: boolean; solo: boolean }) {
  // У автора с одной вещью это та же вещь в разных пробах: вытянутая, приплюснутая, в другую сторону.
  const D = s * 0.98, { wind } = body, r = rand(n * 7 + 3), wide = 0.84 + r() * 0.3, flip = solo && n % 2 ? -1 : 1, squash = useAnimatedStyle(() => ({ transform: [{ scaleX: flip * wide * (1 + wind.value * 0.3) }, { scaleY: (1 / Math.sqrt(wide)) * (1 - wind.value * 0.34) }] }), [wide, flip]);
  return (
    <View style={{ width: s, height: s * 1.16, alignItems: 'center', justifyContent: 'flex-end' }}>
      <View style={{ position: 'absolute', bottom: -D * 0.33, width: D, height: D, transform: [{ scaleY: 0.32 }] }}><Loop kind="spin" ms={2600 + n * 130} calm={calm}><Svg width={D} height={D} viewBox="-50 -50 100 100"><Circle r={49} fill={mix(world.a, '#2b1206', 0.45)} /><Circle r={43} fill={mix(world.a, '#ffe8cd', 0.35)} /><Circle r={31} fill="none" stroke={mix(world.a, '#4a2413', 0.4)} strokeWidth={3} /><Circle r={18} fill="none" stroke={mix(world.a, '#4a2413', 0.4)} strokeWidth={3} /><Path d="M0 0 40-14 43 6zM0 0-38 18-42-4z" fill="#ffffff" fillOpacity={0.4} /></Svg></Loop></View>
      <Animated.View style={[{ marginBottom: s * 0.12, transformOrigin: 'bottom' }, squash]}><Thumb cut={cut} size={s * 0.86} path={cutOf('clay', s * 0.86, n, r)} world={world} whole /></Animated.View>
    </View>
  );
}

// ---------- Вырезки: рваная бумага и скотч ----------
export function Scraps(p: Stage) {
  const { W, card, k, calm, seed, w } = p, strip = useMemo(() => shred(W - 40, 13, rand(`${seed}p`)), [W, seed]);
  return (
    <>
      <Places p={p} way="slap" tilt={8}>{(cut, q, n) => <Gust by={n % 2 ? 11 : -11}><Scrap cut={cut} s={q.s} n={n} seed={seed} world={w} /></Gust>}</Places>
      {card && k > 0.5 ? <><Come way="fade" delay={500} calm={calm} style={{ left: 20, top: card.top - 11 }}><Svg width={W - 40} height={13}><Path d={strip} fill="#fffdf6" /></Svg></Come>{([[2, 0, -42, w.a], [W - 58, 0, 40, w.b], [W - 56, card.bottom - card.top - 20, -40, w.a]] as const).map(([x, y, a, color], i) => <Come key={i} way="slap" delay={700 + i * 160} turn={a} calm={calm} style={{ left: x, top: card.top + y - 4, width: 54, height: 17, backgroundColor: `${mix(color, '#ffffff', 0.35)}d9` }}>{null}</Come>)}</> : null}
    </>
  );
}
function Scrap({ cut, s, n, seed, world }: { cut: Cut; s: number; n: number; seed: string; world: World }) { const d = useMemo(() => { const r = rand(`${seed}${n}`); return { edge: torn(s, s, r, 0, 5), path: torn(s, s, r, 6, 5) }; }, [s, n, seed]); return <View style={{ boxShadow: '0 10px 14px -10px #000000' }}><Piece cut={cut} w={s} path={d.path} edge={d.edge} world={world} /><View style={{ position: 'absolute', left: s / 2 - 19, top: -7, width: 38, height: 15, backgroundColor: `${mix(n % 2 ? world.a : world.b, '#ffffff', 0.4)}cc`, transform: [{ rotate: `${(n % 3) * 7 - 7}deg` }] }} /></View>; }

// ---------- Калейдоскоп: вещь складывается в розетки, они зацеплены за рамку карточки ----------
export function Mirrors(p: Stage) {
  const { W, card, k, calm, w } = p, spin = (s: number, i: number) => <Loop kind="spin" ms={26000 + i * 7000} by={i % 2 ? -1 : 1} calm={calm}><Svg width={s} height={s} viewBox={`${-s / 2} ${-s / 2} ${s} ${s}`}><Path d={petals(s / 2, 12, 0.7)} fill={i % 2 ? w.a : w.b} stroke="#ffffff" strokeOpacity={0.6} /><Path d={petals(s / 3, 12, 0.6)} fill={i % 2 ? w.b : w.a} /></Svg></Loop>;
  return (
    <>
      <Places p={p} way="grow">{(cut, q, n) => <Gust by={n % 2 ? 80 : -80}><Loop kind="spin" ms={30000} by={n % 2 ? 1 : -1} calm={calm}><Rose cut={cut} s={q.s} world={w} /></Loop></Gust>}</Places>
      {card && k > 0.5 ? ([[-12, 0.02, 44], [W - 30, 0.4, 40], [-16, 0.7, 40]] as const).map(([x, t, s], i) => <Come key={i} way="grow" delay={500 + i * 200} calm={calm} style={{ left: x + (x < 0 ? -10 : 10), top: card.top + (card.bottom - card.top) * t - s / 2 }}>{spin(s, i)}</Come>) : null}
    </>
  );
}
function Rose({ cut, s, world }: { cut: Cut; s: number; world: World }) {
  const R = s / 2, n = 8, id = `rose${cut.scene.key}${Math.round(cut.x * 99)}`.replace(/\W/g, '');
  return <Svg width={s} height={s} viewBox={`${-R} ${-R} ${s} ${s}`}><Defs><ClipPath id={id}><Path d={wedge(R, n)} /></ClipPath><ClipPath id={`${id}c`}><Circle r={R - 1.5} /></ClipPath></Defs><Circle r={R} fill="#ffffff" /><G clipPath={`url(#${id}c)`}>{Array.from({ length: n }, (_, i) => <G key={i} transform={`rotate(${(i * 360) / n}) scale(1 ${i % 2 ? -1 : 1})`}><G clipPath={`url(#${id})`}><G transform={`translate(0 ${-R * 0.55})`}><Fill cut={cut} w={R * 1.1} h={R * 1.1} world={world} /></G></G></G>)}</G></Svg>;
}

// ---------- Печать: краски не совпали, по краям метки типографии ----------
export function Offset(p: Stage) {
  const { W, card, k, calm, w } = p, dark = useTheme().dark ? '#ffffff' : '#17130f', mark = (x: number, y: number, i: number) => <Come key={i} way="fade" delay={500 + i * 120} calm={calm} style={{ left: x, top: y }}><Svg width={20} height={20}><Circle cx={10} cy={10} r={5.5} stroke={dark} strokeWidth={1.4} fill="none" /><Path d="M10 0v20M0 10h20" stroke={dark} strokeWidth={1.4} /></Svg></Come>;
  return (
    <>
      <Places p={p} way="slap" tilt={3}>{(cut, q, n) => <Plates cut={cut} s={q.s} n={n} world={w} />}</Places>
      {card && k > 0.5 ? <>{[mark(1, card.top - 9, 0), mark(W - 21, card.top - 9, 1), mark(W - 21, card.bottom - 11, 2)]}<Come way="fade" delay={800} calm={calm} style={{ left: 1, top: card.top + 60 }}>{[w.a, mix(w.a, '#ffffff', 0.5), w.b, mix(w.b, '#ffffff', 0.5), '#17130f', '#ffffff'].map((c, i) => <View key={i} style={{ width: 12, height: 17, backgroundColor: c }} />)}</Come></> : null}
    </>
  );
}
function Plates({ cut, s, n, world }: { cut: Cut; s: number; n: number; world: World }) {
  const d = useMemo(() => dots(s - 10, s - 10), [s]), { wind } = body, off = (x: number, y: number) => ({ x, y }), one = off(-5, 4), two = off(5, -4);
  const a = useAnimatedStyle(() => ({ transform: [{ translateX: one.x * (1 + wind.value * 3) }, { translateY: one.y * (1 + wind.value * 3) }] })), b = useAnimatedStyle(() => ({ transform: [{ translateX: two.x * (1 + wind.value * 3) }, { translateY: two.y * (1 + wind.value * 3) }] })), box = { position: 'absolute' as const, left: 5, top: 5, width: s - 10, height: s - 10 };
  return <View style={{ width: s, height: s }}><Animated.View style={[box, { backgroundColor: world.a }, a]} /><Animated.View style={[box, { backgroundColor: world.b }, b]} /><View style={box}><Piece cut={cut} w={s - 10} path={`M0 0H${s - 10}V${s - 10}H0z`} world={world} /><Svg width={s - 10} height={s - 10} style={{ position: 'absolute' }}><Path d={d} fill={n % 2 ? world.b : world.a} fillOpacity={0.85} /></Svg></View></View>;
}

// ---------- Почта: вещи стали марками, на карточке штемпель со знаком автора ----------
export function Post(p: Stage) {
  const { W, card, k, calm, w } = p, ink = mix(w.a, '#17130f', 0.35);
  return (
    <>
      <Places p={p} tall={1.18} way="slap" tilt={6}>{(cut, q, n) => <Gust by={n % 2 ? 8 : -8}><Postage cut={cut} s={q.s} n={n} world={w} ink={ink} /></Gust>}</Places>
      {card && k > 0.5 ? <Come way="slap" delay={900} turn={-12} calm={calm} style={{ left: W - 92, top: card.top - 32 }}><Mark size={70} ink={ink} world={w} /></Come> : null}
    </>
  );
}
function Mark({ size, ink, world }: { size: number; ink: string; world: World }) { return <View style={{ width: size * 1.5, height: size, opacity: 0.82 }}><Svg width={size * 1.5} height={size} viewBox="0 0 105 70"><Circle cx={35} cy={35} r={31} stroke={ink} strokeWidth={2.6} fill="none" /><Circle cx={35} cy={35} r={21} stroke={ink} strokeWidth={1.6} fill="none" />{[18, 28, 38, 48].map((y) => <Path key={y} d={`M64 ${y}q6-5 12 0t12 0 12 0`} stroke={ink} strokeWidth={2.4} fill="none" />)}</Svg><View style={{ position: 'absolute', left: size * 0.31, top: size * 0.31 }}><Motif world={world} size={size * 0.38} color={ink} /></View></View>; }
function Postage({ cut, s, n, world, ink }: { cut: Cut; s: number; n: number; world: World; ink: string }) {
  const h = Math.round(s * 1.18), d = useMemo(() => perf(s, h), [s, h]), paper = '#fffdf6', b = n % 2 ? world.a : world.b;
  return <View style={{ width: s, height: h }}><Svg width={s} height={h} style={{ position: 'absolute' }}><Path d={d} fill="#00000033" transform="translate(1.5 3)" /><Path d={d} fill={paper} /><Rect x={7} y={7} width={s - 14} height={h - 14} fill={mix(b, '#ffffff', 0.55)} /></Svg><View style={{ position: 'absolute', left: 9, top: 9, width: s - 18, height: h - 18, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}><Thumb cut={cut} size={s - 18} path={`M0 0H${s - 18}V${s - 18}H0z`} world={world} /></View><View style={{ position: 'absolute', right: -14, bottom: -8, transform: [{ rotate: `${(n % 5) * 9 - 18}deg` }] }}><Mark size={s * 0.42} ink={inkOn(b) === '#ffffff' ? ink : '#17130f'} world={world} /></View></View>;
}
