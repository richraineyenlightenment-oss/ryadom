// Буква шрифта в своей краске. Краска отдельно, чтобы ею же красить букву, пока та перетекает (Living.tsx).
import { useId } from 'react';
import Svg, { Defs, Image, LinearGradient, Path, Pattern, Rect, Stop, Text as Letter } from 'react-native-svg';
import { ASSETS } from '@/core/data/assets.gen';
import { useTheme } from '@/core/design/theme';
import { FACES, type Fill, type Look } from './letters';

export const BOX = 176;
/** Узор краски. Ровным краскам он не нужен. */
export function Dye({ fill: f, id, box, dark, ink }: { fill: Fill; id: string; box: number; dark: boolean; ink: string }) {
  if (FLAT.has(f)) return null;
  return f === 'dots' ? <Pattern id={id} width={7} height={7} patternUnits="userSpaceOnUse"><Rect width={7} height={7} fill="#ffd400" /><Path d="M3.5 .6a2.9 2.9 0 1 0 .01 0z" fill="#e0004f" /></Pattern>
          : f === 'stitch' ? <Pattern id={id} width={8} height={8} patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><Rect width={8} height={8} fill="#5b2bd0" /><Rect width={3} height={8} fill="#ff2b7d" /></Pattern>
          : f === 'hatch' ? <Pattern id={id} width={4} height={4} patternUnits="userSpaceOnUse" patternTransform="rotate(-30)"><Rect width={4} height={4} fill={dark ? '#4a4d52' : '#9aa3a6'} /><Rect width={4} height={2.4} fill={ink} /></Pattern>
          : f === 'moss' ? <Pattern id={id} width={9} height={8} patternUnits="userSpaceOnUse"><Rect width={9} height={8} fill={dark ? '#3f8f2a' : '#2f6b1f'} /><Path d="M3 1.200a1.800 1.800 0 1 0 .01 0z" fill="#a9c94a" /></Pattern>
          : f === 'paint' ? <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset=".48" stopColor={dark ? '#e6cf8e' : '#a8925a'} /><Stop offset=".48" stopColor={dark ? '#0b0b0c' : '#17302f'} /><Stop offset=".54" stopColor={dark ? '#0b0b0c' : '#17302f'} /><Stop offset=".54" stopColor={dark ? '#4fb8b0' : '#235f5e'} /></LinearGradient>
          : f === 'holo' ? <LinearGradient id={id} x1="0" y1="0" x2="1" y2=".6"><Stop offset="0" stopColor="#0a7cff" /><Stop offset=".5" stopColor="#ff2b9d" /><Stop offset="1" stopColor="#ff8a1c" /></LinearGradient>
          : <Pattern id={id} width={box} height={box} patternUnits="userSpaceOnUse"><Image href={ASSETS[`photos/${f}` as 'photos/moth']} width={box} height={box} preserveAspectRatio="xMidYMid slice" />{dark ? <Rect width={box} height={box} fill="#ffffff" fillOpacity={0.22} /> : null}</Pattern>;
}
const FLAT = new Set<Fill>(['ink', 'line', 'raw', 'acid']);
/** Чем красить: ссылка на узор, контур и его толщина. */
export function useDye(f: Fill) {
  const { ink, back, dark } = useTheme(), /** Свой у каждой буквы: иначе браузер берёт узор со спрятанного экрана, и буква пропадает. */ id = `sign-${useId().replace(/\W/g, '')}`, flat: Partial<Record<Fill, string>> = { ink, line: back, raw: dark ? '#8f9dff' : '#0000ee', acid: '#ff2b9d' }, /** На чёрном тёмный снимок без контура пропадает. */ photo = f === 'fungi' || f === 'moth' || f === 'jacket2' || f === 'dusk';
  return { id, paint: flat[f] ?? `url(#${id})`, stroke: f === 'line' ? ink : photo && dark ? '#ffffffcc' : 'none', width: f === 'line' ? 1.6 : photo && dark ? 1.2 : 0 };
}
export function Sign({ char, look, size, box = BOX }: { char: string; look: Look; size: number; /** Клетка буквы. Мелким буквам большая не нужна. */ box?: number }) {
  const { ink, dark } = useTheme(), [family, k] = FACES[look.face], d = useDye(look.fill), mid = box / 2, base = mid + size * 0.34;
  return (
    <Svg width={box} height={box}>
      {FLAT.has(look.fill) ? null : <Defs><Dye fill={look.fill} id={d.id} box={box} dark={dark} ink={ink} /></Defs>}
      <Letter x={mid} y={base} textAnchor="middle" fontFamily={family} fontSize={size * k} fill={d.paint} stroke={d.stroke} strokeWidth={d.width}>{char}</Letter>
      {look.fill === 'raw' ? <Rect x={mid - size * 0.24} y={base + size * 0.1} width={size * 0.48} height={2.5} fill={d.paint} /> : null}
    </Svg>
  );
}
