import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { useRow, useRows } from '@/core/data/query';
import { useInfect } from '@/core/design/theme';
import { words } from '@/core/i18n';
import { Slot } from '@/core/slots';
import { Buddy, Empty, Glass, Loading, Motif, Screen, T, useWorld } from '@/core/ui';
import { Tile } from '@/features/feed/Today';

const useT = words({ uk: { can: 'Вміє', near: 'Близько', gone: 'Цього світу тут немає' }, ru: { can: 'Умеет', near: 'Близко', gone: 'Этого мира здесь нет' } });
/** Заготовка мира автора. Открывается и гостю по ссылке. */
export function WorldPage() {
  const { handle } = useLocalSearchParams<{ handle: string }>(), t = useT(), q = useRow('profiles', { handle }), p = q.data, world = useWorld(p?.id);
  const things = useRows('things', { where: { author_id: p?.id, state: 'live' }, order: [['live_at', 'desc']] }).data ?? [];
  useInfect(p ? world : null, 1);
  if (q.isPending) return <Screen back><Loading /></Screen>;
  if (!p) return <Screen back><Empty title={t.gone} /></Screen>;
  return (
    <Screen back right={<Motif world={world} size={36} />}>
      <Glass style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><Buddy color={world.edge} size={78} /><View style={{ flex: 1 }}><T look="face">{p.name}</T><T look="soft">{[world.name, p.city].filter(Boolean).join(', ')}</T></View></View>
        <View style={{ flexDirection: 'row', gap: 12 }}>{([['can', p.can], ['near', p.near]] as const).map(([k, v]) => v ? <View key={k} style={{ flex: 1 }}><T look="small">{t[k]}</T><T>{v}</T></View> : null)}</View>
      </Glass>
      <View style={{ flexDirection: 'row', gap: 8 }}>{[0, 1].map((n) => <View key={n} style={{ flex: 1, gap: 8 }}>{things.filter((_, i) => i % 2 === n).map((x) => <Tile key={x.id} thing={x} />)}</View>)}</View>
      <Slot name="world.sections" props={{ profile: p }} />
    </Screen>
  );
}
