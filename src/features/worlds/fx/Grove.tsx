// Лес в ленте: интерфейс зарастает. Сучья входят с разных сторон экрана, на них качаются вещи автора, по карточке ползёт плющ, на панели растут грибы.
// Листья держатся полей и кромок, поэтому слова и кнопки свободны.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import { body, usePoke } from '@/core/design/body';
import { ThingArt } from '@/core/ui';
import type { World } from '@/core/design/worlds';
import type { Stage } from './Crash';
import { Come, Loop } from './motion';
import { Piece } from './Piece';
import { cutAt, type Cut } from './scenes';
import { LEAF, VEINS, bough, cutOf, ivy, leafColor, rand, type Leaf } from './shapes';

function Leaves({ list }: { list: Leaf[] }) { return <>{list.map((l, i) => <G key={i} transform={`translate(${l.x} ${l.y}) rotate(${l.turn}) scale(${l.size / 48})`}><Path d={LEAF} fill={l.color} transform="translate(0 -17)" /><Path d={VEINS} stroke="#10240c" strokeOpacity={0.45} strokeWidth={1.6} fill="none" transform="translate(0 -17)" /></G>)}</>; }
/** Порыв ветра после касания. by: насколько сильно кусок отклоняется, в градусах. */
function Gust({ by, origin, children, style }: { by: number; origin: string; children: ReactNode; style?: ViewStyle }) { const { wind } = body, move = useAnimatedStyle(() => ({ transform: [{ rotate: `${wind.value * by}deg` }] }), [by]); return <Animated.View style={[style, { transformOrigin: origin }, move]}>{children}</Animated.View>; }
/** Вещь висит на верёвке. Целую вещь видно целиком, кусок вещи лежит в круглой рамке. */
function Hang({ cut, x, y, long, size, i, calm, world }: { cut: Cut; x: number; y: number; long: number; size: number; i: number; calm: boolean; world: World }) {
  const whole = cut.zoom < 1.2 && cut.scene.thing;
  return (
    <View style={{ position: 'absolute', left: x - size / 2, top: y, width: size }}><Gust by={i % 2 ? -13 : 13} origin="top"><Loop kind="sway" ms={3100 + i * 640} by={i % 2 ? 6 : -5} calm={calm} style={{ transformOrigin: 'top', alignItems: 'center' }}>
      <View style={{ width: 2, height: long, backgroundColor: '#6b4a26' }} />
      <View testID="scene" style={{ marginTop: -3 }}>{whole ? <ThingArt thing={whole} width={size} max={size * 1.12} /> : <View style={{ backgroundColor: '#fffdf6', borderRadius: size, padding: 4, boxShadow: '0 8px 16px -8px #10240c' }}><Piece cut={cut} w={size - 12} path={cutOf('print', size - 12, 0, rand(i))} world={world} /></View>}</View>
      <View style={{ position: 'absolute', top: long - 8, left: size / 2 - 3 }}><Svg width={22} height={16} viewBox="0 0 50 34"><Path d={LEAF} fill="#4b8a2a" /></Svg></View>
    </Loop></Gust></View>
  );
}
interface Limb { left: boolean; y: number; long: number; thick: number; tilt: number; /** Где на суку висит вещь. */ t: number; cord: number; size: number }
function Bough({ b, i, W, calm, seed, cut, world }: { b: Limb; i: number; W: number; calm: boolean; seed: string; cut: Cut | null; world: World }) {
  const d = useMemo(() => bough(b.long, b.thick, rand(`${seed}b${i}`)), [b.long, b.thick, seed, i]), PAD = 60, w = b.long + 40, h = PAD * 2, side = b.left ? 1 : -1, a = (b.tilt * Math.PI) / 180, [px, py] = d.at(b.t), hx = px * Math.cos(a) - py * Math.sin(a), hy = px * Math.sin(a) + py * Math.cos(a);
  return (
    <Come way="grow" delay={120 + i * 260} calm={calm} style={{ left: b.left ? -6 : W + 6 - w, top: b.y - PAD, width: w, height: h, transformOrigin: b.left ? 'left center' : 'right center' }}>
      <Gust by={b.left ? 3 : -3} origin={b.left ? 'left center' : 'right center'}><Loop kind="sway" ms={5600 + i * 900} by={1.2} calm={calm} style={{ width: w, height: h, transformOrigin: b.left ? 'left center' : 'right center' }}>
        {cut ? <Hang cut={cut} x={b.left ? hx : w - hx} y={PAD + hy} long={b.cord} size={b.size} i={i} calm={calm} world={world} /> : null}
        <View style={{ position: 'absolute', left: 0, top: 0, transform: [{ scaleX: side }] }}><Svg width={w} height={h} style={{ overflow: 'visible' }}><G transform={`translate(0 ${PAD}) rotate(${b.tilt})`}><Path d={d.sprigs} stroke="#5b3d20" strokeWidth={2.2} strokeLinecap="round" fill="none" /><Path d={d.wood} fill="#6b4726" /><Path d={d.shade} stroke="#3a2512" strokeWidth={1.6} fill="none" /><Leaves list={d.leaves} /></G></Svg></View>
      </Loop></Gust>
    </Come>
  );
}
const CAPS = [['#d8432f', '#fff6ea'], ['#b8552a', '#ffe9cf'], ['#c9a227', '#fff6d8']];
function Toadstool({ size, n }: { size: number; n: number }) { const [cap, dot] = CAPS[n % 3]; return <Svg width={size} height={size} viewBox="0 0 40 40"><Path d="M16 20h8l2 19H14z" fill="#f4ead6" /><Path d="M16 20h8l.6 5h-9z" fill="#d9c8a6" /><Path d="M2 21C3 8 11 2 20 2s17 6 18 19c-10 4-26 4-36 0z" fill={cap} /><Circle cx={13} cy={11} r={3} fill={dot} /><Circle cx={25} cy={8} r={2.4} fill={dot} /><Circle cx={29} cy={16} r={2.8} fill={dot} /><Ellipse cx={19} cy={17} rx={2} ry={1.6} fill={dot} /></Svg>; }

