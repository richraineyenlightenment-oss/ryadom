// Дымка на входе: чужие вещи всплывают и уходят. От каждого понемногу, поэтому главного здесь нет.
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import { ASSETS, type AssetName } from '@/core/data/assets.gen';
import { MOTIFS, PLAIN, type MotifName } from '@/core/design/worlds';
import { Motif } from '@/core/ui';

const SPOTS = [[15, 9], [50, 5], [85, 11], [7, 26], [92, 27], [33, 19], [68, 18], [12, 62], [89, 60], [50, 67]] as const;
const PICS: [AssetName, number, number][] = [['things/film', 52, 102], ['things/hum', 110, 80], ['things/patch', 92, 90], ['things/shroom', 88, 96], ['things/window', 96, 105], ['things/beat', 104, 93], ['photos/moth', 88, 88], ['photos/sketch', 74, 98], ['photos/dog', 92, 92], ['photos/jacket-cut', 82, 121], ['photos/fungi', 96, 96]];
const COLORS = ['#ff4fb0', '#1f8dff', '#3f7d2a', '#235f5e', '#ff8a1c', '#17130f', '#5b2bd0'], SIGNS = Object.keys(MOTIFS) as MotifName[];
type Find = { pic: (typeof PICS)[number] } | { sign: MotifName; color: string; size: number };
/** Одна и та же находка не всплывает дважды подряд. */
let bag: Find[] = [];
const next = () => { if (!bag.length) bag = [...PICS.map((pic) => ({ pic })), ...SIGNS.slice(0, 7).map((sign, i) => ({ sign, color: COLORS[i], size: 54 + ((i * 17) % 40) }))].sort(() => Math.random() - 0.5); return bag.pop()!; };

export function Sea({ calm }: { calm: boolean }) {
  return (
    <View pointerEvents="none" accessible={false} aria-hidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', inset: 0, overflow: 'hidden', backgroundColor: '#d9dedd' }}>
      {SPOTS.map(([x, y], i) => <Drift key={i} x={x} y={y} i={i} calm={calm} />)}
      <Fog left="-25%" top="24%" ms={19000} calm={calm} /><Fog left="-60%" top="56%" ms={26000} calm={calm} /><Fog left="20%" top="-20%" ms={31000} calm={calm} />
    </View>
  );
}
function Drift({ x, y, i, calm }: { x: number; y: number; i: number; calm: boolean }) {
  const [{ find, tilt, n }, set] = useState(() => ({ find: next(), tilt: (Math.random() - 0.5) * 26, n: 0 })), t = useSharedValue(calm ? 0.4 : 0);
  useEffect(() => {
    if (calm) { t.value = 0.4; return; }
    const again = () => set((s) => ({ find: next(), tilt: (Math.random() - 0.5) * 26, n: s.n + 1 }));
    t.value = 0; t.value = withDelay(n ? 0 : 150 + i * 420, withTiming(1, { duration: 5600 + Math.random() * 5200, easing: Easing.inOut(Easing.ease) }, (done) => { if (done) runOnJS(again)(); }));
  }, [n, calm, i, t]);
  const style = useAnimatedStyle(() => { const v = t.value, seen = v < 0.3 ? v / 0.3 : v > 0.68 ? 1 - (v - 0.68) / 0.32 : 1; return { opacity: seen * 0.9, transform: [{ translateY: 26 - v * 60 }, { rotate: `${tilt - 10 + v * 22}deg` }, { scale: v < 0.3 ? 0.7 + v : 1 + Math.max(0, v - 0.68) * 0.6 }] }; }, [tilt]);
  const body = 'pic' in find ? <Image source={ASSETS[find.pic[0]]} contentFit={find.pic[0].startsWith('photos') && !find.pic[0].endsWith('cut') ? 'cover' : 'contain'} style={{ width: find.pic[1], height: find.pic[2], borderRadius: 3 }} /> : <Motif world={{ ...PLAIN, motif: find.sign, edge: find.color }} size={find.size} />;
  return <Animated.View style={[{ position: 'absolute', left: `${x}%`, top: `${y}%`, marginLeft: -48, marginTop: -40 }, style]}>{body}</Animated.View>;
}
function Fog({ left, top, ms, calm }: { left: `${number}%`; top: `${number}%`; ms: number; calm: boolean }) {
  const t = useSharedValue(0); useEffect(() => { t.value = calm ? 0 : withRepeat(withTiming(1, { duration: ms, easing: Easing.inOut(Easing.ease) }), -1, true); }, [calm, ms, t]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: t.value * 90 }, { translateY: -t.value * 30 }, { scale: 1 + t.value * 0.12 }] }));
  return <Animated.View style={[{ position: 'absolute', left, top, width: '150%', aspectRatio: 1.5 }, style]}><Svg width="100%" height="100%" viewBox="0 0 150 100"><Defs><RadialGradient id="fog" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#eef1f0" stopOpacity={1} /><Stop offset=".45" stopColor="#eef1f0" stopOpacity={0.7} /><Stop offset="1" stopColor="#eef1f0" stopOpacity={0} /></RadialGradient></Defs><Ellipse cx="75" cy="50" rx="75" ry="50" fill="url(#fog)" /></Svg></Animated.View>;
}
