// Дымка на входе и вещи в ней. Вещью становится каждая убежавшая буква. От каждого автора понемногу, поэтому главного здесь нет.
import { Image } from 'expo-image';
import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { CLIP } from '@/core/design/tokens';
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Defs, Ellipse, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { ASSETS, type AssetName } from '@/core/data/assets.gen';
import { words } from '@/core/i18n';
import { DAWN } from '@/core/design/air';
import { Air, T } from '@/core/ui';
import { LeafArt } from './fx/Back';
import { LEAF, arcs, petals, rand, rows, twig } from './fx/shapes';

const useT = words({ uk: { hi: 'привіт.\nя просто подивитися', idea: 'ідея.exe', hang: 'Не відповідає. Зачекати?' }, ru: { hi: 'привет.\nя просто посмотреть', idea: 'идея.exe', hang: 'Не отвечает. Подождать?' } });
const PICS: [AssetName, number, number][] = [['things/film', 54, 106], ['things/hum', 110, 80], ['things/patch', 98, 96], ['things/shroom', 92, 100], ['things/window', 92, 101], ['things/beat', 108, 97], ['photos/moth', 88, 88], ['photos/sketch', 78, 104], ['photos/dog', 90, 90], ['photos/jacket-cut', 82, 118]];
const DRAWN = ['rows', 'arcs', 'dream', 'twig', 'leaves', 'hi', 'idea'] as const;
type Find = (typeof DRAWN)[number] | (typeof PICS)[number];
export interface Bloom { key: number; x: number; y: number; delay: number; find: Find; tilt: number; ms: number }
/** Одна и та же вещь не выпадает дважды подряд. */
let bag: Find[] = [], count = 0;
export function bloom(x: number, y: number, delay: number): Bloom { if (!bag.length) bag = [...PICS, ...DRAWN].map((v) => [Math.random(), v] as const).sort((a, b) => a[0] - b[0]).map(([, v]) => v); return { key: ++count, x, y, delay, find: bag.pop()!, tilt: (Math.random() - 0.5) * 26, ms: 6200 + Math.random() * 1500 }; }

