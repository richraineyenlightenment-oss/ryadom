// Проход сквозь букву: буква вырастает на весь экран, под ней меняется место, и её цвет растворяется.
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { create } from 'zustand';
import { useMood, useTheme } from '../../design/theme';
import { gateOf } from './suits';
import { useWidth } from '../thing';

export interface Box { x: number; y: number; w: number; h: number }
interface Pass { n: number; ch: string; box: Box; color: string; then: () => void; /** Не буква, а окно: оно растягивается до экрана вместе с тем, что в нём видно. */ art?: ReactNode }
export const useGate = create<{ pass: Pass | null }>(() => ({ pass: null }));
let count = 0;
/** Пройти сквозь букву ch, которая стоит в box (точки экрана). then: сменить экран, пока всё закрыто цветом. */
export function passThrough(ch: string, box: Box, color: string, then: () => void) {
  if (useGate.getState().pass) return; if (useMood.getState().calm) return then();
  useGate.setState({ pass: { n: ++count, ch, box, color, then } });
}
/** Раскрыть окно box в целый экран. art: что в нём было видно. */
export function openWindow(box: Box, art: ReactNode, then: () => void) {
  if (useGate.getState().pass) return; if (useMood.getState().calm) return then();
  useGate.setState({ pass: { n: ++count, ch: '', box, color: '', then, art } });
}
export function Gate() { const pass = useGate((s) => s.pass); return !pass ? null : pass.art ? <Unfold key={pass.n} pass={pass} /> : <Grow key={pass.n} pass={pass} />; }

function Unfold({ pass: { box, art, then } }: { pass: Pass }) {
  const W = useWidth(), H = useWindowDimensions().height, c = useTheme(), p = useSharedValue(0), out = useSharedValue(1);
  useEffect(() => {
    const done = () => useGate.setState({ pass: null }), swap = () => { then(); out.value = withDelay(80, withTiming(0, { duration: 340 }, (ok) => { if (ok) runOnJS(done)(); })); };
    p.value = withTiming(1, { duration: 460, easing: Easing.bezier(0.5, 0, 0.1, 1) }, (ok) => { if (ok) runOnJS(swap)(); });
    const id = setTimeout(done, 2200); return () => clearTimeout(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const frame = useAnimatedStyle(() => { const q = p.value; return { left: box.x * (1 - q), top: box.y * (1 - q), width: box.w + (W - box.w) * q, height: box.h + (H - box.h) * q, borderRadius: 14 * (1 - q), opacity: out.value }; });
  const inner = useAnimatedStyle(() => { const q = p.value; return { transform: [{ translateX: ((W - box.w) / 2) * q }, { translateY: ((H - box.h) / 2) * q }, { scale: 1 + (W / box.w - 0.6) * q }] }; });
  return <View pointerEvents="auto" aria-hidden style={[StyleSheet.absoluteFill, { zIndex: 60 }]}><Animated.View style={[{ position: 'absolute', overflow: 'hidden', backgroundColor: c.back, borderWidth: 1.5, borderColor: c.ink }, frame]}><Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: box.w, height: box.h }, inner]}>{art}</Animated.View></Animated.View></View>;
}

function Grow({ pass: { ch, box, color, then } }: { pass: Pass }) {
  const W = useWidth(), H = useWindowDimensions().height, { d, heart: [hx, hy, hr] } = gateOf(ch), p = useSharedValue(0), out = useSharedValue(1);
  // Рисуем букву крупно и уменьшаем: при росте край остаётся чётким.
  const big = 4, w = box.w * big, h = box.h * big, r = (hr / 200) * Math.min(box.w, box.h), most = (Math.hypot(W, H) * 0.56) / r, cx = box.x + (hx / 200) * box.w, cy = box.y + (hy / 200) * box.h;
  useEffect(() => {
    const swap = () => { then(); out.value = withDelay(60, withTiming(0, { duration: 420, easing: Easing.out(Easing.quad) }, (ok) => { if (ok) runOnJS(done)(); })); }, done = () => useGate.setState({ pass: null });
    p.value = withTiming(1, { duration: 620, easing: Easing.in(Easing.cubic) }, (ok) => { if (ok) runOnJS(swap)(); });
    // Если анимацию прервали, экран не должен остаться закрытым.
    const id = setTimeout(done, 2600); return () => clearTimeout(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const style = useAnimatedStyle(() => { const s = Math.exp(Math.log(most) * p.value) / big, q = Math.min(1, p.value * 1.5), x = cx + (W / 2 - cx) * q, y = cy + (H / 2 - cy) * q; return { transform: [{ translateX: x - (hx / 200) * w * s }, { translateY: y - (hy / 200) * h * s }, { scale: s }] }; });
  const full = useAnimatedStyle(() => ({ opacity: p.value > 0.985 ? 1 : 0 })), fade = useAnimatedStyle(() => ({ opacity: out.value }));
  return (
    <Animated.View pointerEvents="auto" aria-hidden style={[StyleSheet.absoluteFill, { zIndex: 60, overflow: 'hidden' }, fade]}>
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: w, height: h, transformOrigin: '0 0' }, style]}><Svg width={w} height={h} viewBox="0 0 200 200" preserveAspectRatio="none"><Path d={d} fill={color} /></Svg></Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: color }, full]}><View /></Animated.View>
    </Animated.View>
  );
}
