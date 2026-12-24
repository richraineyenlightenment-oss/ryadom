// Правило «Делать»: след руки. Линии рисуются, стираются и никогда не закончены. Палец оставляет свою.
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedProps, useSharedValue, useAnimatedReaction, type SharedValue } from 'react-native-reanimated';
import Svg, { Path, Rect } from 'react-native-svg';
import { useTheme } from '@/core/design/theme';
import type { Sway } from './Strings';

const Line = Animated.createAnimatedComponent(Path), INK = ['#ff6a45', '#ffd400', '#35d07f', '#5fa8ff', '#ff7fb6'];
/** Росчерки в поле 100x200: дуга, петля, штриховка, контур, волна. */
const HAND = [
  [2, 'M-4 26C18 4 44 6 52 24S30 52 24 38 60 8 106 30', 260], [5, 'M12 62L30 52 17 78 40 60 24 92 52 68 34 104 64 74', 240], [1.6, 'M60 84C88 78 98 96 84 112S50 120 54 100 80 82 104 96', 230],
  [3, 'M-4 132C20 118 30 150 50 134S84 122 104 142', 170], [1.6, 'M66 150l26-6 6 30-28 8zM70 154l26 22M94 146l-20 34', 190], [2.4, 'M4 172c16-14 30 10 18 18s-24-8-10-20 44-8 50 14', 220],
] as const;
export function Traces({ W, H, sway }: { W: number; H: number; sway: Sway }) {
  const c = useTheme(), mine = useSharedValue(''), fresh = useSharedValue(0);
  useAnimatedReaction(() => [sway.x.value, sway.y.value] as const, ([x, y], was) => {
    if (!was || (x === was[0] && y === was[1])) return; const now = sway.t.value, far = Math.hypot(x - was[0], y - was[1]) > 70 || now - fresh.value > 0.4 || !mine.value; fresh.value = now;
    const next = far ? `M${x.toFixed(0)} ${y.toFixed(0)}` : `${mine.value}L${x.toFixed(0)} ${y.toFixed(0)}`; mine.value = next.length > 2600 ? `M${next.slice(next.indexOf('L', 900) + 1)}` : next;
  });
  useEffect(() => () => { mine.value = ''; }, [mine]);
  const own = useAnimatedProps(() => { const old = sway.t.value - fresh.value; return { d: mine.value || 'M0 0', opacity: mine.value ? Math.max(0, 1 - Math.max(0, old - 2.5) / 2) : 0 }; });
  return (
    <Svg pointerEvents="none" width={W} height={H} style={StyleSheet.absoluteFill}>
      {[[0.06, 0.3, -7, 92, 26], [0.7, 0.12, 9, 86, 24], [0.62, 0.62, -5, 104, 26], [0.1, 0.86, 6, 80, 24]].map(([x, y, a, w, h], i) => <Rect key={i} x={x * W} y={y * H} width={w} height={h} fill={INK[(i + 1) % 5]} opacity={c.dark ? 0.32 : 0.4} transform={`rotate(${a} ${x * W} ${y * H})`} />)}
      {HAND.map(([sw, d, long], i) => <Stroke key={i} d={d} long={long} sw={sw} color={i % 3 === 1 ? c.ink : INK[i % 5]} i={i} t={sway.t} W={W} H={H} />)}
      <Line animatedProps={own} d="M0 0" fill="none" stroke={c.dark ? '#ffd400' : '#d63a0b'} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
function Stroke({ d, long, sw, color, i, t, W, H }: { d: string; long: number; sw: number; color: string; i: number; t: SharedValue<number>; W: number; H: number }) {
  // Линия растёт с одного конца, а стирается с другого.
  const L = long * 5, k = H / 200, draw = useAnimatedProps(() => { const q = (t.value * (0.05 + i * 0.006) + i * 0.29 + 0.3) % 1, p = q < 0.55 ? q / 0.55 : 1 - (q - 0.55) / 0.45, e = p * p * (3 - 2 * p); return { strokeDashoffset: q < 0.55 ? L * (1 - e) : -L * (1 - e) }; });
  return <Line animatedProps={draw} d={d} vectorEffect="non-scaling-stroke" transform={`scale(${W / 100} ${k})`} fill="none" stroke={color} strokeWidth={sw * 3} strokeDasharray={`${L} ${L}`} strokeLinecap="round" strokeLinejoin="round" opacity={0.8} />;
}
