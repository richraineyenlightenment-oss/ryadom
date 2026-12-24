// Кнопка C. Везде одна и та же: нажал, и открылась карта. Зажал и повёл пальцем: выбираешь место на карте, не отпуская.
import { useMemo } from 'react';
import { Dimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useTheme } from '../design/theme';
import { SIZE } from '../design/tokens';
import { words } from '../i18n';
import { ALL, Alive, useTurns } from './alive';
import { bar } from './bar';
import { useInsets } from './insets';
import { Press } from './kit';

const useT = words({ uk: { map: 'C. Карта' }, ru: { map: 'C. Карта' } });
/** Жест для любой C: from говорит, откуда буква поедет на середину карты. */
export function useHold(from: () => { x: number; y: number }) {
  return useMemo(() => Gesture.Pan().runOnJS(true).activateAfterLongPress(260).onStart((e) => { bar.map(from()); bar.finger({ x: e.absoluteX, y: e.absoluteY }); }).onUpdate((e) => { bar.finger({ x: e.absoluteX, y: e.absoluteY }); }).onEnd(() => { bar.drop(); }), [from]);
}
export function CKey({ on, kick = 0 }: { on: boolean; kick?: number }) {
  const t = useTheme(), tr = useT(), ins = useInsets(), turns = useTurns(1, on && !t.calm, 5200), from = useMemo(() => () => ({ x: -1, y: Dimensions.get('window').height - ins.bottom - SIZE.tabs / 2 }), [ins.bottom]), hold = useHold(from);
  return <GestureDetector gesture={hold}><View collapsable={false} style={{ width: 76, alignItems: 'center' }}><Press label={tr.map} onPress={() => bar.map(from())} style={{ width: 72, height: SIZE.tabs - 6, alignItems: 'center', justifyContent: 'center' }}><Alive text="C" w={42} h={46} suits={ALL} turn={turns[0] + kick} seed={4} /></Press></View></GestureDetector>;
}
