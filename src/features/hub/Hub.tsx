// Главный экран: вход наоборот. Из C вырастают четыре первые связи, вокруг летает всё остальное.
import { router, useIsFocused } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withDelay, withSpring, type SharedValue } from 'react-native-reanimated';
import { useTheme } from '@/core/design/theme';
import { CLIP, SIZE } from '@/core/design/tokens';
import { useLang, words } from '@/core/i18n';
import { CENTER_NAME, WAYS } from '@/core/places';
import { ALL, Alive, Press, T, passThrough, useDock, useGate, useInsets, useTurns } from '@/core/ui';
import { Field, LENSES } from './Field';
import { CAPTION, Row } from './Row';
import { TINT, suitsOf, upper } from './looks';
import { useHub } from './state';

/** Ширина слова и край, к которому оно прижато: ступеньками, чтобы между ними жил фон. */
const FORM = [[1, 0], [0.86, 1], [0.8, 0], [1, 0]] as const;
const useT = words({ uk: { center: 'Центр. Твоя сторінка, відгуки, збережене, налаштування' }, ru: { center: 'Центр. Твоя страница, отклики, сохранённое, настройки' } });
export const twist = (by = 1) => useHub.setState((s) => ({ kick: s.kick + 1, lens: LENSES[(LENSES.indexOf(s.lens) + by + LENSES.length) % LENSES.length] }));

export function Hub() {
  const c = useTheme(), t = useT(), ins = useInsets(), dock = useDock((s) => s.height), lang = useLang((s) => s.lang), here = useIsFocused(), passing = useGate((s) => !!s.pass), lens = useHub((s) => s.lens), kick = useHub((s) => s.kick), [size, setSize] = useState({ w: 0, h: 0 });
  const on = here && !passing, turns = useTurns(5, on && !c.calm), open = useSharedValue(c.calm ? 1 : 0);
  useEffect(() => { if (c.calm) { open.value = 1; return; } if (here) { open.value = 0; open.value = withDelay(120, withSpring(1, { damping: 16, stiffness: 60, mass: 1 })); } }, [here, c.calm, open]);
  const { w: W, h: H } = size, top = ins.top + 14, bottom = H - SIZE.tabs - ins.bottom - dock - 6, room = bottom - top, big = Math.min(150, room * 0.19), gap = Math.max(10, Math.min(22, room * 0.022)), h = (room - big - gap * 4) / 4 - CAPTION, cy = top + 2 * (h + CAPTION + gap);
  const spin = Gesture.Rotation().onEnd((e) => { if (Math.abs(e.rotation) > 0.35) runOnJS(twist)(e.rotation > 0 ? 1 : -1); });
  const toCenter = () => passThrough('C', { x: W / 2 - big * 0.44, y: cy, w: big * 0.88, h: big - CAPTION }, c.ink, () => router.navigate('/me'));
  return (
    <GestureDetector gesture={spin}>
      <View collapsable={false} testID="hub" onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} style={{ flex: 1, backgroundColor: c.back, ...CLIP }}>
        {W && h > 20 ? <>
          <Field W={W} H={H - SIZE.tabs} lens={lens} on={on} open={open} />
          {WAYS.map((way, i) => {
            const [k, right] = FORM[i], w = (W - 32) * k, x = right ? W - 16 - w : 16, y = i < 2 ? top + i * (h + CAPTION + gap) : cy + big + gap + (i - 2) * (h + CAPTION + gap);
            return <Grow key={way.id} i={i} x={x} y={y} dx={W / 2 - x - w / 2} dy={cy + big / 2 - y - h / 2} open={open}><Row text={[upper(way[lang])]} label={way[lang]} note={way.places.map((p) => p[lang][0]).join(' · ')} x={x} y={y} w={w} h={h} wide={W - 32} right={!!right} suits={suitsOf(way.id, upper(way[lang]))} turn={turns[i] + kick} seed={i * 3 + 2} tint={TINT[way.id]} onGo={() => router.navigate(`/to/${way.id}`)} /></Grow>;
          })}
          <View style={{ position: 'absolute', left: W / 2 - big * 0.6, top: cy, width: big * 1.2, alignItems: 'center' }}>
            <Press label={t.center} onPress={toCenter} style={{ width: big * 1.2, height: big, alignItems: 'center' }}><Alive text="C" w={big * 0.88} h={big - CAPTION} suits={ALL} turn={turns[4]} seed={4} /><View style={{ height: CAPTION, justifyContent: 'flex-end' }}><T style={{ fontSize: 14, lineHeight: 18, backgroundColor: c.back, paddingHorizontal: 5 }}>{CENTER_NAME[lang]}</T></View></Press>
          </View>
        </> : null}
      </View>
    </GestureDetector>
  );
}
/** Связь вырастает из C. */
function Grow({ i, x, y, dx, dy, open, children }: { i: number; x: number; y: number; dx: number; dy: number; open: SharedValue<number>; children: ReactNode }) {
  const style = useAnimatedStyle(() => { const q = Math.max(0, Math.min(1, open.value * 1.5 - i * 0.12)); return { opacity: Math.min(1, q * 2.5), transform: [{ translateX: dx * (1 - q) }, { translateY: dy * (1 - q) }, { scale: 0.08 + 0.92 * q }] }; }, [dx, dy, i]);
  return <Animated.View style={[{ position: 'absolute', left: x, top: y }, style]}>{children}</Animated.View>;
}
