import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useId } from 'react';
import { useTheme } from '../design/theme';
import { MOTIFS, type World } from '../design/worlds';

const ICONS = {
  turn: 'M4 12a8 8 0 0 1 13.700-5.700L20 8.500M20 4v4.500h-4.500M20 12a8 8 0 0 1-13.700 5.700L4 15.500M4 20v-4.500h4.500', map: 'M12 12m-2.500 0a2.500 2.500 0 1 0 5 0a2.500 2.500 0 1 0-5 0M10 10L6 6M14 10l4-4M10 14l-4 4M14 14l4 4M3 5h3V2M21 5h-3V2M3 19h3v3M21 19h-3v3', me: 'M12 3a4.500 4.500 0 1 0 .01 0zM4 21c0-5 3-8 8-8s8 3 8 8', up: 'M5 12l7-7 7 7M12 5v15',
  back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', close: 'M6 6l12 12M18 6L6 18', undo: 'M9 5 4 10l5 5M4.5 10H14a5.5 5.5 0 0 1 0 11h-3', send: 'M12 19V5M6 11l6-6 6 6', play: 'M8 5l11 7-11 7z', stop: 'M7 7h10v10H7z', pause: 'M8 5v14M16 5v14', plus: 'M12 5v14M5 12h14', save: 'M6 4h12v16l-6-4-6 4z',
  grid: 'M4 4h7v9H4zM13 4h7v6h-7zM4 15h7v5H4zM13 12h7v8h-7z', call: 'M6 3l4 1 1 5-3 2c1 3 3 5 5 6l2-3 5 1 1 4c-8 6-21-7-15-16z', voice: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11c0 9 14 9 14 0M12 18v3', file: 'M19 11l-7 7c-4 4-10-2-6-6l8-8c3-3 7 1 4 4l-8 8c-1 1-3-1-2-2l6-6',
  skip: 'M5 5l10 7-10 7zM18 5v14', prior: 'M19 5L9 12l10 7zM6 5v14', repeat: 'M4 11V9a3 3 0 0 1 3-3h12M16 3l3 3-3 3M20 13v2a3 3 0 0 1-3 3H5M8 21l-3-3 3-3', note: 'M9 18V5l10-2v12M9 18a3 3 0 1 1-3-3 3 3 0 0 1 3 3zM19 15a3 3 0 1 1-3-3 3 3 0 0 1 3 3z',
  more: 'M5 12h.01M12 12h.01M19 12h.01', check: 'M5 12l5 5 9-10', flag: 'M6 21V4h12l-3 4 3 4H6', lock: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3', gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1', bell: 'M6 17V11a6 6 0 0 1 12 0v6l2 1H4zM10 21h4', share: 'M12 15V3M7 8l5-5 5 5M5 13v7h14v-7', edit: 'M4 20l1-5L16 4l4 4L9 19z', trash: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13', image: 'M4 4h16v16H4zM4 16l5-5 4 4 2-2 5 4', text: 'M4 6h16M4 12h16M4 18h9', people: 'M8 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 20c0-7 12-7 12 0M14 15c4-1 8 1 8 5',
} as const;
export type IconName = keyof typeof ICONS;
export function Icon({ name, size = 24, color, fill }: { name: IconName; size?: number; color?: string; fill?: boolean }) {
  const t = useTheme(), c = color ?? t.ink, solid = fill || name === 'play' || name === 'stop' || name === 'skip' || name === 'prior';
  // relative: в браузере подложка кнопки иначе ложится поверх значка.
  return <Svg width={size} height={size} viewBox="0 0 24 24" style={{ position: 'relative' }}><Path d={ICONS[name]} fill={solid ? c : 'none'} stroke={c} strokeWidth={name === 'more' ? 4 : 2.3} strokeLinecap="round" strokeLinejoin="round" /></Svg>;
}

/** Глянцевый человечек. Лица нет специально: узнают по цвету и по работам. */
export function Buddy({ color, size = 44 }: { color: string; size?: number }) {
  const g = useId().replace(/\W/g, '');
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Defs>
        <RadialGradient id={g} cx="50%" cy="95%" r="95%"><Stop offset="0" stopColor="#fff" stopOpacity={0.95} /><Stop offset=".42" stopColor={color} /><Stop offset="1" stopColor={color} /></RadialGradient>
        <LinearGradient id={`${g}h`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#fff" stopOpacity={0.95} /><Stop offset="1" stopColor="#fff" stopOpacity={0.08} /></LinearGradient>
      </Defs>
      <Path d="M6 61c0-17 10-25 26-25s26 8 26 25c0 2-52 2-52 0z" fill={`url(#${g})`} stroke="#00000033" />
      <Path d="M12 50c3-8 10-11 20-11s17 3 20 11c-10-5-30-5-40 0z" fill={`url(#${g}h)`} />
      <Circle cx="32" cy="19" r="16" fill={`url(#${g})`} stroke="#00000033" />
      <Ellipse cx="32" cy="12" rx="11" ry="7.5" fill={`url(#${g}h)`} />
    </Svg>
  );
}
/** Плоский знак автора. */
export function Motif({ world, size = 20, color }: { world: World; size?: number; color?: string }) {
  return <Svg width={size} height={size} viewBox="0 0 40 40"><Path d={MOTIFS[world.motif]} fill={color ?? world.edge} fillRule="evenodd" /></Svg>;
}

