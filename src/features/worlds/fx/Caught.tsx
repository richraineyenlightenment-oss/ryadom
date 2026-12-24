// Название, которое заражается по буквам: каждая на миг примеряет чужую гарнитуру и остаётся в буквах автора. Тот же приём, что у лого на входе.
import { createContext, useContext, useEffect, useState } from 'react';
import { Text } from 'react-native';
import { useMood, useTheme } from '@/core/design/theme';
import { FACES, PLAIN } from '@/core/design/worlds';
import { T } from '@/core/ui';
import { rand } from './shapes';

/** Внутри копий, которые рисует сбой, буквы уже переодеты. */
export const Copy = createContext(false);
const ALL = Object.values(FACES), BIG = 31, TRY = 3;
export function Caught({ text, on, lines }: { text: string; /** Мир уже на экране. */ on: boolean; lines: number }) {
  const { face, calm } = useTheme(), mine = useMood((s) => s.marks.font), copy = useContext(Copy), base = FACES[(mine ?? PLAIN).font], letters = [...text], still = calm || copy || face.family === base.family, [n, setN] = useState(0), end = letters.length + TRY, step = Math.max(1, Math.ceil(letters.length / 26));
  useEffect(() => { if (still) return; if (!on) { setN(0); return; } const id = setInterval(() => setN((v) => { if (v >= end) clearInterval(id); return Math.min(end, v + step); }), 46); return () => clearInterval(id); }, [on, still, end, step]);
  const look = (f: { family: string; size: number }) => ({ fontFamily: f.family, fontSize: BIG * f.size });
  if (still || n >= end || !n) return <T look="face" numberOfLines={lines} accessibilityRole="header" style={still || n ? undefined : { ...look(base), lineHeight: 34 * base.size + 2 }}>{text}</T>;
  const r = rand(text), tries = letters.map(() => ALL[Math.floor(r() * ALL.length)]);
  return <T look="face" numberOfLines={lines} accessibilityRole="header" accessibilityLabel={text} style={{ lineHeight: 34 * Math.max(base.size, face.size) + 2 }}>{letters.map((c, i) => <Text key={i} style={look(i < n - TRY ? face : i < n ? tries[(i + n) % tries.length] : base)}>{c}</Text>)}</T>;
}
