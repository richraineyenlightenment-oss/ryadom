// Слово из разных букв, как на входе, только небольшое: названия экранов, слова на карте. Меняется по одной букве.
import { useIsFocused } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useTheme } from '@/core/design/theme';
import { Living } from './Living';
import { useGlide, useSignFonts } from './Mark';
import { lay, wearAny, type Fill, type Look } from './letters';

export function Word({ text, w, h, right, still, fills }: { text: string; /** Сколько места по ширине и кегль, крупнее которого не делать. */ w: number; h: number; right?: boolean; still?: boolean; /** Во что можно одевать буквы. По умолчанию во всё. */ fills?: readonly Fill[] }) {
  useSignFonts();
  const calm = useTheme().calm || !!still, here = useIsFocused(), chars = useMemo(() => [...text], [text]), [looks, setLooks] = useState<Look[]>(() => chars.map((ch) => wearAny(ch, fills))), worn = looks.length === chars.length ? looks : chars.map((ch) => wearAny(ch, fills));
  const was = useRef(chars); useEffect(() => { if (was.current === chars) return; was.current = chars; setLooks(chars.map((ch) => wearAny(ch, fills))); }, [chars, fills]);
  useEffect(() => { if (calm || !here) return; const id = setInterval(() => setLooks((a) => { const k = (Math.random() * a.length) | 0; return a.map((l, i) => (i === k && chars[i] ? wearAny(chars[i], fills) : l)); }), 1500); return () => clearInterval(id); }, [calm, here, chars, fills]);
  const { at, size } = lay(chars, worn, w, h), all = chars.map((ch, i) => i ? at[i] - at[i - 1] : 0), box = Math.ceil(size * 1.7), first = at[0], edge = right ? w - at.at(-1)! - size * 0.36 : size * 0.36 - first;
  return (
    <View pointerEvents="none" style={{ width: w, height: h * 1.3 }} aria-hidden>
      {all.map((_, i) => <Place key={i} x={at[i] + edge - box / 2} y={(h * 1.3 - box) / 2} box={box}><Living char={chars[i]} look={worn[i]} size={size} box={box} calm={calm} /></Place>)}
    </View>
  );
}
function Place({ x, y, box, children }: { x: number; y: number; box: number; children: ReactNode }) { const go = useGlide(x), style = useAnimatedStyle(() => ({ transform: [{ translateX: go.value }] })); return <Animated.View style={[{ position: 'absolute', left: 0, top: y, width: box, height: box }, style]}>{children}</Animated.View>; }
