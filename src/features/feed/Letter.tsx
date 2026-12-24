// Лента буквами: слово связи крупно на экране, и каждая его буква это окно в чью-то работу.
import { useId, type Ref } from 'react';
import { View, type HostInstance } from 'react-native';
import Svg, { ClipPath, Defs, G, Image, Path, Rect, Text } from 'react-native-svg';
import { useFile } from '@/core/data/files';
import { useRow } from '@/core/data/query';
import { useTheme } from '@/core/design/theme';
import { GLYPHS, type FaceId } from '@/core/design/glyphs.gen';
import { inkOn } from '@/core/design/worlds';
import { Press, T, place, useThingFiles, useWorld, type Thing } from '@/core/ui';
import { Veil } from '@/features/safety';

/** Плотные шрифты: в тонкой букве работу не разглядеть. */
const FACES: FaceId[] = ['dela', 'mono', 'stalin', 'russo', 'iso', 'unbounded', 'tektur'];
export const LABEL = 42;
export function Letter({ thing, char, n, w, h, onPress, at }: { thing: Thing; char: string; /** Который раз подряд: от него шрифт и кадр. */ n: number; w: number; h: number; onPress: () => void; at?: Ref<HostInstance> }) {
  const t = useTheme(), id = useId().replace(/\W/g, ''), world = useWorld(thing.author_id), author = useRow('profiles', { id: thing.author_id }).data, first = useThingFiles(thing.id).find((f) => f.kind === 'image'), src = useFile('things', first?.thumb_path ?? first?.path), face = GLYPHS[FACES[n % FACES.length]][char] ? FACES[n % FACES.length] : 'dela', d = place(GLYPHS[face][char][1], 0, 0, w, h);
  const look = (first?.meta as { look?: string } | null)?.look, whole = look === 'cut' || look === 'raw', ink = inkOn(world.a), words = `${thing.title}. ${thing.body} `, line = 15, zoom = 1.12 + (n % 3) * 0.12;
  return (
    <Press label={`${thing.title}. ${author?.name ?? ''}, ${thing.craft}`} onPress={onPress} style={{ width: w }}>
      <View ref={at} collapsable={false} style={{ width: w, height: h }}><Veil thing={thing} small>
        <Svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
          <Defs><ClipPath id={id}><Path d={d} /></ClipPath></Defs>
          <G clipPath={`url(#${id})`}>
            <Rect width={w} height={h} fill={world.a} />
            {src ? <Image href={src as number} x={whole ? w * 0.02 : (w - w * zoom) / 2} y={whole ? h * 0.02 : (h - h * zoom) / 2} width={whole ? w * 0.96 : w * zoom} height={whole ? h * 0.96 : h * zoom} preserveAspectRatio={whole ? 'xMidYMid meet' : 'xMidYMid slice'} />
              : Array.from({ length: Math.ceil(h / line) + 1 }, (_, i) => <Text key={i} x={-((i * 37) % 60)} y={(i + 0.8) * line} fontFamily="ui_bold" fontSize={12.5} fill={ink}>{words.repeat(Math.ceil((w + 80) / (words.length * 5)))}</Text>)}
          </G>
          <Path d={d} fill="none" stroke={world.edge} strokeWidth={1.5} />
        </Svg>
      </Veil></View>
      <View style={{ height: LABEL, paddingTop: 5 }}><T look="bold" size={14} numberOfLines={1}>{thing.title}</T><T look="small" numberOfLines={1} style={{ fontSize: 13, lineHeight: 16 }} color={t.soft}>{author?.name ?? ''}</T></View>
    </Press>
  );
}
