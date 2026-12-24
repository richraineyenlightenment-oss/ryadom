// Сетка без конца. Порции стоят на местах всегда, внутри наполнены только соседние: так телефон не тяжелеет, а Safari не прыгает.
import { useImperativeHandle, useRef, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useTheme } from '@/core/design/theme';
import { Leak } from '@/features/worlds/fx/Leak';
import { PORTION } from './pick';
import type { Item } from './stream';
import { Tile } from './Tile';

const GROW = [[1.2, 1, 1.1, 0.95], [1, 1.15, 0.95, 1.15]];
type Node = ComponentRef<typeof View>;
export interface GridRef { tile: (i: number) => Node | null; /** Куда листать, чтобы порция с этой вещью наполнилась. */ top: (i: number) => number; /** Экран показывает от y до y + h. Возвращает последнюю вещь, которая вошла в него. */ look: (y: number, h: number) => number }
interface Props { items: Item[]; /** Высота одного ряда. */ row: number; leak: number | null; onOpen: (i: number) => void; /** Строка перед первой вещью, которую уже показывали. */ line: ReactNode; ref: Ref<GridRef> }

/** Порции по восемь. Уже виденное начинает новую, чтобы строка о нём встала ровно перед ним. */
export function blocksOf(items: Item[]): { from: number; items: Item[]; line: boolean }[] {
  const cut = items.findIndex((x) => x.again), out: { from: number; items: Item[]; line: boolean }[] = [];
  for (let from = 0; from < items.length;) { const to = Math.min(items.length, from + PORTION, cut > from ? cut : items.length); out.push({ from, items: items.slice(from, to), line: from === cut }); from = to; }
  return out;
}
export function Grid({ items, row, leak, onOpen, line, ref }: Props) {
  const calm = useTheme().calm, blocks = blocksOf(items), tiles = useRef<(Node | null)[]>([]), base = useRef(0), spot = useRef<{ y: number; h: number }[]>([]), [near, setNear] = useState(0);
  useImperativeHandle(ref, () => ({
    tile: (i) => tiles.current[i] ?? null,
    top: (i) => { const b = blocks.findIndex((x) => i >= x.from && i < x.from + x.items.length); return base.current + (spot.current[b]?.y ?? 0); },
    look: (y, h) => {
      const at = y - base.current + h; let b = 0; blocks.forEach((_, n) => { if ((spot.current[n]?.y ?? Infinity) < at) b = n; });
      const mid = blocks.findIndex((_, n) => { const s = spot.current[n]; return s && s.y + s.h > at - h / 2; }); if (mid >= 0 && mid !== near) setNear(mid);
      const s = spot.current[b], x = blocks[b]; if (!s || !x) return -1;
      return x.from + Math.min(x.items.length, Math.floor(((at - s.y) / s.h) * Math.ceil(x.items.length / 2)) * 2) - 1;
    },
  }));
  return (
    <View onLayout={(e) => { base.current = e.nativeEvent.layout.y; }} style={{ gap: 8 }}>
      {blocks.map((b, n) => {
        const rows = Math.ceil(b.items.length / 2), height = rows * row - 8, full = Math.abs(n - near) < 2;
        return (
          <View key={b.items[0].key} onLayout={(e) => { const { y, height: h } = e.nativeEvent.layout; spot.current[n] = { y, h }; }} style={{ gap: 8 }}>
            {b.line ? line : null}
            <View style={{ flexDirection: 'row', gap: 8, height }}>{!full ? null : [0, 1].map((side) => {
              const own = b.items.map((x, k) => ({ x, i: b.from + k })).filter((_, k) => k % 2 === side), sum = own.reduce((s, _, k) => s + GROW[side][k % 4], 0), space = height - (own.length - 1) * 8;
              return <View key={side} style={{ flex: 1, gap: 8 }}>{own.map(({ x, i }, k) => <Animated.View key={x.key} entering={calm || n ? undefined : FadeInDown.delay(i * 55).springify().damping(16)}><View ref={(v) => { tiles.current[i] = v; }} collapsable={false}><Tile thing={x.thing} height={Math.round((space * GROW[side][k % 4]) / sum)} onPress={() => onOpen(i)} />{leak === i ? <Leak author={x.thing.author_id} n={i} top={i < 2} /> : null}</View></Animated.View>)}</View>;
            })}</View>
          </View>
        );
      })}
    </View>
  );
}
