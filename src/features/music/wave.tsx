import { memo, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, View, type GestureResponderEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '@/core/design/theme';
import { contrast, mix } from '@/core/design/worlds';
import { clock } from './player';

const FLAT = Array.from({ length: 44 }, () => 34);
const Bars = memo(function Bars({ wave, width, height, color }: { wave: number[]; width: number; height: number; color: string }) {
  const step = width / wave.length, thick = Math.max(2, step * 0.62);
  const d = wave.map((v, i) => { const h = Math.max(1, (v / 100) * (height - thick)), x = (step * (i + 0.5)).toFixed(1); return `M${x} ${((height - h) / 2).toFixed(1)}V${((height + h) / 2).toFixed(1)}`; }).join('');
  return <Svg width={width} height={height}><Path d={d} stroke={color} strokeWidth={thick} strokeLinecap="round" /></Svg>;
});

/** Дорожка: видно громкость, можно вести пальцем. onSeek нет: просто картинка. Метки кладут детьми, им известна ширина. */
export function Wave({ wave, time, duration, height = 64, label, onSeek, children }: { wave?: number[] | null; time: number; duration: number; height?: number; label: string; onSeek?: (t: number) => void; children?: (width: number) => ReactNode }) {
  const t = useTheme(), [width, setWidth] = useState(0), [drag, setDrag] = useState<number | null>(null), list = wave ?? FLAT;
  // Краска мира может слиться со стеклом: тогда пройденное рисуем чернилами.
  const base = t.dark ? '#0b0e14' : '#ffffff', done = useMemo(() => { let c = t.wa; for (let i = 0; i < 6 && contrast(c, base) < 3; i++) c = mix(c, t.ink, 0.25); return c; }, [t.wa, t.ink, base]);
  const shown = drag ?? time, part = duration > 0 ? Math.min(1, shown / duration) : 0;
  const at = (e: GestureResponderEvent) => Math.min(1, Math.max(0, e.nativeEvent.locationX / width)) * duration;
  // Палец пошёл вниз: отдаём жест прокрутке страницы. Пошёл вбок: держим и ведём по дорожке.
  const from = useRef(0), held = useRef(false), move = (e: GestureResponderEvent) => { if (Math.abs(e.nativeEvent.pageX - from.current) > 6) held.current = true; setDrag(at(e)); };
  const live = !!onSeek && duration > 0, step = (by: number) => onSeek?.(Math.min(duration, Math.max(0, time + by)));
  const keys = Platform.OS === 'web' && live ? { tabIndex: 0 as const, onKeyDown: (e: { key?: string; preventDefault(): void }) => { const by = e.key === 'ArrowRight' ? 5 : e.key === 'ArrowLeft' ? -5 : 0; if (by) { e.preventDefault(); step(by); } } } : {};
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height }}>
      <View {...keys} accessible={live} accessibilityRole={live ? 'adjustable' : undefined} accessibilityLabel={live ? label : undefined} accessibilityValue={live ? { min: 0, max: Math.round(duration), now: Math.round(shown), text: `${clock(shown)} / ${clock(duration)}` } : undefined}
        accessibilityActions={live ? [{ name: 'increment' }, { name: 'decrement' }] : undefined} onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 5 : -5)}
        onStartShouldSetResponder={() => live} onMoveShouldSetResponder={() => live} onResponderTerminationRequest={() => !held.current}
        onResponderGrant={(e) => { from.current = e.nativeEvent.pageX; held.current = false; setDrag(at(e)); }} onResponderMove={move} onResponderRelease={(e) => { onSeek?.(at(e)); setDrag(null); }} onResponderTerminate={() => setDrag(null)} style={[{ height }, Platform.OS === 'web' ? ({ touchAction: 'pan-y', cursor: live ? 'pointer' : 'auto' } as object) : null]}>
        {width > 0 ? <View pointerEvents="none"><Bars wave={list} width={width} height={height} color={mix(t.soft, base, 0.45)} /><View style={{ position: 'absolute', left: 0, top: 0, width: width * part, height, overflow: 'hidden' }}><Bars wave={list} width={width} height={height} color={done} /></View></View> : null}
      </View>
      {width > 0 ? children?.(width) : null}
    </View>
  );
}
