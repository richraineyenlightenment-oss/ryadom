// Буква из глины. Сменила облик: её повернули, скрутили и смяли в комок, а из комка вылепили другую. Объём, свет и зерно есть только в пути, потом снова стоит ровная буква шрифта.
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useDerivedValue, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Defs, G, Path } from 'react-native-svg';
import { useTheme } from '@/core/design/theme';
import { Grain, useGrain } from '@/core/ui/alive/Rope';
import { dint, knead, line, pair, pose, twist, type Ring } from '@/core/ui/alive/clay';
import { BOX, Dye, Sign, useDye } from './Sign';
import type { Look } from './letters';
import { CODE, LOW, SHAPES, STEP } from './shapes.gen';

const Clay = Animated.createAnimatedComponent(Path), LONG = 900, POSES = 11, read = new Map(CODE.split('').map((c, i) => [c, LOW + i * STEP]));
const outline = (char: string, face: number) => { const s = SHAPES[char]?.[face]; return s ? s.split(' ').map((c): Ring => [...c].map((v) => read.get(v) ?? 0)) : null; };
const area = (r: Ring) => { let s = 0; for (let i = 0, n = r.length; i < n; i += 2) s += r[i] * r[(i + 3) % n] - r[(i + 2) % n] * r[i + 1]; return s; };
/** Кого в кого лепить: тело в тело, просвет в просвет. Лишний просвет затягивается в точку, новый из точки открывается. */
function plan(a: Ring[], b: Ring[]): [Ring, Ring][] {
  const out: [Ring, Ring][] = [], shut = (r: Ring): Ring => { let x = 0, y = 0; for (let i = 0; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; } const n = r.length / 2; return r.map((_, i) => (i % 2 ? y / n : x / n)); };
  for (const sign of [1, -1]) { const p = a.filter((r) => area(r) * sign > 0), q = b.filter((r) => area(r) * sign > 0); for (let i = 0; i < Math.max(p.length, q.length); i++) out.push(p[i] && q[i] ? [p[i], pair(p[i], q[i])] : p[i] ? [p[i], shut(p[i])] : [shut(q[i]), q[i]]); }
  return out;
}

