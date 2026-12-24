import { router } from 'expo-router';
import { View } from 'react-native';
import { useProfile, useRows } from '@/core/data/query';
import { words } from '@/core/i18n';
import { Slot } from '@/core/slots';
import { Buddy, Clear, Empty, Glass, IconButton, Loading, Screen, T, useWorld } from '@/core/ui';
import { Tile } from '@/features/feed/Today';

const useT = words({ uk: { title: 'Я', settings: 'Налаштування', world: 'Мій світ', empty: 'Полиця поки порожня', emptyText: 'Недороблене теж можна класти.', put: 'Покласти річ' }, ru: { title: 'Я', settings: 'Настройки', world: 'Мой мир', empty: 'Полка пока пустая', emptyText: 'Недоделанное тоже можно класть.', put: 'Положить вещь' } });
export function Me() {
  const t = useT(), p = useProfile(), world = useWorld(p?.id), things = useRows('things', { where: { author_id: p?.id }, order: [['created_at', 'desc']] }).data ?? [];
  if (!p) return <Screen title={t.title} tab><Loading /></Screen>;
  return (
    <Screen title={t.title} tab right={<IconButton name="gear" label={t.settings} onPress={() => router.push('/settings')} />}>
      <Glass style={{ gap: 14 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><Buddy color={world.edge} size={78} /><View style={{ flex: 1 }}><T look="face">{p.name}</T><T look="soft">{p.focus}</T></View></View><Clear title={t.world} onPress={() => router.push(`/world/${p.handle}`)} /></Glass>
      {things.length ? <View style={{ flexDirection: 'row', gap: 8 }}>{[0, 1].map((n) => <View key={n} style={{ flex: 1, gap: 8 }}>{things.filter((_, i) => i % 2 === n).map((x) => <Tile key={x.id} thing={x} />)}</View>)}</View> : <Empty title={t.empty} text={t.emptyText} action={t.put} onPress={() => router.push('/make')} />}
      <Slot name="me.sections" props={{ profile: p }} />
    </Screen>
  );
}
