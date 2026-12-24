// Единомышленники через вещи: не анкеты и не числа, а люди, у которых вещи про то же.
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { useProfile, useRow, useRows, useRpc } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import { words } from '@/core/i18n';
import { Choice, Clear, Empty, Failed, Glass, Loading, Motif, Press, Screen, T, useWorld } from '@/core/ui';
import type { Kin } from './pick';
import { Face } from './Plate';
import { Tile } from './Tile';
import { useTopics } from './use';

const useT = words({
  uk: { title: 'Свої через речі', all: 'Близькі тобі', text: 'Люди, у яких речі про те саме, що й у тебе.', topic: 'Тема', none: 'Поки нікого', noneText: 'Познач, що тобі близько, або поклади річ із темою, і тут зʼявляться люди.', tune: 'Обрати близьке', more: 'Показати всіх', common: (n: string) => `Спільне: ${n}` },
  ru: { title: 'Свои через вещи', all: 'Близкие тебе', text: 'Люди, у которых вещи про то же, что и у тебя.', topic: 'Тема', none: 'Пока никого', noneText: 'Отметь, что тебе близко, или положи вещь с темой, и здесь появятся люди.', tune: 'Выбрать близкое', more: 'Показать всех', common: (n: string) => `Общее: ${n}` },
});
const useKin = (topic: string | null) => useRpc('kin', { topic }, { enabled: !!useMe(), tables: ['things', 'thing_topics', 'profile_topics', 'blocks', 'feed_less', 'talks'] });

export function KinPage() {
  const { topic = 'all' } = useLocalSearchParams<{ topic: string }>(), t = useT(), topics = useTopics(), q = useKin(topic === 'all' ? null : topic);
  return (
    <Screen back title={t.title}>
      <Choice label={t.topic} value={topic} options={[{ id: 'all', name: t.all }, ...topics.list]} onChange={(v) => router.setParams({ topic: v })} />
      {q.isError ? <Failed onPress={() => q.refetch()} /> : !q.data ? <Loading /> : q.data.length ? q.data.map((k) => <Card key={k.person} kin={k} works />) : <Empty title={t.none} text={t.noneText} action={t.tune} onPress={() => router.push('/day')} />}
    </Screen>
  );
}
function Card({ kin, works }: { kin: Kin; works?: boolean }) {
  const t = useT(), topics = useTopics(), p = useRow('profiles', { id: kin.person }).data, world = useWorld(kin.person), things = useRows('things', { where: { id: { in: kin.things } } }, { enabled: !!works }).data ?? [];
  if (!p) return null;
  const common = t.common(kin.topics.map(topics.name).filter(Boolean).join(', '));
  const head = <Press label={`${p.name}. ${common}`} onPress={() => router.push(`/world/${p.handle}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 }}><Face id={p.id} size={48} /><View style={{ flex: 1 }}><T look="lead">{p.name}</T><T look="soft" numberOfLines={2}>{works ? [p.can, p.near].filter(Boolean).join('. ') : common}</T></View><Motif world={world} size={26} /></Press>;
  if (!works) return head;
  return <Glass style={{ gap: 10 }}>{head}<T look="small">{common}</T><View style={{ flexDirection: 'row', gap: 8 }}>{kin.things.slice(0, 2).map((id) => { const x = things.find((y) => y.id === id); return <View key={id} style={{ flex: 1 }}>{x ? <Tile thing={x} height={170} /> : null}</View>; })}{kin.things.length < 2 ? <View style={{ flex: 1 }} /> : null}</View></Glass>;
}
/** Блок для раздела «Рядом». */
export function KinBlock() {
  const t = useT(), my = useProfile(), q = useKin(null), list = q.data ?? [];
  if (!my || !q.data) return null;
  if (!list.length) return <Empty title={t.none} text={t.noneText} action={t.tune} onPress={() => router.push('/day')} />;
  return <Glass style={{ gap: 8 }}><T look="title">{t.title}</T><T look="soft">{t.text}</T>{list.slice(0, 3).map((k) => <Card key={k.person} kin={k} />)}<Clear title={t.more} onPress={() => router.push('/kin/all')} /></Glass>;
}
