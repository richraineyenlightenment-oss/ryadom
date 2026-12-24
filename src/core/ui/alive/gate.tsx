// Проход между местами. То, на что нажали, набухает комком и закрывает экран, под ним меняется место, потом глина рвётся, и в рваном лепном окне стоит новое. Буква C проходит так же, только растёт буквой.
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedProps, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';
import { create } from 'zustand';
import { useMood, useTheme } from '../../design/theme';
import { mix } from '../../design/worlds';
import { useWidth } from '../thing';
import { Grain, Strand, useGrain } from './Rope';
import { ball, dint, knead, line, pose, ropes, slab, touch, type Ring, type Rope } from './clay';
import { gateOf } from './suits';

export interface Box { x: number; y: number; w: number; h: number }
interface Pass { n: number; /** Буква, если проходим сквозь неё. */ ch: string; box: Box; color: string; /** Цвет, в который комок переходит по дороге. */ to: string; /** Короче: дорога назад. */ quick?: boolean; /** Своя форма вместо прямоугольника. */ from?: Ring; /** Что было написано на комке: сходит, пока он тянется. */ art?: ReactNode; then: () => void }
export const useGate = create<{ pass: Pass | null }>(() => ({ pass: null }));
let count = 0;
const start = (pass: Omit<Pass, 'n'>) => { if (useGate.getState().pass) return; if (useMood.getState().calm) return pass.then(); useGate.setState({ pass: { ...pass, n: ++count } }); };
/** Пройти сквозь букву ch, которая стоит в box (точки экрана). then: сменить экран, пока всё закрыто цветом. */
export function passThrough(ch: string, box: Box, color: string, then: () => void) { start({ ch, box, color, to: color, then }); }
/** Перетечь из box в новое место. color: цвет того, на что нажали, to: цвет, который останется перед новым местом. */
export function flowThrough(box: Box, color: string, to: string, then: () => void, more: { quick?: boolean; from?: Ring; art?: ReactNode } = {}) { tint = to; start({ ch: '', box, color, to, then, ...more }); }
let tint = '#2a1bff';
/** Перетечь туда или обратно из того места, где палец. Без to комок того же цвета, в каком человек сюда пришёл. */
export function flowFrom(color: string, then: () => void, to?: string) { const { x, y } = touch; start({ ch: '', box: { x: x - 24, y: y - 24, w: 48, h: 48 }, color, to: to ?? tint, quick: true, from: ball(x, y, 24, 24, 1), then }); }
export function Gate() { const pass = useGate((s) => s.pass); return !pass ? null : pass.ch ? <Grow key={pass.n} pass={pass} /> : <Swell key={pass.n} pass={pass} />; }

