import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useRows } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import { words } from '@/core/i18n';
import { Slot } from '@/core/slots';
import { Clear, Failed, Glass, Icon, Loading, PeopleParts, Press, Rule, Screen, T, usePeopleTitle } from '@/core/ui';
import { Beside } from './Beside';
import { useCrew, useIsModerator, useMembers, useNaming, useNow, useSittings, type Circle } from './data';
import { CircleForm, Crew, go } from './parts';

const useT = words({
  uk: { mine: 'Твої кола', more: 'Ще кола', all: 'Кола', about: 'Люди, які зійшлися на одному. Полиця робіт, одна розмова і зустрічі.', now: (n: number) => `Зараз поруч: ${n}`, open: 'Відкрити нове коло', making: 'Нове коло' },
  ru: { mine: 'Твои круги', more: 'Ещё круги', all: 'Круги', about: 'Люди, которые сошлись на одном. Полка работ, один разговор и встречи.', now: (n: number) => `Сейчас рядом: ${n}`, open: 'Открыть новый круг', making: 'Новый круг' },
});

export function Near() {
  const t = useT(), title = usePeopleTitle().title, { part } = useLocalSearchParams<{ part?: string }>(), me = useMe(), mod = useIsModerator(), [making, setMaking] = useState(false);
  const circles = useRows('circles', { order: [['created_at', 'asc'], ['id', 'asc']] }), mine = useRows('circle_members', { where: { profile_id: me ?? undefined } }, { live: true });
  const inside = new Set(mine.data?.map((m) => m.circle_id)), own = circles.data?.filter((c) => inside.has(c.id)) ?? [], rest = circles.data?.filter((c) => !inside.has(c.id)) ?? [];
  return (
    <Screen title={title} tab>
      <PeopleParts at={part === 'circles' ? 'circles' : 'near'} />
      {part !== 'circles' ? <><Slot name="circles.top" props={{}} /><Beside circle={null} /></> : <>
        {circles.isError ? <Failed onPress={() => circles.refetch()} /> : !circles.data || (me && !mine.data) ? <Loading /> : <>
          {own.length ? <List title={t.mine} list={own} /> : null}
          {rest.length ? <List title={own.length ? t.more : t.all} text={own.length ? undefined : t.about} list={rest} /> : null}
        </>}
        {mod ? <Glass style={{ gap: 12 }}>{making ? <><T look="title">{t.making}</T><CircleForm done={() => setMaking(false)} /></> : <Clear title={t.open} icon="plus" onPress={() => setMaking(true)} />}</Glass> : null}
      </>}
    </Screen>
  );
}
function List({ title, text, list }: { title: string; text?: string; list: Circle[] }) {
  return <Glass style={{ gap: 8 }}><T look="title">{title}</T>{text ? <T look="soft">{text}</T> : null}{list.map((c, i) => <View key={c.id} style={{ gap: 8 }}>{i ? <Rule /> : null}<Item circle={c} /></View>)}</Glass>;
}
function Item({ circle }: { circle: Circle }) {
  const t = useT(), { name, line } = useNaming(), { people, worlds } = useCrew(useMembers(circle.id)), now = useNow(30_000);
  const beside = new Set(useSittings(circle.id, now).filter((s) => Date.parse(s.wave.ends_at) > now).flatMap((s) => s.people.map((p) => p.profile_id))).size, text = beside ? t.now(beside) : people.slice(0, 4).map((p) => p.name).join(', ');
  return (
    <Press label={`${name(circle)}. ${line(circle)}. ${text}`} onPress={() => go(`/circle/${circle.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 4 }}>
      <Crew people={people} worlds={worlds} />
      <View style={{ flex: 1 }}><T look="lead">{name(circle)}</T><T look="soft">{line(circle)}</T><T look="hand" numberOfLines={1}>{text}</T></View>
      <Icon name="next" size={20} />
    </Press>
  );
}
