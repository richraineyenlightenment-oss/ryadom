import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useRow, useRows } from '@/core/data/query';
import { LIMITS } from '@/core/config';
import { useTheme } from '@/core/design/theme';
import { SHADOW } from '@/core/design/tokens';
import { words } from '@/core/i18n';
import { Failed, Loading, Motif, Poster, Press, Screen, T, ThingArt, useWidth, useWorld, type Thing } from '@/core/ui';

const useT = words({ uk: { title: 'Сьогодні' }, ru: { title: 'Сегодня' } });

/** Заготовка: восемь свежих вещей сеткой. Подбор дня, лента и приближение за направлением «Лента». */
export function Today() {
  const t = useT(), q = useRows('things', { where: { state: 'live' }, order: [['live_at', 'desc']], limit: LIMITS.today }), list = q.data ?? [];
  return (
    <Screen title={t.title} tab>
      {q.isError ? <Failed onPress={() => q.refetch()} /> : q.isPending ? <Loading /> : (
        <View style={{ flexDirection: 'row', gap: 8 }}>{[0, 1].map((n) => <View key={n} style={{ flex: 1, gap: 8 }}>{list.filter((_, i) => i % 2 === n).map((x, i) => <Tile key={x.id} thing={x} height={(i + n) % 2 ? 180 : 214} />)}</View>)}</View>
      )}
    </Screen>
  );
}
/** Плитка вещи: плакат, предмет и подпись. */
export function Tile({ thing, height = 200 }: { thing: Thing; height?: number }) {
  const t = useTheme(), world = useWorld(thing.author_id), author = useRow('profiles', { id: thing.author_id }).data, width = (useWidth() - 32) / 2, [h, setH] = useState(height - 50);
  return (
    <Press label={`${thing.title}. ${author?.name ?? ''}, ${thing.craft}`} onPress={() => router.push(`/thing/${thing.id}`)} style={{ height, borderRadius: Math.min(16, t.radius), overflow: 'hidden', borderWidth: 2, borderColor: world.edge, boxShadow: SHADOW.small, backgroundColor: t.field }}>
      <View onLayout={(e) => setH(e.nativeEvent.layout.height)} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}><Poster name={thing.poster} /><ThingArt thing={thing} width={width * 0.84} max={h * 0.88} /></View>
      <View style={{ paddingHorizontal: 10, paddingTop: 5, paddingBottom: 7 }}><T look="title" size={20} numberOfLines={1}>{thing.title}</T><View style={{ flexDirection: 'row', alignItems: 'center' }}><T look="small" color={t.ink} numberOfLines={1} style={{ flex: 1 }}>{author?.name}, {thing.craft}</T><Motif world={world} size={18} color={t.dark ? world.a : undefined} /></View></View>
    </Press>
  );
}
