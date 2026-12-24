// Название раздела, набранное вырезанными буквами: у каждой своя гарнитура, как у слова project на входе.
import { useMemo } from 'react';
import { Text, View } from 'react-native';
import { useTheme } from '../design/theme';
import { useWidth } from './thing';

/** Гарнитура, поправка кегля, сдвиг вниз. Все эти шрифты знают украинские буквы. */
const CUTS = [['big', 1.22, 0.02], ['yeseva', 0.98, 0], ['dela', 0.74, -0.02], ['pangolin', 1, 0], ['unbounded', 0.76, 0], ['handjet', 1.24, 0.02], ['hand_bold', 1, 0], ['ui_bold', 0.98, 0]] as const;
/** Одно и то же слово всегда выглядит одинаково: раздел узнают по рисунку. */
export function cut(text: string) { let q = [...text].reduce((n, c) => (n * 31 + c.codePointAt(0)!) % 9973, 7), was = -1; return [...text].map((char) => { q = (q * 137 + 53) % 9973; let i = q % CUTS.length; if (i === was) i = (i + 3) % CUTS.length; was = i; return { char, i, turn: ((q >> 3) % 9) - 4 }; }); }

export function Cut({ children, big }: { children: string; big?: boolean }) {
  const t = useTheme(), room = useWidth() - (big ? 90 : 150), letters = useMemo(() => cut(children), [children]), mine = t.parts.has('title'), long = children.length > (big ? 12 : 16), size = Math.min(big ? 44 : 27, (room / children.length) * 1.55);
  // Длинное название и чужие буквы идут целой строкой: рассыпанную фразу тяжело читать.
  if (long || mine) return <Text accessibilityRole="header" numberOfLines={2} style={{ color: t.ink, fontFamily: t.face.family, fontSize: (big ? 42 : 25) * t.face.size, lineHeight: (big ? 46 : 28) * t.face.size + 4 }}>{children}</Text>;
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={children} style={{ flexDirection: 'row', alignItems: 'center', height: size * 1.36 }}>
      {letters.map(({ char, i, turn }, n) => { const [family, k, down] = CUTS[i]; return <Text key={n} style={{ color: t.ink, fontFamily: family, fontSize: size * k, lineHeight: size * 1.36, marginRight: size * 0.03, transform: [{ translateY: size * down }, { rotate: `${turn * 0.6}deg` }] }}>{char === ' ' ? ' ' : char}</Text>; })}
    </View>
  );
}
