// Пластилин. Образец движения: игра Hylics, её прислал Микита. Глину скручивают, сминают в комок и лепят другое; около десяти поз в секунду, внутри позы плавно.
import { useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, useDerivedValue } from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';
import { mix } from '../../../design/worlds';
import { Grain, Strand, useGrain } from '../Rope';
import { ball, dint, knead, line, pose, roll, ropes, tangle, twist, type Ring, type Rope } from '../clay';
import type { BurstProps, EdgeProps, LetterProps, Motion } from './kind';

const Line = Animated.createAnimatedComponent(Path), POSES = 11;
/** Комок посреди буквы: тело сминается в него, просветы закрываются. */
function mash(r: Ring, solid: boolean, cx: number, cy: number, rad: number, seed: number): Ring {
  const n = r.length / 2, out: Ring = []; for (let i = 0; i < n; i++) { const dx = r[i * 2] - cx, dy = r[i * 2 + 1] - cy, a = Math.atan2(dy, dx), k = solid ? rad * (1 + 0.13 * Math.sin(a * 3 + seed) + 0.08 * Math.sin(a * 5 - seed)) : 0.5; out.push(cx + Math.cos(a) * k, cy + Math.sin(a) * k * 0.86); } return out;
}
function Draw({ pairs, a, b, defs, t, size, box, seed, dark }: LetterProps) {
  const grain = useGrain(), cx = box / 2, cy = box / 2 + size * 0.08, half = size * 0.4, deep = Math.max(1.6, size * 0.055);
  const all = useMemo(() => pairs.map((p) => ({ from: p.from, to: p.to, lump: mash(p.from, p.solid, cx, cy, size * 0.27, seed), lump2: mash(p.to, p.solid, cx, cy, size * 0.27, seed) })), [pairs, cx, cy, size, seed]);
  // До половины мнём старую, после лепим новую. Каждая поза помята немного по-своему.
  const form = useDerivedValue(() => {
    const p = pose(t.value, POSES), first = p < 0.5, k = first ? p * 2 : 2 - p * 2, rough = Math.sin(Math.PI * p), n = Math.floor(t.value * POSES); let d = '';
    for (const x of all) { const r = knead(first ? x.from : x.to, first ? x.lump : x.lump2, k, seed, 0.35, size * 0.08), w = twist(r, cx, cy, (first ? 1 : -1) * 3.78 * k * (1 - k), (first ? 1.1 : -1.1) * k * (1 - k * 0.5), half); d += line(dint(w, size * 0.022 * rough, seed + n), 0.5 - 0.2 * rough); }
    return d;
  });
  const old = useAnimatedProps(() => ({ d: t.value < 0.5 ? form.value : '' })), next = useAnimatedProps(() => ({ d: t.value >= 0.5 ? form.value : '' })), depth = useAnimatedProps(() => ({ d: form.value, opacity: Math.min(1, Math.sin(Math.PI * t.value) * 3) })), dots = useAnimatedProps(() => ({ d: form.value, opacity: Math.min(0.55, Math.sin(Math.PI * t.value) * 1.4) })), shine = useAnimatedProps(() => ({ d: form.value, opacity: Math.min(0.8, Math.sin(Math.PI * t.value) * 1.6) }));
  return (
    <Svg width={box} height={box} style={StyleSheet.absoluteFill}>
      {defs}<Grain id={grain} size={Math.max(3, size * 0.055)} />
      <G transform={`translate(${deep} ${deep * 1.4})`}><Line animatedProps={depth} fill={dark ? '#4a4468' : '#1b1638'} stroke="#000000" strokeWidth={1.5} /></G>
      <Line animatedProps={old} fill={a.paint} stroke={a.stroke} strokeWidth={a.width} /><Line animatedProps={next} fill={b.paint} stroke={b.stroke} strokeWidth={b.width} />
      <Line animatedProps={dots} fill={`url(#${grain})`} /><Line animatedProps={shine} fill="none" stroke="#ffffff" strokeWidth={Math.max(1, size * 0.022)} strokeDasharray={[size * 0.18, size * 0.5]} />
    </Svg>
  );
}
/** Клубок жгутов. Три пласта один над другим: так видно, что они перевиты. */
function Burst({ x, y, W, H, first, grow, back, rim }: BurstProps) {
  const grain = useGrain(), [k] = useState(() => [0, 1, 2].map((i) => tangle(x, y, first ? 5 : 3, (first ? 300 : 210) - i * 60)));
  const a = useDerivedValue(() => (grow.value <= 0 ? '' : ropes(k[0], pose(grow.value, 9), Math.floor(grow.value * 9) * 0.9))), b = useDerivedValue(() => (grow.value <= 0 ? '' : ropes(k[1], pose(grow.value, 9), Math.floor(grow.value * 9) * 0.9 + 1))), c = useDerivedValue(() => (grow.value <= 0 ? '' : ropes(k[2], pose(grow.value, 9), Math.floor(grow.value * 9) * 0.9 + 2))), seen = useAnimatedStyle(() => ({ opacity: grow.value > 0 ? 1 : 0 }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, seen]}><Svg width={W} height={H}><Grain id={grain} /><Strand d={a} w={first ? 30 : 24} color={mix(back, '#000000', 0.12)} grain={grain} /><Strand d={b} w={first ? 26 : 20} color={rim} grain={grain} /><Strand d={c} w={18} color="#f4f1ff" grain={grain} /></Svg></Animated.View>;
}
/** Лепной край окна и обрывки вокруг: держатся чуть дальше края и уходят за экран вместе с ним. */
function Edge({ rag, out, W, H, x, y, color, seed }: EdgeProps) {
  const grain = useGrain(), [bits] = useState(() => Array.from({ length: 11 }, (_, i): Rope => { const t = (i / 11) * Math.PI * 2 + seed; return { x: Math.cos(t), y: Math.sin(t), head: t + 1.6, curl: (i % 2 ? 1 : -1) * (1 + (i % 3) * 1.6), wig: 0.1, long: 34 + (i % 4) * 16, late: 0, seed: i }; }));
  const worms = useDerivedValue(() => { if (out.value <= 0.002) return ''; const q = pose(out.value, 7), cx = x + (W / 2 - x) * q, cy = y + (H / 2 - y) * q, rx = 60 + W * 0.95 * q, ry = 90 + H * 0.85 * q; return ropes(bits.map((o) => ({ ...o, x: cx + o.x * rx, y: cy + o.y * ry })), 1, Math.floor(out.value * 7) * 1.7); });
  return <><Grain id={grain} /><Strand d={worms} w={13} color={color} grain={grain} /><Strand d={rag} w={24} color={color} grain={grain} /></>;
}
export const clay: Motion = {
  id: 'clay', often: 2, poses: 9,
  letter: { ms: 900, squash: 1, Draw },
  tear: { soft: 1, lip: 15, crumb: 'M5 0Q10 1 9 5 8 10 4 9 0 8 0.500 4 1 0 5 0Z', Burst },
  // От клубка отделяется гнутый жгут, выпрямляется в валик, а валик расплющивается в осколок.
  piece: { ms: 780, dint: 2.2, solid: true, spin: 0, keys: (w, h, full, i, seed) => [{ at: 0, ring: roll(w / 2, h * 0.42, w * 0.62, 17, (i % 2 ? -1 : 1) * h * 0.55, seed), soft: 0, rough: 0 }, { at: 0.58, ring: roll(w / 2, h / 2, w * 0.96, 20, 0, seed), soft: 0.2, rough: 4 }, { at: 1, ring: full, soft: 0.6, rough: 14 }] },
  pass: { soft: 0.5, rough: 0.14, dint: 5, round: 0.5, solid: true, through: 'back', hole: (x, y, W, H, seed) => [ball(x, y, 3, 3, seed), ball(W / 2, H / 2, W * 0.95 + 60, H * 0.8 + 60, seed)], Edge },
};