interface Turn { from: Look; to: Look; size: number; pairs: [Ring, Ring][]; seed: number }
export function Living({ char, look, size, box = BOX, calm }: { char: string; look: Look; size: number; /** Клетка буквы. Мелким буквам большая не нужна. */ box?: number; calm: boolean }) {
  // Прошлый облик запоминаем прямо при смене, чтобы между старой и новой буквой не мелькнул пустой кадр.
  const [was, setWas] = useState({ char, look, size }), [turn, setTurn] = useState<Turn | null>(null), t = useSharedValue(1), dough = useSharedValue(0);
  if (was.look !== look || was.char !== char) {
    const a = outline(char, was.look.face), b = outline(char, look.face); setWas({ char, look, size });
    setTurn(!calm && was.char === char && was.look !== look && a && b ? { from: was.look, to: look, size: was.size, pairs: plan(a, b), seed: Math.random() * 6 } : null);
  } else if (was.size !== size) setWas({ char, look, size });
  useEffect(() => {
    if (!turn) return; t.value = 0; t.value = withTiming(1, { duration: LONG, easing: Easing.linear });
    const id = setTimeout(() => setTurn(null), LONG + 60); return () => clearTimeout(id);
  }, [turn, t]);
  const first = useRef(true); useEffect(() => { if (first.current || calm) { first.current = false; return; } dough.value = withSequence(withTiming(1, { duration: LONG * 0.42, easing: Easing.out(Easing.quad) }), withSpring(0, { damping: 7, stiffness: 160 })); }, [look, calm, dough]);
  // Кегль у строки свой для каждого набора букв: соседи подрастают и садятся плавно.
  const grow = useSharedValue(1), [last, setLast] = useState(size); if (last !== size) setLast(size);
  useEffect(() => { if (calm || last === size) return; grow.value = last / size; grow.value = withTiming(1, { duration: LONG * 0.8 }); }, [size]); // eslint-disable-line react-hooks/exhaustive-deps
  const body = useAnimatedStyle(() => { const q = dough.value; return { transform: [{ scale: grow.value }, { translateY: 5 * q }, { scaleX: 1 + 0.12 * q }, { scaleY: 1 - 0.13 * q }] }; });
  return <Animated.View style={body}><View style={{ opacity: turn ? 0 : 1 }}><Sign char={char} look={look} size={size} box={box} /></View>{turn ? <Morph key={turn.seed} turn={turn} size={size} box={box} t={t} /> : null}</Animated.View>;
}
/** Комок посреди буквы: тело сминается в него, просветы закрываются. */
function mash(r: Ring, solid: boolean, cx: number, cy: number, rad: number, seed: number): Ring {
  const n = r.length / 2, out: Ring = []; for (let i = 0; i < n; i++) { const dx = r[i * 2] - cx, dy = r[i * 2 + 1] - cy, a = Math.atan2(dy, dx), k = solid ? rad * (1 + 0.13 * Math.sin(a * 3 + seed) + 0.08 * Math.sin(a * 5 - seed)) : 0.5; out.push(cx + Math.cos(a) * k, cy + Math.sin(a) * k * 0.86); } return out;
}
function Morph({ turn, size, box, t }: { turn: Turn; size: number; box: number; t: { value: number } }) {
  const c = useTheme(), a = useDye(turn.from.fill), b = useDye(turn.to.fill), grain = useGrain(), { seed } = turn, cx = box / 2, cy = box / 2 + size * 0.08, half = size * 0.4;
  const pairs = useMemo(() => { const mid = box / 2, up = (r: Ring, k: number) => r.map((v, i) => (i % 2 ? mid + size * 0.34 + v * k : mid + v * k)); return turn.pairs.map(([p, q]) => { const from = up(p, turn.size), to = up(q, size), solid = area(p) > 0 || area(q) > 0; return { from, to, lump: mash(from, solid, cx, cy, size * 0.27, seed), lump2: mash(to, solid, cx, cy, size * 0.27, seed) }; }); }, [turn, size, box, cx, cy, seed]);
  // До половины мнём старую, после лепим новую. Каждая поза помята немного по-своему.
  const form = useDerivedValue(() => {
    const p = pose(t.value, POSES), first = p < 0.5, k = first ? p * 2 : 2 - p * 2, rough = Math.sin(Math.PI * p), n = Math.floor(t.value * POSES); let d = '';
    for (const x of pairs) { const r = knead(first ? x.from : x.to, first ? x.lump : x.lump2, k, seed, 0.35, size * 0.08), w = twist(r, cx, cy, (first ? 1 : -1) * 1.05 * k * (1 - k) * 4 * 0.9, (first ? 1.1 : -1.1) * k * (1 - k * 0.5), half); d += line(dint(w, size * 0.022 * rough, seed + n), 0.5 - 0.2 * rough); }
    return d;
  });
  const old = useAnimatedProps(() => ({ d: t.value < 0.5 ? form.value : '' })), next = useAnimatedProps(() => ({ d: t.value >= 0.5 ? form.value : '' })), depth = useAnimatedProps(() => ({ d: form.value, opacity: Math.min(1, Math.sin(Math.PI * t.value) * 3) })), dots = useAnimatedProps(() => ({ d: form.value, opacity: Math.min(0.55, Math.sin(Math.PI * t.value) * 1.4) })), deep = Math.max(1.6, size * 0.055);
  const shine = useAnimatedProps(() => ({ d: form.value, opacity: Math.min(0.8, Math.sin(Math.PI * t.value) * 1.6) }));
  return (
    <Svg width={box} height={box} style={StyleSheet.absoluteFill}>
      <Defs><Dye fill={turn.from.fill} id={a.id} box={box} dark={c.dark} ink={c.ink} /><Dye fill={turn.to.fill} id={b.id} box={box} dark={c.dark} ink={c.ink} /></Defs><Grain id={grain} size={Math.max(3, size * 0.055)} />
      <G transform={`translate(${deep} ${deep * 1.4})`}><Clay animatedProps={depth} fill={c.dark ? '#4a4468' : '#1b1638'} stroke="#000000" strokeWidth={1.5} /></G>
      <Clay animatedProps={old} fill={a.paint} stroke={a.stroke} strokeWidth={a.width} /><Clay animatedProps={next} fill={b.paint} stroke={b.stroke} strokeWidth={b.width} />
      <Clay animatedProps={dots} fill={`url(#${grain})`} /><Clay animatedProps={shine} fill="none" stroke="#ffffff" strokeWidth={Math.max(1, size * 0.022)} strokeDasharray={[size * 0.18, size * 0.5]} />
    </Svg>
  );
}
