// Мир выходит поверх окна: куски вещей автора застревают по краям. Текста и кнопок не касаются, нажатия пропускают.
// Мест всегда три и крошек поровну, у новичка и у того, кто сделал сотню вещей. Меняется только то, что в них видно.
import { usePathname } from 'expo-router';
import { useMemo, type ComponentType } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeOut, useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { body } from '@/core/design/body';
import { useMood, useTheme } from '@/core/design/theme';
import { SIZE } from '@/core/design/tokens';
import { mix, type Effect, type World } from '@/core/design/worlds';
import { Motif, useDock, useInsets, useWidth } from '@/core/ui';
import { LeafArt } from './Back';
import { Crash } from './Crash';
import { Grove } from './Grove';
import type { Stage } from './stage';
import { Doors, Hall, Kiln, Mirrors, Offset, Post, Scraps } from './Ways';
import { Come, useTurn } from './motion';
import { Piece } from './Piece';
import { cutAt, useScenes, type Scene } from './scenes';
import { cutOf, glaze, leafColor, petals, rand, rows } from './shapes';

/** Вещь, на которую и так смотришь, показывается последней. */
const turned = (list: Scene[], now: string | null) => [...list.filter((x) => x.key !== now), ...list.filter((x) => x.key === now)];
const TABS = ['/', '/feed', '/music', '/near', '/talks', '/me'];
const WAYS: Partial<Record<Effect, ComponentType<Stage>>> = { glitch: Crash, forest: Grove, trip: Doors, lamp: Hall, clay: Kiln, cut: Scraps, wheel: Mirrors, print: Offset, stamp: Post };
export function Front() {
  const world = useMood((s) => s.world), { loud, calm, parts } = useTheme(), W = useWidth(), H = useWindowDimensions().height, ins = useInsets(), path = usePathname(), scenes = useScenes(world?.by), dock = useDock(), text = dock.text;
  const { slide } = body, ride = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - Math.abs(slide.value) / (H * 0.4)), transform: [{ translateY: -slide.value }] }), [H]);
  if (!world || !loud || world.fx === 'bare' || !parts.has('bits') || (dock.by && dock.by !== world.by)) return null;
  const low = H - (TABS.includes(path) || path.startsWith('/thing/') ? SIZE.tabs + ins.bottom : 0), p = { w: world, k: loud, W, H, low, calm, seed: world.by ?? world.name, top: ins.top, bar: parts.has('bar'), /** В ленте вокруг вещи есть воздух, на остальных экранах у самого края уже начинается текст. */ show: path === '/feed' ? 54 : 24 };
  // Куски едут вместе со страницей и гаснут, как только её листают.
  // В ленте у каждого мира свой способ заразить экран. На остальных экранах просто куски у краёв.
  const Way = text !== null ? WAYS[world.fx] : undefined;
  if (Way) return <Animated.View exiting={calm ? undefined : FadeOut.duration(200)} pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden key={`${world.by}${dock.thing}`} style={[StyleSheet.absoluteFill, { overflow: 'hidden' }, ride]}><Way {...p} low={dock.card ? dock.card.bottom + 10 + dock.height : low} text={text!} card={dock.card} scenes={turned(scenes, dock.thing)} /></Animated.View>;
  return <Animated.View exiting={calm ? undefined : FadeOut.duration(200)} pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden key={`${world.by}${world.fx}`} style={[StyleSheet.absoluteFill, { overflow: 'hidden' }, ride]}><Edges {...p} /><Cast {...p} scenes={scenes} text={path === '/feed' ? text : null} /></Animated.View>;
}
interface Fx { w: World; k: number; W: number; H: number; low: number; top: number; show: number; /** Нижнюю панель мир тоже красит. */ bar: boolean; calm: boolean; seed: string }

/** Три места у краёв. Куски сменяют друг друга по очереди. */
function Cast({ w, k, W, H, low, top, show, calm, seed, scenes, text }: Fx & { scenes: Scene[]; /** Ниже этого в ленте текст. */ text: number | null }) {
  const turn = useTurn(3600, calm), size = Math.round(74 + 30 * k), seats = [[W - show, H * 0.24], [show - size, H * 0.4], show > 40 ? [W - show * 0.8, H * 0.44] : [W - show, low - H * 0.26]].map(([x, y], n) => [x, text === null ? y : n ? Math.min(y, text - size * 0.9) : Math.max(top + 62, Math.min(y, text - size * 1.75))]);
  return <>{seats.map(([x, y], n) => { const i = n + 3 * Math.floor((turn + 2 - n) / 3), cut = cutAt(scenes, i, seed), r = rand(`${seed}s${i}`), a = r() * 30 - 15; return <Come key={i} way="slap" delay={i < 3 ? 900 + n * 380 : 0} turn={a} calm={calm} style={{ left: x, top: y }}><View testID="scene">{cut ? <Piece cut={cut} w={size} path={cutOf(w.fx, size, i, r)} world={w} /> : <Motif world={w} size={size * 0.8} color={w.a} />}</View></Come>; })}</>;
}

