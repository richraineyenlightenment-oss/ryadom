import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useRow } from '@/core/data/query';
import { useTheme } from '@/core/design/theme';
import { SHADOW } from '@/core/design/tokens';
import { Motif, Poster, Press, T, ThingArt, useWidth, useWorld, type Thing } from '@/core/ui';
import { Veil } from '@/features/safety';

/** Плитка вещи: плакат, предмет и подпись. */
export function Tile({ thing, height = 200, onPress }: { thing: Thing; height?: number; onPress?: () => void }) {
  const t = useTheme(), world = useWorld(thing.author_id), author = useRow('profiles', { id: thing.author_id }).data, width = (useWidth() - 32) / 2, [h, setH] = useState(height - 50);
  return (
    <Press label={`${thing.title}. ${author?.name ?? ''}, ${thing.craft}`} onPress={onPress ?? (() => router.push(`/thing/${thing.id}`))} style={{ height, borderRadius: Math.min(16, t.radius), overflow: 'hidden', borderWidth: 2, borderColor: world.edge, boxShadow: SHADOW.small, backgroundColor: t.field }}>
      <View onLayout={(e) => setH(e.nativeEvent.layout.height)} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}><Poster name={thing.poster} /><Veil thing={thing} small><ThingArt thing={thing} width={width * 0.84} max={h * 0.88} /></Veil></View>
      <View style={{ paddingHorizontal: 10, paddingTop: 5, paddingBottom: 7 }}><T look="title" size={20} numberOfLines={1}>{thing.title}</T><View style={{ flexDirection: 'row', alignItems: 'center' }}><T look="small" color={t.ink} numberOfLines={1} style={{ flex: 1 }}>{[author?.name, thing.craft].filter(Boolean).join(', ')}</T><Motif world={world} size={18} color={t.dark ? world.a : undefined} /></View></View>
    </Press>
  );
}
/** Две колонки плиток. */
export function Tiles({ things }: { things: Thing[] }) {
  return <View style={{ flexDirection: 'row', gap: 8 }}>{[0, 1].map((n) => <View key={n} style={{ flex: 1, gap: 8 }}>{things.filter((_, i) => i % 2 === n).map((x, i) => <Tile key={x.id} thing={x} height={(i + n) % 2 ? 180 : 206} />)}</View>)}</View>;
}
