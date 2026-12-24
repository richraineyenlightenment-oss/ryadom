// Название на главном: то же, что на входе, только спокойное. C стоит, слово после неё меняется, вещи отсюда не разлетаются.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { BOX, Pop, Sign, dress, useSignFonts } from './Mark';
import { lay, wear, type Look } from './letters';

interface Spot { x: number; y: number; size: number; look: Look }
let from: Spot | null = null;
/** Вход оставляет здесь место, где стояла C (точки экрана), и главный начинает с него. */
export const arrive = (spot: Spot) => { from = spot; };
export const arriving = () => !!from;

const SOFT = Easing.bezier(0.3, 1.35, 0.5, 1), GLIDE = Easing.bezier(0.5, 0, 0.15, 1), PLACE = { position: 'absolute', left: -BOX / 2, top: -BOX / 2, width: BOX, height: BOX, alignItems: 'center', justifyContent: 'center' } as const;
/** x, y: левый верхний угол на экране. on: сейчас очередь названия быть живым. beat: сменился, пора новое слово. */
export function Brand({ x, y, width, height, on, beat, calm }: { x: number; y: number; width: number; height: number; on: boolean; beat: number; calm: boolean }) {
  useSignFonts();
  const [start] = useState(() => { const s = from; from = null; return s; }), [{ low, looks }, setWord] = useState(() => { const w = dress(0); return start ? { ...w, looks: [start.look, ...w.looks.slice(1)] } : w; }), [shut, setShut] = useState(!!start), line = useMemo(() => lay(low, looks, width, height), [low, looks, width, height]), was = useRef(beat);
  // Приехали со входа: C доезжает, потом из неё вырастает слово.
  useEffect(() => { if (!start) return; const id = setTimeout(() => setShut(false), calm ? 0 : 620); return () => clearTimeout(id); }, [start, calm]);
  // Новый круг: буквы прячутся в C, выходит следующее слово.
  useEffect(() => {
    if (calm || beat === was.current) return; was.current = beat; setShut(true);
    const id = setTimeout(() => { setWord((a) => { const next = dress(beat); return { ...next, looks: [a.looks[0], ...next.looks.slice(1)] }; }); setShut(false); }, 520); return () => { clearTimeout(id); setShut(false); };
  }, [beat, calm]);
  useEffect(() => {
    if (calm || !on || shut) return;
    const id = setInterval(() => setWord((a) => { const k = (Math.random() * a.low.length) | 0; return { ...a, looks: a.looks.map((l, i) => (i === k ? wear(a.low[k], false) : l)) }; }), 520); return () => clearInterval(id);
  }, [on, shut, calm]);
  return (
    <View accessible accessibilityRole="header" accessibilityLabel="project C" style={{ position: 'absolute', left: x, top: y, width, height }}>
      {low.map((c, i) => i ? <Out key={i} i={i} x={line.at[i]} home={line.at[0]} y={height / 2} shut={shut} born={!!start}><Pop look={looks[i]} calm={calm}><Sign char={c} look={looks[i]} size={line.size} /></Pop></Out> : null)}
      <First x={line.at[0]} y={height / 2} start={start && !calm ? { dx: start.x - x, dy: start.y - y, k: start.size / line.size } : null}><Pop look={looks[0]} calm={calm}><Sign char="C" look={looks[0]} size={line.size} /></Pop></First>
    </View>
  );
}
function Out({ i, x, y, home, shut, born, children }: { i: number; x: number; y: number; home: number; shut: boolean; born: boolean; children: ReactNode }) {
  const g = useSharedValue(born ? 0 : 1); useEffect(() => { g.value = shut ? withDelay(i * 18, withTiming(0, { duration: 300, easing: Easing.in(Easing.quad) })) : withDelay(i * 55, withTiming(1, { duration: 520, easing: SOFT })); }, [shut, i, g]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, g.value * 3), transform: [{ translateX: home + (x - home) * g.value }, { translateY: y }, { rotate: `${-40 * (1 - g.value)}deg` }, { scale: 0.1 + 0.9 * g.value }] }), [home, x, y]);
  return <Animated.View style={[PLACE, style]}>{children}</Animated.View>;
}
function First({ x, y, start, children }: { x: number; y: number; start: { dx: number; dy: number; k: number } | null; children: ReactNode }) {
  const p = useSharedValue(start ? 0 : 1); useEffect(() => { p.value = withTiming(1, { duration: 700, easing: GLIDE }); }, [p]);
  const style = useAnimatedStyle(() => { const q = 1 - p.value, s = start ?? { dx: x, dy: y, k: 1 }; return { transform: [{ translateX: x + (s.dx - x) * q }, { translateY: y + (s.dy - y) * q }, { scale: 1 + (s.k - 1) * q }] }; }, [x, y]);
  return <Animated.View style={[PLACE, style]}>{children}</Animated.View>;
}
