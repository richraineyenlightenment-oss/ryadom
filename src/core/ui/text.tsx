import { Text, type TextProps, type TextStyle } from 'react-native';
import { useTheme } from '../design/theme';
import { FONT, TEXT } from '../design/tokens';

type Look = 'body' | 'soft' | 'bold' | 'lead' | 'small' | 'hand' | 'title' | 'face';
/** face: крупный заголовок буквами текущего мира. Остальное всегда обычными, чтобы читалось. */
export function T({ look = 'body', color, size, style, ...p }: TextProps & { look?: Look; color?: string; size?: number }) {
  const t = useTheme();
  const base: TextStyle = {
    body: { fontFamily: FONT.ui, fontSize: TEXT.body, lineHeight: 22 }, soft: { fontFamily: FONT.ui, fontSize: 15, lineHeight: 20, color: t.soft }, small: { fontFamily: FONT.ui, fontSize: TEXT.small, lineHeight: 18, color: t.soft },
    bold: { fontFamily: FONT.bold, fontSize: TEXT.body, lineHeight: 21 }, lead: { fontFamily: FONT.bold, fontSize: TEXT.lead, lineHeight: 22 }, hand: { fontFamily: FONT.handBold, fontSize: 15, lineHeight: 20 },
    title: { fontFamily: FONT.big, fontSize: 26, lineHeight: 28 }, face: { fontFamily: t.face.family, fontSize: 31 * t.face.size, lineHeight: 34 * t.face.size + 2 },
  }[look] as TextStyle;
  return <Text {...p} accessibilityRole={p.accessibilityRole ?? (look === 'face' || look === 'title' ? 'header' : undefined)} style={[{ color: t.ink }, base, size ? { fontSize: size, lineHeight: size * 1.15 } : null, color ? { color } : null, style]} />;
}
