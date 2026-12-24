// Сбой в ленте: ломается сам экран. Вещи автора застревают в поломках по бокам целиком, края карточки рвутся, окно зависает и тянет за собой копии.
// Из-под вещи ничего не лезет. Текст и кнопки закрывает только рывок, он длится четверть секунды.
import { useEffect, useId, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { ClipPath, Defs, G, Image, Path, Rect } from 'react-native-svg';
import { create } from 'zustand';
import { body, useBody, usePoke } from '@/core/design/body';
import { useMood, useTheme } from '@/core/design/theme';
import { mix, type World } from '@/core/design/worlds';
import { usePlayer } from '@/features/music/player';
import { Copy } from './Caught';
import { Come, useTurn } from './motion';
import { Fill } from './Piece';
import { cutAt, type Cut, type Scene } from './scenes';
import { rand, rows } from './shapes';

const RED = '#ff2d4a', CYAN = '#16e0ff', BLACK = '#0b0b0b', HEIGHTS = [4, 6, 8, 12, 16, 22];
/** Рывок: 0 покой, дальше номер кадра. */
export const useTear = create<{ n: number }>(() => ({ n: 0 }));
export interface Stage { W: number; H: number; /** Нижняя кромка: верх панели. */ low: number; top: number; /** Где начинается текст. */ text: number; card: { top: number; bottom: number } | null; k: number; calm: boolean; seed: string; w: World; scenes: Scene[] }

/** Растянутые пиксели: крайний столбик картинки тянется в сторону. */
function Smear({ cut, x, y, long, t, h, id, world, end }: { cut: Cut; x: number; y: number; long: number; t: number; h: number; id: string; world: World; end: boolean }) {
  if (long < 2) return null; const big = long * 26, at = end ? 0.86 : 0.1;
  return <G><Defs><ClipPath id={id}><Rect x={x} y={y} width={long} height={t - 0.6} /></ClipPath></Defs><G clipPath={`url(#${id})`}>{cut.scene.uri ? <Image href={{ uri: cut.scene.uri }} x={x - big * at} y={0} width={big} height={h} preserveAspectRatio="none" /> : <Rect x={x} y={y} width={long} height={t} fill={y % 3 ? world.a : world.b} />}</G></G>;
}
/** Кусок вещи, который плохо раскодировался. left и right: сколько места по бокам под сдвиги, out: в какую сторону тянется до края экрана. */
function Broken({ cut, w, h, left, right, out, seed, world }: { cut: Cut; w: number; h: number; left: number; right: number; out: -1 | 1; seed: string; world: World }) {
  const id = useId().replace(/\W/g, ''), all = left + w + right;
  const bands = useMemo(() => { const r = rand(seed), list = []; for (let y = 0; y < h; ) { const t = Math.min(h - y, HEIGHTS[(r() * 6) | 0]), q = r(); list.push({ y, t, dx: q < 0.62 ? 0 : Math.round((r() - 0.5) * 30), junk: r() < 0.07 ? rows(w, t, r) : null, far: r() < 0.62, near: r() < 0.24 ? 10 + r() * 22 : 0 }); y += t; } return list; }, [seed, w, h]);
  return (
    <Svg width={all} height={h}>
      <Defs>{bands.map((b, i) => <ClipPath key={i} id={`${id}b${i}`}><Rect x={0} y={b.y} width={w} height={b.t} /></ClipPath>)}</Defs>
      {bands.map((b, i) => { const x = left + b.dx, L = out > 0 ? all - x - w : x; return (
        <G key={i}>
          {b.far ? <Smear cut={cut} x={out > 0 ? x + w : 0} y={b.y} long={L} t={b.t} h={h} id={`${id}f${i}`} world={world} end={out > 0} /> : null}
          {b.near ? <Smear cut={cut} x={out > 0 ? x - b.near : x + w} y={b.y} long={b.near} t={b.t} h={h} id={`${id}n${i}`} world={world} end={out < 0} /> : null}
          <Rect x={x - (b.dx ? 5 : 2.5)} y={b.y} width={w} height={b.t} fill={RED} /><Rect x={x + (b.dx ? 5 : 2.5)} y={b.y} width={w} height={b.t} fill={CYAN} />
          <G transform={`translate(${x} 0)`}>{b.junk ? <><Rect y={b.y} width={w} height={b.t} fill={BLACK} /><G transform={`translate(0 ${b.y})`}><Path d={b.junk.dim} fill="#6c6a64" /><Path d={b.junk.bright} fill={mix(world.a, '#ffffff', 0.4)} /></G></> : <G clipPath={`url(#${id}b${i})`}><Fill cut={cut} w={w} h={h} world={world} />{b.dx ? <G opacity={0.4} transform="translate(6 0)"><Fill cut={cut} w={w} h={h} world={world} /></G> : null}</G>}</G>
        </G>); })}
    </Svg>
  );
}
/** Зависшее окно: тащилось от края и оставило за собой копии. В последней вещь видна целиком. */
function Hung({ cut, s, x, y, from, calm, world, copies }: { cut: Cut; s: number; x: number; y: number; from: number; calm: boolean; world: World; copies: number }) {
  return <>{Array.from({ length: copies }, (_, i) => { const t = copies < 2 ? 1 : i / (copies - 1); return (
    <Come key={i} way="step" delay={i * 90} calm={calm} style={{ left: x - (1 - t) * 7 + Math.sin(t * 3.1) * 9, top: from + (y - from) * t, width: s, height: s + 14, backgroundColor: '#d8d4cb', borderWidth: 1.5, borderTopColor: '#ffffff', borderLeftColor: '#ffffff', borderRightColor: '#55524b', borderBottomColor: '#55524b', padding: 1.5 }}>
      <View style={{ height: 12, backgroundColor: i === copies - 1 ? '#1b3fa0' : '#7d8493', flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', paddingRight: 2 }}><View style={{ width: 8, height: 8, backgroundColor: '#d8d4cb', borderRightWidth: 1, borderBottomWidth: 1, borderColor: '#55524b' }} /></View>
      {i === copies - 1 ? <Svg width={s - 6} height={s - 4}><Fill cut={cut} w={s - 6} h={s - 4} world={world} /></Svg> : <View style={{ flex: 1, backgroundColor: i % 2 ? mix(world.a, '#ffffff', 0.35) : '#eceae4' }} />}
    </Come>); })}</>;
}
/** Обрывки на боках карточки и у кромок: чёрные строки и растянутые куски вещи. Уже полей карточки, поэтому слов не касаются. */
function Sides({ cut, W, low, card, n, seed, world }: Pick<Stage, 'W' | 'low' | 'card' | 'seed'> & { cut: Cut | null; n: number; world: World }) {
  const id = useId().replace(/\W/g, ''), from = card ? card.top + 14 : low - 200, high = low + 10 - from;
  const bits = useMemo(() => { const r = rand(seed); return Array.from({ length: n }, (_, i) => { const t = 4 + Math.round(r() * 12), long = 13 + Math.round(r() * 8); return { right: i % 2 > 0, y: Math.round((i / n + r() * 0.08) * (high - 40)), t, long, noise: i % 3 ? null : rows(long, t, r) }; }); }, [seed, n, high]);
  const foot = useMemo(() => { const r = rand(`${seed}f`), a = Math.round(W * (0.12 + r() * 0.2)), b = Math.round(W * (0.12 + r() * 0.2)); return [{ x: Math.round(r() * W * 0.08), d: rows(a, 8, r), a }, { x: Math.round(W * 0.66 + r() * W * 0.06), d: rows(b, 8, r), a: b }]; }, [seed, W]);
  return (
    <Svg width={W} height={high} style={{ position: 'absolute', left: 0, top: from }}>
      {bits.map((b, i) => b.noise || !cut ? <G key={i} transform={`translate(${b.right ? W - b.long : 0} ${b.y})`}><Rect width={b.long} height={b.t} fill={BLACK} />{b.noise ? <Path d={b.noise.bright} fill={mix(world.a, '#ffffff', 0.4)} /> : null}</G> : <G key={i}><Rect x={b.right ? W - b.long - 3 : 3} y={b.y} width={b.long} height={b.t} fill={b.right ? RED : CYAN} /><Smear cut={cut} x={b.right ? W - b.long : 0} y={b.y} long={b.long} t={b.t} h={high} id={`${id}s${i}`} world={world} end={!b.right} /></G>)}
      {foot.map((q, i) => <G key={`f${i}`} transform={`translate(${q.x} ${high - 14})`}><Path d={q.d.dim} fill={BLACK} /><Path d={q.d.bright} fill={BLACK} /></G>)}
    </Svg>
  );
}
/** Рывок поперёк экрана. Живёт доли секунды. */
function Tear({ n, W, low, top, k, seed, cut, w }: Stage & { n: number; cut: Cut | null }) {
  const id = useId().replace(/\W/g, ''), H = low - top, r = rand(`${seed}t${n}`), list = Array.from({ length: 2 + Math.round(k * 4) }, (_, i) => { const t = 3 + Math.round(r() * 15), long = Math.round(W * (0.25 + r() * 0.75)); return { x: r() < 0.5 ? 0 : W - long, y: Math.round(((i + r()) / (2 + k * 4)) * H), t, long, noise: r() < 0.5 ? rows(long, t, r) : null }; });
  return <Svg width={W} height={H} style={{ position: 'absolute', left: 0, top }}>{list.map((b, i) => b.noise || !cut ? <G key={i} transform={`translate(${b.x} ${b.y})`}><Rect width={b.long} height={b.t} fill={BLACK} />{b.noise ? <Path d={b.noise.bright} fill={mix(w.a, '#ffffff', 0.4)} /> : null}</G> : <Smear key={i} cut={cut} x={b.x} y={b.y} long={b.long} t={b.t} h={H} id={`${id}t${i}`} world={w} end={i % 2 > 0} />)}</Svg>;
}
/** Рывки по расписанию и от касания, под музыку чаще. Между ними экран стоит не меньше полутора секунд: его можно читать, и мерцания нет. */
function useTears(on: boolean, k: number, playing: boolean) {
  useEffect(() => {
    if (!on) return; let live = true, n = 0, last = 0, timer: ReturnType<typeof setTimeout>; const wait = (ms: number, go: () => void) => { timer = setTimeout(() => { if (live) go(); }, ms); };
    const step = (left: number) => { n++; useTear.setState({ n: left ? n : 0 }); body.hit.value = left ? n : 0; if (left) wait(70, () => step(left - 1)); else { last = Date.now(); wait((k > 0.5 ? (playing ? 1500 : 2600) : 7000) + Math.random() * (playing ? 900 : 2200), () => step(3)); } };
    const off = usePoke.subscribe(() => { if (!body.hit.value && last && Date.now() - last > 1500) { clearTimeout(timer); step(3); } });
    wait(900, () => step(3));
    return () => { live = false; off(); clearTimeout(timer); useTear.setState({ n: 0 }); body.hit.value = 0; };
  }, [on, k, playing]);
}
export function Crash(p: Stage) {
  const { W, top, text, k, calm, seed, w, scenes } = p, full = k > 0.5, turn = useTurn(full ? 1500 : 4000, calm), n = useTear((s) => s.n); useTears(!calm, k, usePlayer((s) => s.playing));
  const up = top + 68, room = text - 6 - up, s = Math.round(Math.max(58, Math.min(108, W * 0.255, room * 0.5)) * (full ? 1 : 0.8)), deal = Math.floor(turn / 3), one = cutAt(scenes, deal * 3, seed), two = cutAt(scenes, Math.floor((turn + 2) / 4) * 3 + 1, seed), three = cutAt(scenes, deal * 3 + 2, seed), slab = Math.min(128, W - 230), reach = 34;
  if (room < 60) return null;
  return (
    <>
      <Sides {...p} cut={one} world={w} n={full ? 11 : 4} seed={`${seed}${Math.floor(turn / 2)}`} />
      {one ? <Come key={`a${deal}`} way="step" delay={turn ? 0 : 260} calm={calm} style={{ left: W - s - 12 - reach, top: up }}><View testID="scene"><Broken cut={one} w={s} h={s} left={reach} right={12} out={1} seed={`${seed}a${turn}`} world={w} /></View></Come> : null}
      {two && full ? <View key={`b${Math.floor((turn + 2) / 4)}`} testID="scene" style={StyleSheet.absoluteFill}><Hung cut={two} s={s} x={9} y={up + room - s - 14} from={up + 2} calm={calm} world={w} copies={Math.max(1, Math.min(8, Math.round((room - s - 14) / 11)))} /></View> : null}
      {three && full && slab > 56 ? <Come key={`c${deal}`} way="step" delay={turn ? 120 : 700} calm={calm} style={{ left: 142, top: top + 15 }}><View testID="scene"><Broken cut={three} w={slab - 16} h={46} left={8} right={8} out={-1} seed={`${seed}c${turn}`} world={w} /></View></Come> : null}
      {n ? <Tear {...p} n={n} cut={one} /> : null}
    </>
  );
}

const SLICES = [[0.04, 0.2], [0.36, 0.13], [0.62, 0.22]] as const;
/** Карточка, которую рвёт сбой: на время рывка три её полосы съезжают вбок с цветной каймой. Вокруг карточки ничего не меняется. */
export function Cracked({ on, children }: { on: boolean; children: ReactNode }) {
  const n = useTear((s) => (on ? s.n : 0)), fx = useMood((s) => s.world?.fx), [h, setH] = useState(0), push = useBody(9), live = n > 0 && fx === 'glitch' && h > 0;
  return <Animated.View style={live ? undefined : push} onLayout={(e) => setH(e.nativeEvent.layout.height)}>{children}{live ? SLICES.map(([y, t], i) => <Slice key={i} i={i} y={y * h} t={t * h}>{children}</Slice>) : null}</Animated.View>;
}
function Slice({ i, y, t, children }: { i: number; y: number; t: number; children: ReactNode }) {
  const move = useBody(i * 3 + 1), { field, dark } = useTheme(), box = { position: 'absolute' as const, left: 0, right: 0, top: 0, bottom: 0 };
  return <Animated.View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[{ position: 'absolute', left: 0, right: 0, top: y, height: t }, move]}><View style={[box, { backgroundColor: RED, transform: [{ translateX: -5 }] }]} /><View style={[box, { backgroundColor: CYAN, transform: [{ translateX: 5 }] }]} /><View style={[box, { overflow: 'hidden', backgroundColor: dark ? '#171b24' : field.slice(0, 7) }]}><View style={{ position: 'absolute', left: 0, right: 0, top: -y }}><Copy.Provider value={true}>{children}</Copy.Provider></View></View></Animated.View>;
}

/** Сзади, на плакате: от карточки остался след, как от зависшего окна, а плакат рвётся от краёв к середине. */
export function CrashBehind({ W, top, text, card, k, calm, seed, w }: Omit<Stage, 'H' | 'low' | 'scenes'>) {
  const { panel, id } = useTheme(), full = k > 0.5, up = top + 62, room = text - up;
  const tears = useMemo(() => { const r = rand(`${seed}p`); return Array.from({ length: full ? 7 : 3 }, (_, i) => { const long = Math.round(W * (0.12 + r() * 0.26)), t = 6 + Math.round(r() * 20); return { left: i % 2 > 0, y: Math.round(up + ((i + r() * 0.7) / 7) * room), long, t, d: rows(long, t, r) }; }); }, [seed, W, up, room, full]);
  return (
    <>
      {tears.map((b, i) => <Come key={i} way="step" delay={200 + i * 80} calm={calm} style={{ top: b.y, [b.left ? 'left' : 'right']: 0 }}><Svg width={b.long} height={b.t}><Rect width={b.long} height={b.t} fill={BLACK} /><Path d={b.d.dim} fill="#6c6a64" /><Path d={b.d.bright} fill={mix(w.a, '#ffffff', 0.3)} /></Svg></Come>)}
      {card ? Array.from({ length: full ? 4 : 2 }, (_, i, a = full ? 4 : 2) => a - i).map((i) => <Come key={`${id}${i}`} way="step" delay={500 + i * 110} calm={calm} style={{ left: 12 + i * 2.5, top: card.top - i * 9, width: W - 24, height: 90, borderRadius: 24, backgroundColor: panel[0].slice(0, 7), boxShadow: '0 0 0 1.2px #0b0b0b55' }}>{null}</Come>) : null}
    </>
  );
}
