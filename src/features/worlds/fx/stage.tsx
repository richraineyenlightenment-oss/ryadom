// Общее для всех способов заразить ленту: где стоят вещи автора, как они показаны и как отвечают на касание.
import { type ReactNode } from 'react';
import { type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { body } from '@/core/design/body';
import type { World } from '@/core/design/worlds';
import { ThingArt } from '@/core/ui';
import { Piece } from './Piece';
import type { Cut, Scene } from './scenes';

export interface Stage { W: number; H: number; /** Верх нижней панели. */ low: number; top: number; /** Где начинается текст. */ text: number; card: { top: number; bottom: number } | null; k: number; calm: boolean; seed: string; w: World; scenes: Scene[] }
export type Rear = Omit<Stage, 'H' | 'low' | 'scenes'>;
export interface Seat { x: number; y: number; s: number; left: boolean }
/** Места для вещей автора: у боков, целиком на экране. Число мест зависит от высоты, а не от автора. tall: во сколько раз место выше своей ширины. */
export function seatsOf({ W, top, text, k }: Pick<Stage, 'W' | 'top' | 'text' | 'k'>, tall = 1): Seat[] {
  const up = top + 70, room = text - 8 - up, s = Math.round(Math.max(52, Math.min(100, W * 0.25, (room * 0.54) / tall)) * (k > 0.5 ? 1 : 0.8)), t = Math.round(s * 0.8);
  if (room < 60) return []; const list: Seat[] = [{ x: W - s - 9, y: up, s, left: false }, { x: 9, y: up + room - s * tall, s, left: true }];
  if (room > (s + t) * tall + 18) list.push({ x: 10, y: up + 4, s: t, left: true }, { x: W - t - 10, y: up + room - t * tall - 2, s: t, left: false });
  return k > 0.5 ? list : list.slice(0, 1);
}
/** Порыв после касания. by: на сколько градусов кусок отклоняется. */
export function Gust({ by, origin = 'center', children, style }: { by: number; origin?: string; children: ReactNode; style?: ViewStyle }) { const { wind } = body, move = useAnimatedStyle(() => ({ transform: [{ rotate: `${wind.value * by}deg` }] }), [by]); return <Animated.View style={[style, { transformOrigin: origin }, move]}>{children}</Animated.View>; }
/** Вещь целиком, как в ленте. Если просят кусок или вещи ещё нет, вырезаем по контуру. */
export function Thumb({ cut, size, path, world, whole = cut.zoom < 1.2 }: { cut: Cut; size: number; path: string; world: World; whole?: boolean }) { return whole && cut.scene.thing ? <ThingArt thing={cut.scene.thing} width={size} max={size} /> : <Piece cut={cut} w={size} path={path} world={world} />; }
