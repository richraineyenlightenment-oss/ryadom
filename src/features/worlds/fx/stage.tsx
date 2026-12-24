// Общее для всех способов заразить ленту: где стоят вещи автора, как они показаны и как отвечают на касание.
import { type ReactNode } from 'react';
import { type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { body } from '@/core/design/body';
import type { World } from '@/core/design/worlds';
import { ThingArt } from '@/core/ui';
import { Piece } from './Piece';
import type { Cut, Scene } from './scenes';

export { seatsOf, type Seat } from './seats';

export interface Stage { W: number; H: number; /** Верх нижней панели. */ low: number; top: number; /** Где начинается текст. */ text: number; card: { top: number; bottom: number } | null; k: number; calm: boolean; seed: string; w: World; scenes: Scene[] }
export type Rear = Omit<Stage, 'H' | 'low' | 'scenes'>;
/** Порыв после касания. by: на сколько градусов кусок отклоняется. */
export function Gust({ by, origin = 'center', children, style }: { by: number; origin?: string; children: ReactNode; style?: ViewStyle }) { const { wind } = body, move = useAnimatedStyle(() => ({ transform: [{ rotate: `${wind.value * by}deg` }] }), [by]); return <Animated.View style={[style, { transformOrigin: origin }, move]}>{children}</Animated.View>; }
/** Вещь целиком, как в ленте. Если просят кусок или вещи ещё нет, вырезаем по контуру. */
export function Thumb({ cut, size, path, world, whole = cut.zoom < 1.2 }: { cut: Cut; size: number; path: string; world: World; whole?: boolean }) { return whole && cut.scene.thing ? <ThingArt thing={cut.scene.thing} width={size} max={size} /> : <Piece cut={cut} w={size} path={path} world={world} />; }
