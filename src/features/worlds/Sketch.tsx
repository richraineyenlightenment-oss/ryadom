// Лист, на котором рисуют пальцем. Готовый рисунок отдаёт картинкой.
import { useImperativeHandle, useRef, useState, type Ref } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';
import Svg, { Path, Rect } from 'react-native-svg';
import { SHADOW } from '@/core/design/tokens';
import { words } from '@/core/i18n';
import { IconButton, Press } from '@/core/ui';

const useT = words({ uk: { sheet: 'Аркуш для малюнка', undo: 'Прибрати лінію', color: (n: number) => `Колір ${n}` }, ru: { sheet: 'Лист для рисунка', undo: 'Убрать линию', color: (n: number) => `Цвет ${n}` } });
const PENS = ['#17130f', '#ff2b9d', '#1f8dff', '#ffb300', '#1f9d3a'], PAPER = '#fffdf6', SIDE = 900;
interface Stroke { color: string; at: [number, number][] }
/** Точки соединяем плавно: палец приходит редкими отметками. */
export const strokePath = (p: [number, number][]) => { if (p.length < 2) return `M${p[0].join(' ')}l0.1 0`; let d = `M${p[0].join(' ')}`; for (let i = 1; i < p.length - 1; i++) d += `Q${p[i].join(' ')} ${(p[i][0] + p[i + 1][0]) / 2} ${(p[i][1] + p[i + 1][1]) / 2}`; return `${d}L${p[p.length - 1].join(' ')}`; };

export interface SketchRef { save(): Promise<{ base64: string; width: number; height: number } | null> }
export function Sketch({ ref, onInk }: { ref: Ref<SketchRef>; onInk: (enough: boolean) => void }) {
  const t = useT(), [lines, setLines] = useState<Stroke[]>([]), [pen, setPen] = useState(PENS[0]), [size, setSize] = useState({ w: 0, h: 0 }), svg = useRef<Svg>(null), all = useRef<Stroke[]>([]);
  const put = (next: Stroke[]) => { all.current = next; setLines(next); onInk(next.reduce((s, l) => s + l.at.length, 0) > 14); };
  const start = (x: number, y: number) => put([...all.current, { color: pen, at: [[x, y]] }]);
  const move = (x: number, y: number) => { const last = all.current[all.current.length - 1]; if (!last) return; const [a, b] = last.at[last.at.length - 1]; if (Math.hypot(x - a, y - b) < 2) return; put([...all.current.slice(0, -1), { ...last, at: [...last.at, [x, y]] }]); };
  const pan = Gesture.Pan().minDistance(0).maxPointers(1).shouldCancelWhenOutside(false).onBegin((e) => { runOnJS(start)(Math.round(e.x), Math.round(e.y)); }).onUpdate((e) => { runOnJS(move)(Math.round(e.x), Math.round(e.y)); });
  useImperativeHandle(ref, () => ({ save: () => new Promise((ok) => { if (!svg.current || !size.w) return ok(null); const k = SIDE / Math.max(size.w, size.h), width = Math.round(size.w * k), height = Math.round(size.h * k); svg.current.toDataURL((base64) => ok({ base64: base64.replace(/\s/g, ''), width, height }), { width, height }); }) }), [size]);
  return (
    <View style={{ flex: 1, gap: 12 }}>
      <GestureDetector gesture={pan}>
        <View accessible accessibilityLabel={t.sheet} onLayout={(e) => { const { width, height } = e.nativeEvent.layout; setSize({ w: width, h: height }); }} style={{ flex: 1, minHeight: 240, borderRadius: 6, overflow: 'hidden', backgroundColor: PAPER, boxShadow: SHADOW.thing }}>
          {size.w ? <Svg ref={svg} width={size.w} height={size.h}><Rect width={size.w} height={size.h} fill={PAPER} />{lines.map((l, i) => <Path key={i} d={strokePath(l.at)} stroke={l.color} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" fill="none" />)}</Svg> : null}
        </View>
      </GestureDetector>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        {PENS.map((c, i) => <Press key={c} accessibilityRole="radio" aria-checked={c === pen} label={t.color(i + 1)} onPress={() => setPen(c)} style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: c, borderWidth: c === pen ? 5 : 2, borderColor: '#ffffff', boxShadow: SHADOW.small }} />)}
        <IconButton name="undo" label={t.undo} disabled={!lines.length} onPress={() => put(all.current.slice(0, -1))} />
      </View>
    </View>
  );
}
