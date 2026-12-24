// Перетекание. Ни комков, ни поз: форма плавно становится другой, старая краска сходит, новая проступает, разделы расплываются из капель.
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedProps, useDerivedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { ball, knead, line } from '../clay';
import type { LetterProps, Motion } from './kind';

const Line = Animated.createAnimatedComponent(Path);
function Draw({ pairs, a, b, defs, t, size, box, seed }: LetterProps) {
  const form = useDerivedValue(() => { let d = ''; for (let i = 0; i < pairs.length; i++) d += line(knead(pairs[i].from, pairs[i].to, t.value, seed + i, 0.5, size * 0.09)); return d; }), old = useAnimatedProps(() => ({ d: form.value })), next = useAnimatedProps(() => ({ d: form.value, opacity: Math.max(0, Math.min(1, (t.value - 0.25) / 0.5)) }));
  return <Svg width={box} height={box} style={StyleSheet.absoluteFill}>{defs}<Line animatedProps={old} fill={a.paint} stroke={a.stroke} strokeWidth={a.width} /><Line animatedProps={next} fill={b.paint} stroke={b.stroke} strokeWidth={b.width} /></Svg>;
}
export const flow: Motion = {
  id: 'flow', often: 1, poses: 0,
  letter: { ms: 640, squash: 0.7, Draw },
  tear: { soft: 1, lip: 0, crumb: 'M5 0Q10 1 9 5 8 10 4 9 0 8 0.500 4 1 0 5 0Z' },
  piece: { ms: 620, dint: 0, solid: false, spin: 0, keys: (w, h, full, _, seed) => { const drop = ball(w / 2, h / 2, h * 0.34, h * 0.3, seed); return [{ at: 0, ring: drop, soft: 0, rough: 0 }, { at: 0.22, ring: drop, soft: 0, rough: 0 }, { at: 1, ring: full, soft: 0.6, rough: 16 }]; } },
  pass: { soft: 0.55, rough: 0.14, dint: 0, round: 0.5, solid: false, through: 'color', hole: (x, y, W, H, seed) => [ball(x, y, 3, 3, seed), ball(W / 2, H / 2, W * 0.95 + 60, H * 0.8 + 60, seed)] },
};