/** Плющ идёт по самой рамке карточки: с одного нижнего угла вверх и по верхнему краю, с другого до середины. */
function Ivy({ W, card, k, calm, seed }: Stage & { card: { top: number; bottom: number } }) {
  const full = k > 0.5, PAD = 24, H = card.bottom - card.top + PAD * 2;
  const vines = useMemo(() => {
    const R = 20, step = 13, side = (x: number, from: number, to: number): [number, number][] => Array.from({ length: Math.max(2, Math.round((from - to) / step)) }, (_, i, n = Math.max(2, Math.round((from - to) / step))) => [x, from + ((to - from) * i) / (n - 1)]), h = card.bottom - card.top, L = 11, Q = W - 11;
    const arc = (cx: number, cy: number, a: number, b: number): [number, number][] => [0.25, 0.5, 0.75].map((t) => { const q = a + (b - a) * t; return [cx + Math.cos(q) * R, cy + Math.sin(q) * R]; }), over = Array.from({ length: Math.round((W * (full ? 0.44 : 0.16)) / step) }, (_, i): [number, number] => [L + R + i * step, 0]);
    return [ivy([...side(L, h * (full ? 0.94 : 0.4), R), ...arc(L + R, R, Math.PI, Math.PI * 1.5), ...over], rand(`${seed}v`)), ...(full ? [ivy([...side(Q, h * 0.98, h * 0.42)], rand(`${seed}u`))] : [])];
  }, [seed, W, card.top, card.bottom, full]);
  return <>{vines.map((v, i) => <Come key={i} way="fade" delay={500 + i * 500} calm={calm} style={{ left: 0, top: card.top - PAD }}><Svg width={W} height={H}><G transform={`translate(0 ${PAD})`}><Path d={v.stem} stroke="#4f3a1c" strokeWidth={2.6} strokeLinecap="round" fill="none" /><Leaves list={v.leaves} /></G></Svg></Come>)}</>;
}
/** Коснулись страницы: с веток над пальцем сыплются листья. */
function Falling({ W }: { W: number }) {
  const { n, x } = usePoke(), [start] = useState(n); if (n === start) return null; const r = rand(`l${n}`);
  return <>{Array.from({ length: 6 }, (_, i) => <Drop key={`${n}-${i}`} x={i < 3 ? x + (r() - 0.5) * 120 : r() * W} y={90 + r() * 130} size={16 + r() * 12} color={leafColor(r)} drift={(r() - 0.5) * 90} ms={1500 + r() * 1300} />)}</>;
}
function Drop({ x, y, size, color, drift, ms }: { x: number; y: number; size: number; color: string; drift: number; ms: number }) {
  const t = useSharedValue(0); useEffect(() => { t.value = withTiming(1, { duration: ms, easing: Easing.in(Easing.quad) }); }, [ms, t]);
  const move = useAnimatedStyle(() => ({ opacity: Math.min(1, (1 - t.value) * 4), transform: [{ translateX: Math.sin(t.value * 7) * 16 + t.value * drift }, { translateY: t.value * 420 }, { rotate: `${drift * 2 + t.value * 300}deg` }] }));
  return <Animated.View style={[{ position: 'absolute', left: x, top: y }, move]}><Svg width={size} height={size * 0.62} viewBox="0 0 50 31"><Path d={LEAF} fill={color} /></Svg></Animated.View>;
}
export function Grove(p: Stage) {
  const { W, low, top, text, k, calm, seed, w, scenes, card } = p, full = k > 0.5, up = top + 66, room = text - 4 - up;
  useEffect(() => { body.sag.value = calm ? 0 : withDelay(700, withSpring(full ? 1 : 0.4, { damping: 5, stiffness: 60 })); return () => { body.sag.value = withTiming(0, { duration: 300 }); }; }, [calm, full]);
  const size = Math.round(Math.max(50, Math.min(92, W * 0.235, room * 0.46)) * (full ? 1 : 0.85)), tall = room > 224;
  const limbs: Limb[] = [{ left: true, y: up + 20, long: W * 0.46, thick: 14, tilt: 7, t: 0.3, cord: 14, size }, { left: false, y: up + Math.max(24, room * 0.3), long: W * 0.42, thick: 13, tilt: -9, t: 0.33, cord: 18, size }, { left: true, y: up + room * (tall ? 0.54 : 0.86), long: W * 0.3, thick: 9, tilt: tall ? -6 : -22, t: 0.42, cord: 12, size: Math.round(size * 0.86) }];
  // Последний сук без вещи: он только закрывает нижний правый угол.
  if (tall) limbs.push({ left: false, y: up + room * 0.96, long: W * 0.32, thick: 9, tilt: 14, t: 0, cord: 0, size: 0 });
  if (room < 60) return null;
  return (
    <>
      {calm ? null : <Falling W={W} />}
      {card ? <Ivy {...p} card={card} /> : null}
      {limbs.slice(0, full ? 4 : 1).map((b, i) => <Bough key={i} b={b} i={i} W={W} calm={calm} seed={seed} world={w} cut={b.size && (i < 2 || tall) ? cutAt(scenes, i, seed) : null} />)}
      {([[0.3, 28], [0.35, 19], [0.68, 24], [0.95, 30]] as const).slice(0, full ? 4 : 1).map(([x, s], i) => <Come key={`m${i}`} way="grow" delay={1100 + i * 160} turn={i % 2 ? 7 : -6} calm={calm} style={{ left: W * x - s / 2, top: low - s + 7, transformOrigin: 'bottom' }}><Toadstool size={s} n={i} /></Come>)}
    </>
  );
}
/** Сзади, на плакате: ещё пара сучьев в глубине. Из-под вещи ничего не растёт. */
export function GroveBehind({ W, top, text, k, calm, seed, w }: Omit<Stage, 'H' | 'low' | 'scenes'>) {
  const up = top + 60, room = text - up;
  return <View style={{ opacity: 0.75 }}>{([{ left: false, y: up + room * 0.72, long: W * 0.44, thick: 10, tilt: 8 }, { left: true, y: up + room * 0.34, long: W * 0.38, thick: 9, tilt: -12 }] as const).slice(0, k > 0.5 ? 2 : 1).map((b, i) => <Bough key={i} b={{ ...b, t: 0, cord: 0, size: 0 }} i={i + 5} W={W} calm={calm} seed={`${seed}z`} cut={null} world={w} />)}</View>;
}
