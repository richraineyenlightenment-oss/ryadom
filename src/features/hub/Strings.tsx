// Правило «Слушать»: всё колеблется. Струны во всю ширину: их задевает палец, их раскачивает то, что сейчас играет, а жанр меняет характер волны.
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedProps, useFrameCallback, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '@/core/design/theme';
import type { Genre } from '@/core/ui/alive/suits';

/** Характер волны: сила трёх гармоник, скорость, ступеньки (0 плавно), бег вдоль струны, дрожь. */
const WAVE: Record<Genre, { m: [number, number, number]; v: number; step: number; run: number; rough: number }> = {
  punk: { m: [0.5, 0.7, 0.9], v: 9, step: 0, run: 0, rough: 0.7 }, techno: { m: [0, 0.9, 0.5], v: 7, step: 7, run: 3, rough: 0 }, disco: { m: [0.2, 1, 0], v: 5, step: 0, run: 4, rough: 0 }, jazz: { m: [0.8, 0.3, 0.6], v: 2.6, step: 0, run: -1.2, rough: 0.1 },
  metal: { m: [0.3, 0.4, 1], v: 12, step: 0, run: 0, rough: 1 }, folk: { m: [0.9, 0.5, 0], v: 3.4, step: 0, run: 0, rough: 0.1 }, strings: { m: [1, 0.12, 0], v: 2, step: 0, run: 0, rough: 0 }, hiphop: { m: [1.2, 0, 0.2], v: 3, step: 0, run: 0, rough: 0.15 },
  chip: { m: [0.6, 0.8, 0], v: 5, step: 11, run: 2, rough: 0 }, acid: { m: [0.7, 0.7, 0.7], v: 3, step: 0, run: 5, rough: 0 }, vinyl: { m: [0.7, 0, 0], v: 1.4, step: 0, run: 1.4, rough: 0.25 }, lofi: { m: [0.45, 0.2, 0], v: 1.2, step: 0, run: 0.6, rough: 0.1 },
};
export const GENRES = Object.keys(WAVE) as Genre[];
const COLORS = ['#ffc21a', '#ff2b9d', '#35c8ff'], N = 16, SEG = 26, Line = Animated.createAnimatedComponent(Path);
export interface Sway { /** Где задели: точка и сила. */ x: SharedValue<number>; y: SharedValue<number>; hit: SharedValue<number>; /** Громкость того, что играет, 0…1. */ level: SharedValue<number>; t: SharedValue<number> }

export function useSway(on: boolean, volume: number): Sway {
  const calm = useTheme().calm, x = useSharedValue(0), y = useSharedValue(0), hit = useSharedValue(0), level = useSharedValue(0), t = useSharedValue(0.6);
  const clock = useFrameCallback((f) => { const dt = Math.min(50, f.timeSincePreviousFrame ?? 16) / 1000; t.value += dt; hit.value *= Math.exp(-dt * 1.5); }, false);
  useEffect(() => { clock.setActive(on && !calm); return () => clock.setActive(false); }, [on, calm, clock]);
  useEffect(() => { level.value = withTiming(volume, { duration: 260 }); }, [volume, level]);
  return { x, y, hit, level, t };
}
export function Strings({ W, H, genre, sway }: { W: number; H: number; genre: Genre; sway: Sway }) {
  const g = WAVE[genre], calm = useTheme().calm, to = (v: number) => (calm ? v : withTiming(v, { duration: 500 })), a = useSharedValue(g.m[0]), b = useSharedValue(g.m[1]), c = useSharedValue(g.m[2]), v = useSharedValue(g.v), run = useSharedValue(g.run), step = useSharedValue(g.step), rough = useSharedValue(g.rough), ph = useSharedValue(0), last = useSharedValue(0);
  useEffect(() => { a.value = to(g.m[0]); b.value = to(g.m[1]); c.value = to(g.m[2]); v.value = to(g.v); run.value = to(g.run); step.value = g.step; rough.value = to(g.rough); }, [g]); // eslint-disable-line react-hooks/exhaustive-deps
  const args = { W, H, a, b, c, v, run, step, rough, ph, last, sway };
  return <Svg pointerEvents="none" width={W} height={H} style={StyleSheet.absoluteFill}>{COLORS.map((color, i) => <Bunch key={color} color={color} i={i} {...args} />)}</Svg>;
}
type V = SharedValue<number>;
function Bunch({ color, i, W, H, a, b, c, v, run, step, rough, ph, last, sway }: { color: string; i: number; W: number; H: number; a: V; b: V; c: V; v: V; run: V; step: V; rough: V; ph: V; last: V; sway: Sway }) {
  const dark = useTheme().dark;
  const props = useAnimatedProps(() => {
    // Фаза копится, поэтому смена скорости не дёргает волну. Считает её первая связка.
    if (i === 0) { ph.value += (sway.t.value - last.value) * v.value; last.value = sway.t.value; }
    let d = ''; const pi = Math.PI, p = ph.value;
    for (let n = i; n < N; n += 3) {
      const y0 = ((n + 0.6) / N) * H, near = Math.exp(-(((y0 - sway.y.value) / 95) ** 2)), power = 10 + 22 * sway.level.value + 34 * sway.hit.value * near;
      for (let s = 0; s <= SEG; s++) {
        const u = s / SEG, r = run.value * p * 0.12, pin = Math.sin(pi * u) ** 0.5;
        let y = a.value * Math.sin(pi * u) * Math.cos(p + n) + b.value * Math.sin(pi * 3 * u + r + n) * Math.cos(p * 1.6 + n * 2) * 0.6 + c.value * Math.sin(pi * 7 * u - r) * Math.cos(p * 2.3 + n) * 0.4;
        if (rough.value > 0.02) y += rough.value * 0.5 * Math.sin(u * 91 + p * 5 + n * 7); y *= power * pin; if (step.value > 0) y = Math.round(y / step.value) * step.value;
        const x = u * W; if (step.value > 0 && s) d += `H${x.toFixed(1)}V${(y0 + y).toFixed(1)}`; else d += `${s ? 'L' : 'M'}${x.toFixed(1)} ${(y0 + y).toFixed(1)}`;
      }
    }
    return { d };
  });
  return <Line animatedProps={props} d="" fill="none" stroke={color} strokeWidth={i ? 1.6 : 2.2} opacity={dark ? 0.75 : 0.9} strokeLinejoin="round" />;
}
