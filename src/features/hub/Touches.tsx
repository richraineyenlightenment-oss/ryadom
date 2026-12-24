// Правило «Вместе»: касание. Формы плавают, накладываются, и там, где встретились двое, рождается новый цвет. Палец это ещё один участник.
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useTheme } from '@/core/design/theme';
import { CLIP } from '@/core/design/tokens';
import type { Sway } from './Strings';

/** Середина, размер, путь, скругление (0.5 круг). */
const BODIES = [[0.2, 0.16, 0.62, 0.5], [0.78, 0.26, 0.54, 0.3], [0.42, 0.42, 0.5, 0.5], [0.9, 0.56, 0.5, 0.5], [0.16, 0.62, 0.56, 0.24], [0.6, 0.76, 0.64, 0.5], [0.24, 0.92, 0.44, 0.5]] as const;
const DARK = ['#c81e6e', '#1d4fe0', '#b87900', '#0b8f6a', '#7a2cff', '#c23a10', '#1580a8'], LIGHT = ['#ff9cc8', '#8fc4ff', '#ffd76a', '#8ee6c2', '#c9a8ff', '#ffb199', '#9be2f7'];
export function Touches({ W, H, sway }: { W: number; H: number; sway: Sway }) {
  const c = useTheme(), blend = { mixBlendMode: c.dark ? 'screen' : 'multiply' } as const, own = W * 0.36;
  const finger = useAnimatedStyle(() => ({ opacity: Math.min(1, sway.hit.value * 2.4), transform: [{ translateX: sway.x.value - own / 2 }, { translateY: sway.y.value - own / 2 }, { scale: 0.6 + 0.4 * Math.min(1, sway.hit.value) }] }), [own]);
  return (
    <View pointerEvents="none" accessible={false} aria-hidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, { isolation: 'isolate', backgroundColor: c.back, ...CLIP }]}>
      {BODIES.map((b, i) => <Body key={i} i={i} b={b} W={W} H={H} sway={sway} color={(c.dark ? DARK : LIGHT)[i]} blend={blend} />)}
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: own, height: own, borderRadius: own / 2, backgroundColor: c.dark ? '#d9d9d9' : '#777777' }, blend, finger]} />
    </View>
  );
}
function Body({ i, b: [x, y, s, round], W, H, sway, color, blend }: { i: number; b: readonly [number, number, number, number]; W: number; H: number; sway: Sway; color: string; blend: object }) {
  const size = s * W;
  const style = useAnimatedStyle(() => {
    const t = sway.t.value, way = i % 2 ? 1 : -1; let cx = x * W + Math.sin(t * (0.13 + i * 0.017) + i) * W * 0.2, cy = y * H + Math.cos(t * (0.11 + i * 0.013) + i * 2) * H * 0.07;
    // Тянутся к пальцу: ближние сильнее.
    const dx = sway.x.value - cx, dy = sway.y.value - cy, pull = Math.min(1, sway.hit.value) * Math.exp(-Math.hypot(dx, dy) / 240) * 0.55; cx += dx * pull; cy += dy * pull;
    return { transform: [{ translateX: cx - size / 2 }, { translateY: cy - size / 2 }, { rotate: `${way * t * 5}deg` }, { scale: 1 + 0.07 * Math.sin(t * 0.4 + i) }] };
  }, [x, y, W, H, size, i]);
  return <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: size, height: size, borderRadius: size * round, backgroundColor: color }, blend, style]} />;
}