export function Sea({ calm, finds, room }: { calm: boolean; finds: Bloom[]; /** Сколько места над названием: на низком экране вещи мельче. */ room: number }) {
  const k = Math.min(1, Math.max(0.6, room / 216));
  return (
    <View pointerEvents="none" accessible={false} aria-hidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', inset: 0, ...CLIP }}>
      <Air colors={DAWN} />
      {finds.map((f) => <Drift key={f.key} f={f} k={k} calm={calm} />)}
      <Fog left="-25%" top="24%" ms={19000} calm={calm} /><Fog left="-60%" top="56%" ms={26000} calm={calm} /><Fog left="20%" top="-20%" ms={31000} calm={calm} />
    </View>
  );
}
const D = 170, AT = [0, 0.055, 0.72, 1];
function Drift({ f, k, calm }: { f: Bloom; k: number; calm: boolean }) {
  const t = useSharedValue(calm ? 0.3 : 0); useEffect(() => { if (!calm) t.value = withDelay(f.delay, withTiming(1, { duration: f.ms, easing: Easing.linear })); }, [calm, f, t]);
  const style = useAnimatedStyle(() => ({ opacity: interpolate(t.value, AT, [0, 1, 0.95, 0]), transform: [{ translateY: interpolate(t.value, AT, [0, 0, -12, -38]) }, { rotate: `${f.tilt + interpolate(t.value, AT, [-30, 0, 5, 12])}deg` }, { scale: k * interpolate(t.value, AT, [0.25, 1, 1, 1.2]) }] }), [f, k]);
  return <Animated.View style={[{ position: 'absolute', left: f.x - D / 2, top: f.y - D / 2, width: D, height: D, alignItems: 'center', justifyContent: 'center' }, style]}>{typeof f.find === 'string' ? <Drawn kind={f.find} seed={f.key} /> : <Image source={ASSETS[f.find[0]]} contentFit={f.find[0].startsWith('photos') && !f.find[0].endsWith('cut') ? 'cover' : 'contain'} style={[{ width: f.find[1], height: f.find[2] }, f.find[0].startsWith('photos') && !f.find[0].endsWith('cut') ? S.print : null]} />}</Animated.View>;
}
/** Кусочки миров, у которых нет фотографии: сбой, узор, ветка, окошко. */
function Drawn({ kind, seed }: { kind: (typeof DRAWN)[number]; seed: number }) {
  const t = useT(), art = useMemo(() => { const r = rand(seed); return { rows: kind === 'rows' ? rows(130, 28, r) : null, arcs: kind === 'arcs' ? arcs(116, 58, r) : null, twig: kind === 'twig' ? twig(140, 13, r) : null }; }, [kind, seed]);
  if (art.rows) return <Svg width={130} height={28}><Rect width={130} height={28} fill="#0b0b0b" /><Path d={art.rows.dim} fill="#6c6a64" /><Path d={art.rows.bright} fill="#efeae0" /></Svg>;
  if (art.arcs) return <Svg width={116} height={58}><Rect width={116} height={58} fill="#0b0b0b" /><Path d={art.arcs[0]} fill="#5a4bff" /><Path d={art.arcs[1]} fill="#1fb5a8" /><Path d={art.arcs[2]} fill="#ff5a5a" /></Svg>;
  if (art.twig) return <Svg width={150} height={90} viewBox="-4 -20 150 90"><Path d={art.twig.wood} stroke="#5b4a32" strokeWidth={3.5} fill="none" strokeLinecap="round" />{art.twig.leaves.map((l, i) => <G key={i} transform={`translate(${l.x} ${l.y}) rotate(${l.turn}) scale(${l.size / 50}) translate(0 -17)`}><Path d={LEAF} fill={l.color} /></G>)}</Svg>;
  if (kind === 'dream') return <Svg width={108} height={108} viewBox="-54 -54 108 108">{([[54, 16, 0.62, '#ff4fb0'], [48, 14, 0.72, '#9a62ff'], [39, 16, 0.74, '#28c7ff'], [31, 18, 0.6, '#ffe14a'], [22, 14, 0.8, '#ff9fd4'], [12, 20, 0.7, '#28c7ff']] as const).map(([R, n, w, c]) => <Path key={R} d={petals(R, n, w)} fill={c} fillOpacity={0.9} stroke="#ffffff" strokeOpacity={0.4} strokeWidth={0.6} />)}</Svg>;
  if (kind === 'leaves') return <View style={{ transform: [{ rotate: '-18deg' }] }}><LeafArt size={84} color="#4b8a2a" /><View style={{ marginLeft: 30 }}><LeafArt size={56} color="#8fae3c" /></View></View>;
  if (kind === 'hi') return <View style={S.note}><T color="#000000" style={{ fontSize: 14, lineHeight: 19 }}>{t.hi}</T></View>;
  return <View style={S.window}><View style={S.bar}><T look="bold" color="#ffffff" style={{ fontSize: 13, lineHeight: 18 }}>{t.idea}</T></View><T color="#111111" style={{ fontSize: 13, lineHeight: 18, padding: 8 }}>{t.hang}</T></View>;
}
const S = StyleSheet.create({
  print: { borderWidth: 5, borderColor: '#fffdf8', boxShadow: '0 5px 12px -5px #04264d88' },
  note: { backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#000000', paddingHorizontal: 10, paddingVertical: 8 },
  window: { width: 150, backgroundColor: '#d6d2ca', boxShadow: 'inset 1px 1px 0 #ffffff, inset -1px -1px 0 #4a4a4a, 0 5px 12px -5px #04264d88', padding: 3 }, bar: { backgroundColor: '#1b4fa8', paddingHorizontal: 6 },
});
function Fog({ left, top, ms, calm }: { left: `${number}%`; top: `${number}%`; ms: number; calm: boolean }) {
  const t = useSharedValue(0); useEffect(() => { t.value = calm ? 0 : withRepeat(withTiming(1, { duration: ms, easing: Easing.inOut(Easing.ease) }), -1, true); }, [calm, ms, t]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: t.value * 90 }, { translateY: -t.value * 30 }, { scale: 1 + t.value * 0.12 }] }));
  return <Animated.View style={[{ position: 'absolute', left, top, width: '150%', aspectRatio: 1.5 }, style]}><Svg width="100%" height="100%" viewBox="0 0 150 100"><Defs><RadialGradient id="fog" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#ffffff" stopOpacity={0.5} /><Stop offset=".45" stopColor="#ffffff" stopOpacity={0.28} /><Stop offset="1" stopColor="#ffffff" stopOpacity={0} /></RadialGradient></Defs><Ellipse cx="75" cy="50" rx="75" ry="50" fill="url(#fog)" /></Svg></Animated.View>;
}
