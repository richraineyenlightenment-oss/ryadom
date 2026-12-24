// Чужой мир трогает сам интерфейс: толкает карточку, кнопки и значки или заставляет их провисать.
// Двигается только картинка. Место нажатия и раскладка не меняются, толчок длится доли секунды.
import { makeMutable, useAnimatedStyle, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { create } from 'zustand';

/** hit: зерно толчка, 0 значит покой. sag: сколько градусов провисает. slide: на сколько точек страница ленты сдвинута от своего места, куски мира едут вместе с ней. wind: порыв после касания. Меняют миры, читают кнопки и карточка. */
export const body = { hit: makeMutable(0), sag: makeMutable(0), slide: makeMutable(0), wind: makeMutable(0) };
/** Где человек коснулся страницы. Мир отвечает: лес качается и роняет листья, сбой дёргается. */
export const usePoke = create<{ n: number; x: number; y: number }>(() => ({ n: 0, x: 0, y: 0 }));
export function poke(x: number, y: number) { usePoke.setState((s) => ({ n: s.n + 1, x, y })); body.wind.value = withSequence(withTiming(1, { duration: 130 }), withSpring(0, { damping: 3, stiffness: 46 })); }
/** n: чтобы соседние куски дёргались вразнобой. hang: как сильно кусок провисает и в какую сторону. */
export function useBody(n: number, hang = 0) {
  const { hit, sag } = body;
  return useAnimatedStyle(() => { const s = Math.sin(hit.value * 12.9898 + n * 78.233) * 43758.5453, q = hit.value ? s - Math.floor(s) - 0.5 : 0, jump = Math.abs(q) > 0.18 ? q : 0; return { transform: [{ translateX: Math.round(jump * 28) }, { translateY: Math.round(jump * 8) + Math.abs(hang) * sag.value * 0.5 }, { rotate: `${hang * sag.value}deg` }] }; }, [n, hang]);
}
