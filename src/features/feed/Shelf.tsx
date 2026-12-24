import { router } from 'expo-router';
import { View } from 'react-native';
import { useRows } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import type { Slots } from '@/core/slots';
import { ago, words } from '@/core/i18n';
import { Empty, Glass, Line, Rule, T } from '@/core/ui';
import { Tiles } from './Tile';

const useT = words({ uk: { drafts: 'Чернетки', none: 'Поки нічого', noneText: 'Натисни на закладку під річчю, і вона чекатиме тут.' }, ru: { drafts: 'Черновики', none: 'Пока ничего', noneText: 'Нажми на закладку под вещью, и она будет ждать здесь.' } });
/** «Я»: черновики и сохранённое. Видит только хозяин. */
export function Shelf({ profile, part }: Slots['me.sections']) {
  const t = useT(), me = useMe(), mine = me === profile.id, drafts = useRows('things', { where: { author_id: profile.id, state: 'draft' }, order: [['created_at', 'desc']] }, { enabled: mine && profile.status === 'member' }).data ?? [];
  const saves = useRows('saves', { where: { owner_id: me ?? undefined }, order: [['created_at', 'desc']], limit: 40 }, { enabled: mine }).data ?? [], list = useRows('things', { where: { id: { in: saves.map((s) => s.thing_id) }, state: 'live' } }, { enabled: saves.length > 0 }).data ?? [];
  if (!mine) return null;
  return (
    <>
      {part === 'mine' && drafts.length ? <Glass><T look="title">{t.drafts}</T>{drafts.map((d, i) => <View key={d.id}>{i ? <Rule /> : null}<Line title={d.title} text={ago(d.created_at)} onPress={() => router.push(`/make?id=${d.id}`)} /></View>)}</Glass> : null}
      {part !== 'kept' ? null : list.length ? <Tiles things={saves.flatMap((s) => list.find((x) => x.id === s.thing_id) ?? [])} /> : <Empty title={t.none} text={t.noneText} />}
    </>
  );
}
