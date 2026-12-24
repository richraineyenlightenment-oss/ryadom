// Кусок вещи, вырезанный ножницами мира.
import { useId } from 'react';
import Svg, { ClipPath, Defs, G, Image, Path, Rect, Text } from 'react-native-svg';
import { inkOn, type World } from '@/core/design/worlds';
import { FACES } from '@/core/design/worlds';
import type { Cut } from './scenes';

/** Картинка или слово внутри прямоугольника, с приближением. */
export function Fill({ cut, w, h, world }: { cut: Cut; w: number; h: number; world: World }) {
  const { scene, x, y } = cut, /** Слово из середины буквы не прочесть, поэтому слова почти не приближаем. */ zoom = scene.uri ? cut.zoom : Math.min(cut.zoom, 1.08), W = w * zoom, H = h * zoom, left = -(W - w) * x, top = -(H - h) * y;
  if (scene.uri) return <Image href={{ uri: scene.uri }} x={left} y={top} width={W} height={H} preserveAspectRatio="xMidYMid slice" />;
  const list = (scene.word ?? '').split(' '), size = Math.min(H / (list.length * 1.05), (W * 1.4) / Math.max(3, ...list.map((s) => s.length)));
  return <G><Rect width={w} height={h} fill={world.a} />{list.map((s, i) => <Text key={i} x={left + W / 2} y={top + H / 2 + (i - (list.length - 1) / 2) * size * 1.02 + size * 0.34} textAnchor="middle" fontFamily={FACES[world.font].family} fontSize={size} fill={i % 2 ? world.b : inkOn(world.a)}>{s}</Text>)}</G>;
}
export function Piece({ cut, w, h = w, path, edge, world }: { cut: Cut; w: number; h?: number; path: string; /** Белая бумага вокруг. */ edge?: string; world: World }) {
  const id = useId().replace(/\W/g, '');
  return (
    <Svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
      <Defs><ClipPath id={id}><Path d={path} /></ClipPath></Defs>
      {edge ? <Path d={edge} fill="#fffdf6" /> : null}<G clipPath={`url(#${id})`}><Rect width={w} height={h} fill={world.b} /><Fill cut={cut} w={w} h={h} world={world} /></G>
    </Svg>
  );
}
