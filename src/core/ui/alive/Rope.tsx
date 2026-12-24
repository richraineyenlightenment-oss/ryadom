// Объёмная глина: жёсткий свет сверху слева, тень снизу справа и точечное зерно. Живёт только пока вещь движется, в покое всё снова ровное.
import { useId } from 'react';
import Animated, { useAnimatedProps, type SharedValue } from 'react-native-reanimated';
import { Defs, G, Path, Pattern, Rect } from 'react-native-svg';
import { mix } from '../../design/worlds';

const Line = Animated.createAnimatedComponent(Path);
/** Зерно: точки вразбежку, как в старой печати. */
export function Grain({ id, color = '#000000', size = 5 }: { id: string; color?: string; size?: number }) { return <Defs><Pattern id={id} width={size} height={size} patternUnits="userSpaceOnUse"><Rect width={size * 0.3} height={size * 0.3} fill={color} /><Rect x={size / 2} y={size / 2} width={size * 0.3} height={size * 0.3} fill={color} /></Pattern></Defs>; }
export const useGrain = () => `grain-${useId().replace(/\W/g, '')}`;

/** Валик вдоль линии d. w: толщина. */
export function Strand({ d, w, color, grain }: { d: SharedValue<string>; w: number; color: string; /** Имя зерна из Grain, оно лежит в том же Svg. */ grain: string }) {
  const at = useAnimatedProps(() => ({ d: d.value })), up = -w * 0.13, all = { animatedProps: at, fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return (
    <G>
      <Line {...all} stroke="#000000" strokeWidth={w + 3} /><Line {...all} stroke={mix(color, '#140a3c', 0.58)} strokeWidth={w} /><Line {...all} stroke={`url(#${grain})`} strokeWidth={w} />
      <G transform={`translate(${up} ${up * 1.3})`}><Line {...all} stroke={color} strokeWidth={w * 0.6} /></G>
      <G transform={`translate(${up * 1.7} ${up * 2.1})`}><Line {...all} stroke={mix(color, '#ffffff', 0.72)} strokeWidth={w * 0.15} strokeDasharray={[w * 1.5, w * 0.8]} /></G>
    </G>
  );
}
