// Издалека мир только выглядывает из своей плитки. Очередь идёт по авторам, а не по вещам: у кого вещей больше, тот не выглядывает чаще.
import { useIsFocused } from 'expo-router';
import { View } from 'react-native';
import { useMood, useTheme } from '@/core/design/theme';
import { reachOf } from '@/core/design/worlds';
import { Motif, useWorld } from '@/core/ui';
import { turnOf } from './cuts';
import { Come, useTurn } from './motion';
import { Piece } from './Piece';
import { cutAt, useScenes } from './scenes';
import { cutOf, rand } from './shapes';

/** Номер плитки, из которой сейчас выглядывает мир, или -1. */
export function useLeak(authors: string[], on: boolean) {
  const focused = useIsFocused(), { immune } = useMood(), { calm } = useTheme(), live = on && focused && !immune && !calm, turn = useTurn(4200, !live);
  return live && turn && authors.length ? turnOf(authors, turn - 1) : -1;
}
/** top: плитка верхнего ряда. Над ней заголовок экрана, поэтому выше своего края мир там не поднимается. */
export function Leak({ author, n, top }: { author: string; n: number; top?: boolean }) {
  const w = useWorld(author), scenes = useScenes(author), quiet = useMood((s) => s.loud === 'quiet'), r = rand(`${author}${n}`), size = quiet ? 40 : 58; if (w.fx === 'bare' || !reachOf(w, 0.5).has('bits')) return null;
  const bits = ([[-12, 0.18, 1], [0.82, -0.05, 0.62], [0.9, 0.62, 0.8]] as const).slice(0, quiet ? 1 : 3);
  return <View pointerEvents="none" aria-hidden accessible={false} importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', inset: 0 }}>{bits.map(([x, y, k], i) => { const s = Math.round(size * k), cut = cutAt(scenes, n + i, author); return <Come key={i} way="slap" delay={i * 240} turn={r() * 40 - 20} calm={false} style={{ left: x < 0 ? x : `${x * 100}%`, top: `${(top ? Math.max(0.1, y) : y) * 100}%` }}>{cut && i !== 1 ? <Piece cut={cut} w={s} path={cutOf(w.fx, s, i, r)} world={w} /> : <Motif world={w} size={s} color={i % 2 ? w.a : w.edge} />}</Come>; })}</View>;
}
