// Правило «Смотреть»: кадр и свет. Окна разного размера открываются и закрываются, луч ходит по ним и зажигает то, что внутри. Палец ведёт луч.
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useRows } from '@/core/data/query';
import { useTheme } from '@/core/design/theme';
import { CLIP } from '@/core/design/tokens';
import { ThingArt, useWorld, type Thing } from '@/core/ui';
import type { Sway } from './Strings';

/** Окна: где, какого размера, как быстро дышит створка. Доли экрана. */
const PANES = [[0.02, 0.05, 0.36, 0.2], [0.5, 0.02, 0.46, 0.13], [0.66, 0.2, 0.32, 0.27], [0.06, 0.32, 0.26, 0.16], [0.36, 0.44, 0.5, 0.2], [0.02, 0.56, 0.3, 0.25], [0.62, 0.7, 0.36, 0.2], [0.24, 0.8, 0.32, 0.14]] as const;
export function Frames({ W, H, sway }: { W: number; H: number; sway: Sway }) {
  const c = useTheme(), things = useRows('things', { where: { state: 'live' }, order: [['live_at', 'desc']], limit: 8 }).data ?? [], tall = Math.hypot(W, H);
  const beam = useAnimatedStyle(() => { const own = 0.5 + 0.5 * Math.sin(sway.t.value * 0.22), hold = Math.min(1, sway.hit.value * 1.4), at = W * (own * (1 - hold) + (sway.x.value / W) * hold); return { transform: [{ translateX: at - W * 0.35 }, { rotate: `${14 + Math.sin(sway.t.value * 0.17) * 9}deg` }] }; }, [W]);
  return (
    <View pointerEvents="none" accessible={false} aria-hidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, CLIP]}>
      {things.length ? PANES.map((p, i) => <Pane key={i} i={i} box={[p[0] * W, p[1] * H, p[2] * W, p[3] * H]} W={W} thing={things[i % things.length]} sway={sway} />) : null}
      <Animated.View style={[{ position: 'absolute', left: 0, top: (H - tall) / 2, width: W * 0.7, height: tall }, beam]}><LinearGradient start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} colors={c.dark ? ['#ffffff00', '#fff3c84d', '#ffffff00'] : ['#ffcf3f00', '#ffcf3f59', '#ffcf3f00']} style={StyleSheet.absoluteFill} /></Animated.View>
    </View>
  );
}
function Pane({ i, box: [x, y, w, h], W, thing, sway }: { i: number; box: readonly number[]; W: number; thing: Thing; sway: Sway }) {
  const world = useWorld(thing.author_id);
  const pane = useAnimatedStyle(() => {
    const open = Math.max(0.06, Math.min(1, 0.72 + 0.6 * Math.sin(sway.t.value * (0.16 + i * 0.023) + i * 1.9))), own = 0.5 + 0.5 * Math.sin(sway.t.value * 0.22), hold = Math.min(1, sway.hit.value * 1.4), at = W * (own * (1 - hold) + (sway.x.value / W) * hold), lit = Math.exp(-(((x + w / 2 - at) / 120) ** 2));
    return { opacity: 0.24 + 0.5 * lit, transform: [i % 2 ? { scaleY: open } : { scaleX: open }] };
  }, [x, w, W, i]);
  return <Animated.View style={[{ position: 'absolute', left: x, top: y, width: w, height: h, backgroundColor: world.a, borderWidth: 3, borderColor: world.edge, alignItems: 'center', justifyContent: 'center', ...CLIP }, pane]}><ThingArt thing={thing} width={w * 1.15} max={h * 1.3} /></Animated.View>;
}
