// Карта вглубь: выбранное место встаёт на середину, и вокруг вырастает то, из чего оно складывается. Нажал на тему или человека, и растёшь дальше.
import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSpring, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useRow } from '@/core/data/query';
import { useTheme } from '@/core/design/theme';
import { Buddy, Press, T, ThingArt, useWorld } from '@/core/ui';
import { keyOf, type Node } from './roots';

const Line = Animated.createAnimatedComponent(Path), CELL = 108;
interface Spot { x: number; y: number }
/** Места по кругу, чуть неровно, чтобы было похоже на живое, а не на схему. Одни и те же вещи всегда стоят одинаково. */
function seats(n: number, W: number, H: number): Spot[] {
  const rx = W / 2 - CELL / 2 - 4, ry = Math.min(H / 2 - 52, W * 0.72);
  return Array.from({ length: n }, (_, i) => { const a = -Math.PI / 2 + ((i + 0.5) / n) * Math.PI * 2, r = 0.92 + 0.08 * Math.sin(i * 2.4 + n); return { x: Math.cos(a) * rx * r, y: Math.sin(a) * ry * r }; });
}
export function Graph({ node, list, tint, W, H, from, onNode, onOpen }: { node: Node; list: Node[]; tint: string; W: number; H: number; /** Откуда выезжает середина, от центра. */ from: Spot; onNode: (n: Node, at: Spot) => void; onOpen: () => void }) {
  const c = useTheme(), at = useMemo(() => seats(list.length, W, H), [list.length, W, H]), p = useSharedValue(c.calm ? 1 : 0);
  useEffect(() => { p.value = c.calm ? 1 : withSpring(1, { damping: 18, stiffness: 90 }); }, [p, c.calm]);
  const mid = useAnimatedStyle(() => ({ transform: [{ translateX: from.x * (1 - p.value) }, { translateY: from.y * (1 - p.value) }] }), [from.x, from.y]);
  return (
    <View style={{ width: W, height: H }}>
      {list.map((n, i) => <Branch key={keyOf(n)} n={n} at={at[i]} i={i} W={W} H={H} tint={tint} onPress={() => onNode(n, at[i])} />)}
      <Animated.View style={[{ position: 'absolute', left: W / 2 - 75, top: H / 2 - 40, width: 150, height: 80, alignItems: 'center', justifyContent: 'center' }, mid]}>
        <Press label={node.name} onPress={onOpen} style={{ maxWidth: 150, paddingHorizontal: 14, paddingVertical: 9, backgroundColor: c.ink, borderRadius: 10 }}><T look="bold" numberOfLines={2} color={c.back} style={{ fontSize: 18, lineHeight: 23, textAlign: 'center' }}>{node.name}</T></Press>
      </Animated.View>
    </View>
  );
}
function Branch({ n, at, i, W, H, tint, onPress }: { n: Node; at: Spot; i: number; W: number; H: number; tint: string; onPress: () => void }) {
  const c = useTheme(), g = useSharedValue(c.calm ? 1 : 0); useEffect(() => { g.value = c.calm ? 1 : withDelay(160 + i * 55, withSpring(1, { damping: 13, stiffness: 110 })); }, [g, i, c.calm]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, g.value * 2), transform: [{ translateX: at.x * g.value }, { translateY: at.y * g.value }, { scale: 0.4 + 0.6 * g.value }] }), [at.x, at.y]);
  return (
    <>
      <Stem at={at} g={g} W={W} H={H} color={n.less ? c.line : tint} dash={!!n.less} />
      <Animated.View style={[{ position: 'absolute', left: W / 2 - CELL / 2, top: H / 2 - 28, width: CELL }, style]}>
        <Press label={n.why ? `${n.name}. ${n.why}` : n.name} onPress={onPress} style={{ alignItems: 'center', opacity: n.less ? 0.6 : 1 }}>
          <View style={{ height: 52, justifyContent: 'center' }}><Face n={n} tint={tint} /></View>
          <T look="bold" numberOfLines={1} style={{ fontSize: 14, lineHeight: 18, textAlign: 'center', backgroundColor: c.back, paddingHorizontal: 4 }}>{n.name}</T>{n.why ? <T numberOfLines={1} color={c.soft} style={{ fontSize: 12.5, lineHeight: 16, backgroundColor: c.back }}>{n.why}</T> : null}
        </Press>
      </Animated.View>
    </>
  );
}
function Stem({ at, g, W, H, color, dash }: { at: Spot; g: SharedValue<number>; W: number; H: number; color: string; dash: boolean }) {
  const props = useAnimatedProps(() => { const x = W / 2 + at.x * g.value, y = H / 2 + at.y * g.value; return { d: `M${W / 2} ${H / 2}Q${W / 2 + at.x * 0.2} ${H / 2 + at.y * 0.7 * g.value} ${x} ${y}` }; }, [at.x, at.y, W, H]);
  return <Svg width={W} height={H} style={StyleSheet.absoluteFill} pointerEvents="none"><Line animatedProps={props} fill="none" stroke={color} strokeWidth={3} strokeLinecap="round" strokeDasharray={dash ? '3 8' : undefined} /></Svg>;
}
function Face({ n, tint }: { n: Node; tint: string }) {
  const c = useTheme();
  if (n.kind === 'person') return <Person id={n.id} />; if (n.kind === 'thing') return <Work id={n.id} />;
  return <View style={{ width: 26, height: 26, borderRadius: 13, borderWidth: 6, borderColor: tint, backgroundColor: c.back }} />;
}
function Person({ id }: { id: string }) { return <Buddy color={useWorld(id).edge} size={46} />; }
function Work({ id }: { id: string }) { const thing = useRow('things', { id }).data; return thing ? <ThingArt thing={thing} width={52} max={50} /> : null; }
