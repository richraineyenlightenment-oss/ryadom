// Одна связь: живое слово и строка о том, что внутри. Нажал на букву, и она становится проходом.
import { View, type GestureResponderEvent } from 'react-native';
import { useTheme } from '@/core/design/theme';
import { Alive, Press, T, cellsOf, passThrough, type Suit } from '@/core/ui';

export const CAPTION = 24;
interface Props { /** Строки слова: длинное имя ложится в две. */ text: string[]; label: string; note: string; x: number; y: number; w: number; /** Высота одной строки букв. */ h: number; suits: Suit[]; turn: number; seed: number; tint: string; onSuit?: (n: number) => void; onGo: () => void; right?: boolean; /** Строке о разделах можно быть шире слова. */ wide?: number; /** Буквы уже строки: нажимается вся строка. */ letters?: number; /** С какого облика начать. */ from?: number }
export const heightOf = (lines: number, h: number) => lines * h + (lines - 1) * 8 + CAPTION;
export function Row({ text, label, note, x, y, w, h, suits, turn, seed, tint, onSuit, onGo, right, wide = w, letters = w, from }: Props) {
  const t = useTheme();
  const go = (e: GestureResponderEvent) => {
    const { locationX, locationY } = e.nativeEvent, line = Math.min(text.length - 1, Math.max(0, Math.floor((locationY || 0) / (h + 8)))), cells = cellsOf(text[line], letters).filter((c) => c.ch !== ' '), at = Number.isFinite(locationX) ? locationX : w / 2;
    const cell = cells.reduce((a, b) => (Math.abs(b.x + b.w / 2 - at) < Math.abs(a.x + a.w / 2 - at) ? b : a)); passThrough(cell.ch, { x: x + cell.x, y: y + line * (h + 8), w: cell.w, h }, tint, onGo);
  };
  return (
    <Press label={`${label}. ${note}`} onPress={go} style={{ width: w }}>
      <View pointerEvents="none" style={{ gap: 8 }}>{text.map((s, i) => <Alive key={s} text={s} w={letters} h={h} from={from} suits={suits} turn={turn} seed={seed} onSuit={i ? undefined : onSuit} />)}</View>
      <View pointerEvents="none" style={{ height: CAPTION, width: wide, marginLeft: right ? w - wide : 0, justifyContent: 'flex-end', alignItems: right ? 'flex-end' : 'flex-start' }}><T numberOfLines={1} color={letters === w ? t.ink : t.soft} style={{ fontSize: letters === w ? 14 : 16, lineHeight: letters === w ? 18 : 21, backgroundColor: t.back, paddingHorizontal: 5, marginHorizontal: -5 }}>{note}</T></View>
    </Press>
  );
}
