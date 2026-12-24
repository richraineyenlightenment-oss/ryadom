// Трещина. Всё твёрдое: буква щёлкает и встаёт другой, экран раскалывается, разделы вылетают осколками, вход открывается, как разбитое стекло.
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { line } from '../clay';
import type { LetterProps, Motion } from './kind';

const Line = Animated.createAnimatedComponent(Path);
/** Старая и новая буква целиком, без перетекания: одна отскакивает, другая встаёт на её место. */
function Draw({ pairs, a, b, defs, t, box, seed }: LetterProps) {
  const was = pairs.map((p) => line(p.from, 0.12)).join(''), now = pairs.map((p) => line(p.to, 0.12)).join(''), side = Math.sin(seed) > 0 ? 1 : -1;
  const old = useAnimatedProps(() => ({ opacity: t.value < 0.42 ? 1 : 0 })), next = useAnimatedProps(() => ({ opacity: t.value < 0.42 ? 0 : 1 }));
  const flip = useAnimatedStyle(() => { const p = t.value, q = p < 0.42 ? (p / 0.42) ** 2 : Math.exp(-(p - 0.42) * 9) * Math.cos((p - 0.42) * 22); return { transform: [{ translateY: -14 * Math.max(0, q) }, { rotate: `${side * 24 * q}deg` }, { scaleY: p < 0.42 ? 1 - 0.92 * q : 1 - 0.5 * Math.max(0, q) }] }; });
  return <Animated.View style={[StyleSheet.absoluteFill, flip]}><Svg width={box} height={box}>{defs}<Line d={was} animatedProps={old} fill={a.paint} stroke={a.stroke} strokeWidth={a.width} /><Line d={now} animatedProps={next} fill={b.paint} stroke={b.stroke} strokeWidth={b.width} /></Svg></Animated.View>;
}
/** Дыра в стекле: длинный зубец, короткий, длинный. */
const glass = (x: number, y: number, rx: number, ry: number, seed: number) => Array.from({ length: 40 }, (_, i) => { const a = (i / 40) * Math.PI * 2, k = 1 + (i % 2 ? 0.24 : 0) * (0.6 + 0.4 * Math.sin(i * 2.7 + seed)); return [x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k]; }).flat();
export const crack: Motion = {
  id: 'crack', often: 1, poses: 0,
  letter: { ms: 520, squash: 0, Draw },
  tear: { soft: 0, lip: 0, crumb: 'M1 0L10 4 3 10Z' },
  piece: { ms: 460, dint: 0, solid: false, spin: 28, keys: (w, h, full) => [{ at: 0, ring: full.map((v, i) => (i % 2 ? h / 2 + (v - h / 2) * 0.3 : w / 2 + (v - w / 2) * 0.3)), soft: 0, rough: 0 }, { at: 1, ring: full, soft: 0, rough: 0 }] },
  pass: { soft: 0, rough: 0, dint: 0, round: 0.03, solid: false, through: 'color', hole: (x, y, W, H, seed) => [glass(x, y, 3, 3, seed), glass(W / 2, H / 2, W * 0.95 + 60, H * 0.8 + 60, seed)] },
};
