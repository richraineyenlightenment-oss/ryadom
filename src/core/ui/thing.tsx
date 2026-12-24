// Вещь: одинаковое изображение в сетке, ленте, на полке и в разговоре.
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useMemo } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { useFile } from '../data/files';
import { useRow, useRows } from '../data/query';
import type { Row } from '../db/types';
import { FONT, SHADOW } from '../design/tokens';
import { toWorld } from '../design/worlds';
import { T } from './text';

export type Thing = Row<'things'>; export type ThingFile = Row<'thing_files'>;
type Look = 'cut' | 'print' | 'leaf' | 'raw';
const lookOf = (f: ThingFile): Look => { const l = (f.meta as { look?: Look } | null)?.look; return l ?? 'print'; };

export const useThingFiles = (id: string | undefined) => useRows('thing_files', { where: { thing_id: id }, order: [['sort', 'asc']] }).data ?? [];
/** Один и тот же объект, пока строка не поменялась: иначе useInfect срабатывал бы на каждой отрисовке. */
export function useWorld(id: string | null | undefined) { const row = useRow('worlds', { id: id ?? undefined }).data; return useMemo(() => toWorld(row), [row]); }

/** width — ширина места. Высоту предмет берёт сам, не больше max. */
export function ThingArt({ thing, files, width, max = width * 1.3 }: { thing: Thing; files?: ThingFile[]; width: number; max?: number }) {
  const own = useThingFiles(files ? undefined : thing.id), list = files ?? own, first = list.find((f) => f.kind === 'image'), src = useFile('things', first?.thumb_path ?? first?.path);
  if (!first) return thing.want === 'give' ? <Bubble text={thing.body} size={Math.min(width, max)} /> : <Pad text={thing.body || thing.title} width={Math.min(width, max * 0.96)} />;
  const look = lookOf(first), alt = `${thing.title}. ${thing.craft}`;
  if (look === 'cut' || look === 'raw') { const ratio = first.width && first.height ? first.width / first.height : 0.675, h = Math.min(max, width / ratio); return <Image source={src} accessibilityLabel={alt} contentFit="contain" transition={150} style={{ width: h * ratio, height: h }} />; }
  if (look === 'leaf') { const w = Math.min(width, max * 0.74); return <View style={{ boxShadow: SHADOW.thing, backgroundColor: '#fff' }}><Image source={src} accessibilityLabel={alt} contentFit="cover" transition={150} style={{ width: w, height: w * 1.34 }} /></View>; }
  const w = Math.min(width, max * 0.86), edge = w * 0.04;
  return (
    <View style={{ width: w, backgroundColor: '#fdfefe', borderRadius: 3, padding: edge, paddingBottom: w * 0.13, boxShadow: SHADOW.thing }}>
      <Image source={src} accessibilityLabel={alt} contentFit="cover" transition={150} style={{ width: '100%', aspectRatio: 1 }} />
      {w > 120 ? <T numberOfLines={1} style={{ position: 'absolute', left: edge, right: edge, bottom: w * 0.03, textAlign: 'center', fontFamily: FONT.hand, fontSize: w * 0.058, lineHeight: w * 0.075, color: '#1d3b57' }}>{thing.title.toLowerCase()}</T> : null}
    </View>
  );
}
function Bubble({ text, size }: { text: string; size: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', padding: size * 0.15, boxShadow: `inset 0 0 ${size * 0.16}px #ffffffcc, inset 0 0 0 1.5px #ffffffb0, 0 24px 44px -20px #04264d80` }}>
      <LinearGradient colors={['#ff9de0cc', '#2b8fe8d9', '#1267c4e0', '#a6ffcfcc']} locations={[0, 0.3, 0.72, 1]} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={{ position: 'absolute', width: size, height: size }} />
      <View style={{ position: 'absolute', left: '15%', top: '9%', width: '32%', height: '15%', borderRadius: size, backgroundColor: '#ffffff8c', transform: [{ rotate: '-34deg' }] }} />
      <T numberOfLines={7} adjustsFontSizeToFit style={{ textAlign: 'center', color: '#fff', fontFamily: FONT.handBold, fontSize: size * 0.082, lineHeight: size * 0.1, textShadowColor: '#02234a', textShadowRadius: 8, textShadowOffset: { width: 0, height: 2 } }}>{text}</T>
    </View>
  );
}
function Pad({ text, width }: { text: string; width: number }) {
  const line = width * 0.1;
  return (
    <View style={{ width, height: width * 1.04, backgroundColor: '#fff48f', borderRadius: 6, overflow: 'hidden', boxShadow: SHADOW.thing }}>
      <LinearGradient colors={['#8c4a22', '#5f2d10']} style={{ height: width * 0.12 }} />
      {Array.from({ length: 8 }, (_, i) => <View key={i} style={{ position: 'absolute', left: 0, right: 0, top: width * 0.2 + line * (i + 1) - 1, height: 1, backgroundColor: '#7aa7d6a6' }} />)}
      <View style={{ position: 'absolute', left: width * 0.12, top: 0, bottom: 0, width: 1.5, backgroundColor: '#e8557a99' }} />
      <T numberOfLines={8} style={{ position: 'absolute', left: width * 0.16, right: width * 0.05, top: width * 0.2, color: '#1b3d8f', fontFamily: FONT.hand, fontSize: width * 0.07, lineHeight: line }}>{text}</T>
    </View>
  );
}
/** Ширина колонки приложения: в браузере оно не шире телефона. */
export const useWidth = () => Math.min(500, useWindowDimensions().width);