const Clay = Animated.createAnimatedComponent(Path), done = () => useGate.setState({ pass: null });
/** Окно, которое рвётся в глине: дыра растёт из места, на которое нажали, по краю идёт толстый валик, вокруг шевелятся обрывки. */
function useHole(box: Box) {
  const W = useWidth(), H = useWindowDimensions().height, [seed] = useState(() => Math.random() * 6), out = useSharedValue(0), edge = `M-90 -90H${W + 90}V${H + 90}H-90Z`;
  const [[a, b]] = useState(() => { const x = W / 2 + (box.x + box.w / 2 - W / 2) * 0.5, y = H / 2 + (box.y + box.h / 2 - H / 2) * 0.4; return [ball(x, y, 3, 3, seed), ball(W / 2, H / 2, W * 0.95 + 60, H * 0.8 + 60, seed)]; });
  // Дыра идёт позами, как при покадровой съёмке, и в каждой позе край помят чуть иначе.
  const rag = useDerivedValue(() => (out.value <= 0.002 ? '' : line(dint(knead(a, b, 0.34 + 0.66 * pose(out.value, 7), seed + 2, 0.45, Math.min(W, 500) * 0.15), 5, Math.floor(out.value * 7)))));
  return { W, H, seed, out, rag, a, b, wall: () => { 'worklet'; return `${edge}${rag.value}`; } };
}
function Frame({ hole: { W, H, out, rag, a, b, seed }, color }: { hole: ReturnType<typeof useHole>; color: string }) {
  const grain = useGrain(), [bits] = useState(() => Array.from({ length: 11 }, (_, i): Rope => { const t = (i / 11) * Math.PI * 2 + seed; return { x: Math.cos(t), y: Math.sin(t), head: t + 1.6, curl: (i % 2 ? 1 : -1) * (1 + (i % 3) * 1.6), wig: 0.1, long: 34 + (i % 4) * 16, late: 0, seed: i }; }));
  // Обрывки держатся чуть дальше края окна и уходят за экран вместе с ним.
  const worms = useDerivedValue(() => { const q = pose(out.value, 7); if (out.value <= 0.002) return ''; const cx = a[0] + (W / 2 - a[0]) * q, cy = a[1] + (H / 2 - a[1]) * q, rx = 60 + (b[0] < 0 ? W : W) * 0.95 * q, ry = 90 + H * 0.85 * q; return ropes(bits.map((o) => ({ ...o, x: cx + o.x * rx, y: cy + o.y * ry })), 1, Math.floor(out.value * 7) * 1.7); });
  return <><Grain id={grain} /><Strand d={worms} w={13} color={color} grain={grain} /><Strand d={rag} w={24} color={color} grain={grain} /></>;
}
function Swell({ pass: { box, color, to, quick, from, art, then } }: { pass: Pass }) {
  const c = useTheme(), hole = useHole(box), { W, H, seed, out, wall } = hole, grain = useGrain(), p = useSharedValue(0), [a] = useState(() => from ?? slab(box.x, box.y, box.w, box.h, 14)), [b] = useState(() => slab(-70, -70, W + 140, H + 140, 20, a.length / 2));
  useEffect(() => {
    const swap = () => { then(); out.value = 0.001; out.value = (withTiming(1, { duration: quick ? 460 : 640, easing: Easing.in(Easing.sin) }, (ok) => { if (ok) runOnJS(done)(); })); };
    p.value = withTiming(1, { duration: quick ? 300 : 520, easing: Easing.bezier(0.45, 0, 0.35, 1) }, (ok) => { if (ok) runOnJS(swap)(); });
    // Если анимацию прервали, экран не должен остаться закрытым.
    const id = setTimeout(done, 2600); return () => clearTimeout(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Цвет сходит вторым слоем поверх первого: цвет самой линии на вебе не оживает.
  const form = useDerivedValue(() => (out.value > 0 ? wall() : line(dint(knead(a, b, pose(p.value, quick ? 5 : 7), seed, 0.55, Math.min(W, 500) * 0.14), 4 * Math.min(1, p.value * 6), Math.floor(p.value * 7))))), first = useAnimatedProps(() => ({ d: p.value >= 1 ? '' : form.value })), over = useAnimatedProps(() => ({ d: form.value, opacity: Math.max(0, Math.min(1, (p.value - 0.66) / 0.28)) })), side = useAnimatedProps(() => ({ d: p.value >= 1 ? '' : form.value }));
  const words = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - p.value * 3.2), transform: [{ scaleX: 1 + 0.5 * p.value }, { scaleY: 1 + 1.1 * p.value }] }));
  return <View pointerEvents="auto" aria-hidden style={[StyleSheet.absoluteFill, { zIndex: 60, overflow: 'hidden' }]}><Svg width={W} height={H}>
    <Grain id={grain} /><G transform="translate(7 10)"><Clay animatedProps={side} fill={mix(color, '#140a3c', 0.6)} stroke="#000000" strokeWidth={3} /></G><Clay animatedProps={first} fill={color} stroke="#000000" strokeWidth={2} /><Clay animatedProps={first} fill={`url(#${grain})`} fillOpacity={0.3} />
    <Clay animatedProps={over} fill={c.back} fillRule="evenodd" /><Frame hole={hole} color={to} />
  </Svg>{art ? <Animated.View style={[{ position: 'absolute', left: box.x, top: box.y, width: box.w, height: box.h }, words]}>{art}</Animated.View> : null}</View>;
}

function Grow({ pass: { ch, box, color, then } }: { pass: Pass }) {
  const hole = useHole(box), { W, H, out, wall } = hole, { d, heart: [hx, hy, hr] } = gateOf(ch), p = useSharedValue(0);
  // Рисуем букву крупно и уменьшаем: при росте край остаётся чётким.
  const big = 4, w = box.w * big, h = box.h * big, r = (hr / 200) * Math.min(box.w, box.h), most = (Math.hypot(W, H) * 0.56) / r, cx = box.x + (hx / 200) * box.w, cy = box.y + (hy / 200) * box.h;
  useEffect(() => {
    const swap = () => { then(); out.value = 0.001; out.value = withDelay(60, withTiming(1, { duration: 620, easing: Easing.in(Easing.sin) }, (ok) => { if (ok) runOnJS(done)(); })); };
    p.value = withTiming(1, { duration: 620, easing: Easing.in(Easing.cubic) }, (ok) => { if (ok) runOnJS(swap)(); });
    // Если анимацию прервали, экран не должен остаться закрытым.
    const id = setTimeout(done, 2600); return () => clearTimeout(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const style = useAnimatedStyle(() => { const s = Math.exp(Math.log(most) * p.value) / big, q = Math.min(1, p.value * 1.5), x = cx + (W / 2 - cx) * q, y = cy + (H / 2 - cy) * q; return { transform: [{ translateX: x - (hx / 200) * w * s }, { translateY: y - (hy / 200) * h * s }, { scale: s }] }; });
  const letter = useAnimatedStyle(() => ({ opacity: out.value > 0 ? 0 : 1 })), rest = useAnimatedProps(() => ({ d: out.value > 0 ? wall() : p.value > 0.985 ? `M0 0H${W}V${H}H0Z` : '' }));
  return (
    <View pointerEvents="auto" aria-hidden style={[StyleSheet.absoluteFill, { zIndex: 60, overflow: 'hidden' }]}>
      <Animated.View style={[StyleSheet.absoluteFill, letter]}><Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: w, height: h, transformOrigin: '0 0' }, style]}><Svg width={w} height={h} viewBox="0 0 200 200" preserveAspectRatio="none"><Path d={d} fill={color} /></Svg></Animated.View></Animated.View>
      <Svg width={W} height={H} style={StyleSheet.absoluteFill}><Clay animatedProps={rest} fill={color} fillRule="evenodd" /><Frame hole={hole} color={mix(color, '#ffffff', 0.35)} /></Svg>
    </View>
  );
}
