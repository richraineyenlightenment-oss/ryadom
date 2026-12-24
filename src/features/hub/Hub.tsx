// Главный экран: ровный фон, название и четыре направления. Живёт всегда что-то одно, и очередь идёт сверху вниз, как читает взгляд: название, потом каждое слово по разу.
// Список берётся из places.ts. Когда появятся личные главные, человек будет менять именно его: порядок, слова и облики.
import { router, useIsFocused } from 'expo-router';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useTheme } from '@/core/design/theme';
import { CLIP, SIZE } from '@/core/design/tokens';
import { useLang } from '@/core/i18n';
import { WAYS, type WayId } from '@/core/places';
import { cellsOf, useDock, useGate, useInsets, useWidth, type Suit } from '@/core/ui';
import { REST } from '@/core/ui/alive/suits';
import { Brand, arriving } from '@/features/worlds/Brand';
import { CAPTION, Row } from './Row';
import { TINT, suitsOf, upper } from './looks';

/** Сколько длится очередь: название, потом слово. У слова за очередь два облика, и оно снова спокойное. */
const NAME = 5600, WORD = 1050, STEPS = 1 + WAYS.length * 4;
/** Один общий счёт на экран, поэтому двое одновременно не меняются. Шаг 0: название. Дальше у слова три смены и пауза. */
function useBeat(on: boolean) {
  const [n, setN] = useState(0); useEffect(() => { if (!on) return; const id = setTimeout(() => setN((v) => v + 1), n % STEPS === 0 ? NAME : WORD); return () => clearTimeout(id); }, [n, on]);
  const round = Math.floor(n / STEPS), step = n % STEPS; return { name: step === 0, round, turn: (i: number) => round * 3 + Math.max(0, Math.min(3, step - 1 - i * 4 + 1)) };
}
/** Покой, два облика, снова покой: слово меняется, но читают его в одном и том же виде. */
function calmly(id: WayId, text: string): Suit[] { const s = suitsOf(id, text), out: Suit[] = []; for (let i = 0; i + 1 < s.length; i += 2) out.push(REST, s[i], s[i + 1]); return out; }

export function Hub() {
  const c = useTheme(), ins = useInsets(), dock = useDock((s) => s.height), lang = useLang((s) => s.lang), here = useIsFocused(), passing = useGate((s) => !!s.pass), [size, setSize] = useState({ w: useWidth(), h: useWindowDimensions().height }), [late] = useState(() => (arriving() ? 380 : 0)), beat = useBeat(here && !passing && !c.calm);
  const suits = useMemo(() => WAYS.map((w) => calmly(w.id, upper(w[lang]))), [lang]);
  const { w: W, h: H } = size, top = ins.top + 10, room = H - SIZE.tabs - ins.bottom - dock - top, row = Math.min(122, room * 0.19), h = Math.min(44, row * 0.42), name = room - row * 4, tall = Math.min(92, name * 0.62);
  // Ширина слова от его букв: у всех четырёх одинаковая высота и одинаковая плотность.
  const wide = (text: string) => { const [first] = cellsOf(`О${text}`, 1000, 0); return Math.min(W - 40, h * 0.95 * (1000 / first.w - 1)); };
  return (
    <View collapsable={false} testID="hub" onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} style={{ flex: 1, backgroundColor: c.back, ...CLIP }}>
      {W && row > 40 ? <>
        <Brand x={20} y={top + (name - tall) / 2} width={W - 40} height={tall} on={beat.name && here} beat={beat.round} calm={c.calm} />
        {WAYS.map((way, i) => {
          const text = upper(way[lang]), y = top + name + i * row;
          return <Rise key={way.id} y={y} delay={late + i * 110} still={c.calm}><View style={{ position: 'absolute', left: 20, right: 20, top: 0, height: 1, backgroundColor: c.line }} /><View style={{ position: 'absolute', left: 20, top: (row - h - CAPTION - 4) / 2 }}><Row text={[text]} label={way[lang]} note={way.line[lang]} x={20} y={y + (row - h - CAPTION - 4) / 2} w={W - 40} letters={wide(text)} h={h} suits={suits[i]} from={0} turn={beat.turn(i)} seed={i * 3 + 2} tint={TINT[way.id]} onGo={() => router.navigate(`/to/${way.id}`)} /></View></Rise>;
        })}
      </> : null}
    </View>
  );
}
/** Строки выходят по очереди сверху вниз, один раз. */
function Rise({ y, delay, still, children }: { y: number; delay: number; still: boolean; children: ReactNode }) {
  const p = useSharedValue(still ? 1 : 0); useEffect(() => { p.value = still ? 1 : withDelay(delay, withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) })); }, [p, delay, still]);
  const style = useAnimatedStyle(() => ({ opacity: p.value, transform: [{ translateY: 18 * (1 - p.value) }] }));
  return <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: y }, style]}>{children}</Animated.View>;
}
