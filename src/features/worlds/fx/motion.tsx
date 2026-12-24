// Движение миров. Двигаем только место, поворот, размер и прозрачность: это не трогает раскладку и не греет телефон.
import { useEffect, useState, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

type Way = 'slap' | 'grow' | 'fall' | 'pour' | 'fade' | 'step';
/** Появление куска. В спокойном режиме всё уже стоит на местах. */
export function Come({ way, delay = 0, turn = 0, calm, style, children }: { way: Way; delay?: number; turn?: number; calm: boolean; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const t = useSharedValue(calm ? 1 : 0);
  useEffect(() => { t.value = calm ? 1 : withDelay(delay, withTiming(1, { duration: { slap: 340, grow: 900, fall: 1500, pour: 2200, fade: 500, step: 240 }[way], easing: way === 'slap' ? Easing.out(Easing.back(2.2)) : way === 'fall' ? Easing.out(Easing.back(1.3)) : way === 'step' ? Easing.steps(4) : Easing.out(Easing.cubic) })); }, [calm, delay, way, t]);
  const move = useAnimatedStyle(() => {
    const v = t.value, seen = Math.min(1, v * 4);
    if (way === 'slap') return { opacity: seen, transform: [{ translateY: (1 - v) * -70 }, { rotate: `${turn + (1 - v) * 26}deg` }, { scale: 1.5 - v * 0.5 }] };
    if (way === 'grow') return { opacity: seen, transform: [{ rotate: `${turn}deg` }, { scale: Math.max(0.001, v) }] };
    if (way === 'fall') return { opacity: seen, transform: [{ translateY: (1 - v) * -360 }, { rotate: `${turn - (1 - v) * 70}deg` }] };
    if (way === 'pour') return { opacity: 1, transform: [{ translateY: (1 - v) * -64 }] };
    if (way === 'step') return { opacity: v < 0.25 ? 0 : 1, transform: [{ translateX: (1 - v) * 34 }] };
    return { opacity: v, transform: [{ rotate: `${turn}deg` }] };
  }, [way, turn]);
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute' }, style, move]}>{children}</Animated.View>;
}
/** Бесконечное движение: spin по кругу, sway маятником, breathe вдох и выдох. */
export function Loop({ kind, ms, by = 1, calm, style, children }: { kind: 'spin' | 'sway' | 'breathe'; ms: number; by?: number; calm: boolean; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const t = useSharedValue(0);
  useEffect(() => { t.value = 0; if (!calm) t.value = kind === 'spin' ? withRepeat(withTiming(1, { duration: ms, easing: Easing.linear }), -1) : withRepeat(withSequence(withTiming(1, { duration: ms / 4, easing: Easing.out(Easing.sin) }), withTiming(-1, { duration: ms / 2, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: ms / 4, easing: Easing.in(Easing.sin) })), -1); }, [calm, kind, ms, t]);
  const move = useAnimatedStyle(() => ({ transform: kind === 'breathe' ? [{ scale: 1 + t.value * 0.05 * by }] : [{ rotate: `${t.value * (kind === 'spin' ? 360 * by : by)}deg` }] }), [kind, by]);
  return <Animated.View pointerEvents="none" style={[style, move]}>{children}</Animated.View>;
}
/** Счётчик сцен. Стоит, когда движение выключено. */
export function useTurn(ms: number, calm: boolean) { const [n, set] = useState(0); useEffect(() => { if (calm) return; const id = setInterval(() => set((x) => x + 1), ms); return () => clearInterval(id); }, [ms, calm]); return n; }
