import { router } from 'expo-router';
import { View } from 'react-native';
import { useRows } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import type { Row } from '@/core/db/types';
import { ago, words } from '@/core/i18n';
import { Glass, Line, Rule, T } from '@/core/ui';
import { Tiles } from './Tile';

const useT = words({ uk: { drafts: 'Чернетки', saved: 'Збережене' }, ru: { drafts: 'Черновики', saved: 'Сохранённое' } });
/** «Я»: черновики и сохранённое. Видит только хозяин. */
export function Shelf({ profile }: { profile: Row<'profiles'> }) {
  const t = useT(), me = useMe(), mine = me === profile.id, drafts = useRows('things', { where: { author_id: profile.id, state: 'draft' }, order: [['created_at', 'desc']] }, { enabled: mine && profile.status === 'member' }).data ?? [];
  const saves = useRows('saves', { where: { owner_id: me ?? undefined }, order: [['created_at', 'desc']], limit: 40 }, { enabled: mine }).data ?? [], list = useRows('things', { where: { id: { in: saves.map((s) => s.thing_id) }, state: 'live' } }, { enabled: saves.length > 0 }).data ?? [];
  if (!mine) return null;
  return (
    <>
      {drafts.length ? <Glass><T look="title">{t.drafts}</T>{drafts.map((d, i) => <View key={d.id}>{i ? <Rule /> : null}<Line title={d.title} text={ago(d.created_at)} onPress={() => router.push(`/make?id=${d.id}`)} /></View>)}</Glass> : null}
      {list.length ? <><Glass style={{ paddingVertical: 10 }}><T look="title">{t.saved}</T></Glass><Tiles things={saves.flatMap((s) => list.find((x) => x.id === s.thing_id) ?? [])} /></> : null}
    </>
  );
}