/** Иконки разделов: маленькие настоящие предметы, а не линии. */
export function FeedThing({ size = 38 }) {
  const g = useId().replace(/\W/g, '');
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Defs><LinearGradient id={g} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#2a8dff" /><Stop offset=".55" stopColor="#bfe8ff" /><Stop offset=".56" stopColor="#58b822" /><Stop offset="1" stopColor="#236b05" /></LinearGradient></Defs>
      <Rect x="9" y="4" width="26" height="30" rx="2" fill="#cfcac0" transform="rotate(9 22 19)" />
      <G transform="rotate(-5 20 20)"><Rect x="5" y="5" width="28" height="32" rx="2" fill="#fffef9" /><Rect x="8" y="8" width="22" height="21" fill={`url(#${g})`} /><Circle cx="24" cy="13" r="3" fill="#fff6a8" /><Path d="M8 8h17L8 27z" fill="#ffffff55" /><Path d="M11 33c3-2 5 1 8-.5s5 0 7-1" stroke="#ff2b9d" strokeWidth={1.8} fill="none" strokeLinecap="round" /></G>
    </Svg>
  );
}
export function TalkThing({ size = 38 }) {
  const g = useId().replace(/\W/g, '');
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Defs><RadialGradient id={g} cx="50%" cy="100%" r="100%"><Stop offset="0" stopColor="#eaffd0" /><Stop offset=".5" stopColor="#5fd62a" /><Stop offset="1" stopColor="#1f8f0c" /></RadialGradient><LinearGradient id={`${g}h`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#fff" stopOpacity={0.95} /><Stop offset="1" stopColor="#fff" stopOpacity={0.1} /></LinearGradient></Defs>
      <Path d="M20 4c10 0 17 6 17 13.5S30 31 20 31c-1.500 0-3-.1-4.400-.4C13 33.500 9 36 5.500 36c2-2.200 3-5 3-7.600C5 26 3 22 3 17.500 3 10 10 4 20 4z" fill={`url(#${g})`} stroke="#126604" />
      <Path d="M20 6c8 0 13.500 4 14 9-4 3-24 3-28 0 .5-5 6-9 14-9z" fill={`url(#${g}h)`} />
      <Path d="M11 21c3-3 4 3 7 0s4 3 7 0 3 1 4 0" stroke="#fff" strokeWidth={2.6} fill="none" strokeLinecap="round" />
    </Svg>
  );
}
/** Кассета: вкладка «Музыка». */
export function TapeThing({ size = 38 }) {
  const g = useId().replace(/\W/g, '');
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Defs><LinearGradient id={g} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#4a5568" /><Stop offset=".5" stopColor="#232a36" /><Stop offset="1" stopColor="#11151c" /></LinearGradient><LinearGradient id={`${g}l`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#ff5aa8" /><Stop offset="1" stopColor="#ff9a2b" /></LinearGradient></Defs>
      <G transform="rotate(-5 20 20)"><Rect x="2" y="8" width="36" height="25" rx="3.500" fill={`url(#${g})`} stroke="#00000055" /><Rect x="5.500" y="11" width="29" height="14" rx="1.500" fill="#fffef9" /><Rect x="5.500" y="17" width="29" height="8" fill={`url(#${g}l)`} /><Rect x="11" y="15" width="18" height="8" rx="4" fill="#1a202b" /><Circle cx="15.500" cy="19" r="2.700" fill="#fffef9" /><Circle cx="24.500" cy="19" r="2.700" fill="#fffef9" /><Path d="M11 33l2-5h14l2 5z" fill="#0b0e14" /><Path d="M4 9h32v5L4 24z" fill="#ffffff2e" /></G>
    </Svg>
  );
}
/** Мыльный пузырь: идея. */
export function BubbleThing({ size = 38 }) {
  const g = useId().replace(/\W/g, '');
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Defs><LinearGradient id={g} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#ff9de0" /><Stop offset=".35" stopColor="#4aa8ff" /><Stop offset=".75" stopColor="#2b7fe0" /><Stop offset="1" stopColor="#a6ffcf" /></LinearGradient><RadialGradient id={`${g}r`} cx="50%" cy="50%" r="50%"><Stop offset=".7" stopColor="#fff" stopOpacity={0} /><Stop offset="1" stopColor="#fff" stopOpacity={0.75} /></RadialGradient></Defs>
      <Circle cx="20" cy="20" r="17" fill={`url(#${g})`} fillOpacity={0.85} /><Circle cx="20" cy="20" r="17" fill={`url(#${g}r)`} stroke="#ffffffb0" /><Ellipse cx="14" cy="11" rx="6" ry="3" fill="#ffffffc0" transform="rotate(-34 14 11)" />
      <Path d="M20 12.500c-4 0-6.500 2.800-6.500 6.200 0 3.600 3.300 4.300 3.300 7h6.400c0-2.700 3.300-3.400 3.300-7 0-3.400-2.500-6.200-6.500-6.200zM17.300 28.500h5.400" stroke="#fff" strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