/** Что мир оставляет на самой кромке окна. */
function Edges({ w, k, W, H, low, top, bar, calm, seed }: Fx) {
  // Верх экрана занят заголовком и кнопками, поэтому кусочки держатся боков и нижней кромки.
  const n = 2 + Math.round(k * 8);
  const bits = useMemo(() => { const r = rand(`${seed}e`); return Array.from({ length: n }, (_, i) => ({ side: i % 3, t: r(), size: 18 + r() * 18, a: r() * 360, color: leafColor(r), delay: 700 + i * 120, rows: w.fx === 'glitch' ? rows(Math.round(W * (0.1 + r() * 0.2)), 8 + Math.round(r() * 8), r) : null })); }, [seed, n, W, w.fx]);
  const melt = useMemo(() => (w.fx === 'clay' ? { sky: glaze(W, 5 + k * 9, rand(`${seed}g`)), bar: glaze(W, 1 + k * 3, rand(`${seed}h`)) } : null), [w.fx, W, k, seed]);
  if (melt) { const glass = mix(w.b, '#ffffff', 0.12), Drip = ({ d }: { d: string }) => <Svg width={W} height={52}><Path d={d} fill={glass} /><Path d={d} fill="none" stroke="#ffffff" strokeOpacity={0.55} strokeWidth={2.4} strokeDasharray="26 60" transform="translate(3 -4)" /></Svg>; return <><Come way="pour" delay={250} calm={calm} style={{ left: 0, top: Math.max(0, top - 10) }}>{top > 10 ? <View style={{ position: 'absolute', left: 0, right: 0, bottom: 50, height: top, backgroundColor: glass }} /> : null}<Drip d={melt.sky} /></Come>{bar ? <Come way="pour" delay={900} calm={calm} style={{ left: 32, width: W - 64, overflow: 'hidden', top: low - 5 }}><Drip d={melt.bar} /></Come> : null}</>; }
  if (w.fx === 'trip' || w.fx === 'wheel') { const S = 90 + 60 * k, d = petals(S / 2, 10, 0.6), e = petals(S / 3, 10, 0.55); return <>{([[22 - S, H * 0.14], [W - 22, H * 0.58], [22 - S, low - S * 0.8], [W - 22, H * 0.36]] as const).slice(0, 2 + Math.round(k * 2)).map(([x, y], i) => <Come key={i} way="grow" delay={500 + i * 260} turn={i * 24} calm={calm} style={{ left: x, top: y }}><Svg width={S} height={S} viewBox={`${-S / 2} ${-S / 2} ${S} ${S}`}><Path d={d} fill={i % 2 ? w.b : w.a} fillOpacity={0.9} /><Path d={e} fill={i % 2 ? w.a : w.b} /></Svg></Come>)}</>; }
  return (
    <>
      {bits.map((b, i) => {
        const at = b.side === 0 ? { left: b.t * (W - 30), top: low - b.size * 0.55 } : { left: b.side === 1 ? -b.size * 0.45 : W - b.size * 0.55, top: H * (0.15 + b.t * 0.65) };
        if (w.fx === 'forest') return <Come key={i} way="fall" delay={b.delay} turn={b.a} calm={calm} style={at}><LeafArt size={b.size * 1.15} color={b.color} /></Come>;
        if (b.rows) return <Come key={i} way="step" delay={b.delay} calm={calm} style={b.side === 0 ? { left: at.left, top: low - 7 } : b.side === 1 ? { left: 0, top: at.top, width: 15, overflow: 'hidden' } : { left: W - 15, top: at.top }}><Svg width={W * 0.3} height={16}><Path d={b.rows.dim} fill="#0b0b0b" /><Path d={b.rows.bright} fill={i % 3 ? '#0b0b0b' : '#3a2bf0'} /></Svg></Come>;
        return <Come key={i} way="slap" delay={b.delay} turn={b.a % 50} calm={calm} style={at}><Motif world={w} size={b.size * 1.1} color={i % 2 ? w.b : w.a} /></Come>;
      })}
    </>
  );
}
