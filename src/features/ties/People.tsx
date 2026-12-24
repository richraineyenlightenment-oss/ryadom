// «Мои люди»: блок в «Своих» и полный список по видам связи.
import { useLocalSearchParams, router, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useProfile, useRow } from '@/core/data/query';
import { Buddy, Choice, Clear, Empty, Failed, Glass, Line, Loading, Rule, Screen, T, TalkThing, useWorld } from '@/core/ui';
import { NewCrew } from './Crew';
import { EMPTY, useAudience, useCrews, useMates, useSetTie, useTies, type Crew } from './data';
import type { Person } from './local';
import { go } from './TieCard';
import { useT } from './words';

const PARTS = ['friend', 'crew', 'inspires', 'audience', 'learn', 'together'] as const;
type Part = (typeof PARTS)[number];
const fits: Record<Part, (p: Person) => boolean> = { friend: (p) => p.friend === 'yes' || p.friend === 'sent', crew: (p) => p.crew, inspires: (p) => p.inspires, audience: () => false, learn: (p) => p.learn || p.teach, together: (p) => p.together };

export function PeoplePage() {
  const t = useT(), { part } = useLocalSearchParams<{ part?: string }>(), at: Part = PARTS.find((x) => x === part) ?? 'friend', q = useTies(), audience = useAudience(), crews = useCrews(), [making, setMaking] = useState(false), my = useProfile();
  const list = q.data?.filter(fits[at]) ?? [];
  return (
    <Screen back title={t.title}>
      <Choice label={t.title} value={at} options={PARTS.map((id) => ({ id, name: t[id] }))} onChange={(v) => router.setParams({ part: v })} />
      <Glass><T look="soft">{t[`${at}Text`]}</T></Glass>
      {q.isError ? <Failed onPress={() => q.refetch()} /> : !q.data ? my && my.status !== 'member' ? <Empty title={t.none} text={t.noneText} /> : <Loading /> : <>
        {at === 'friend' ? <Asks /> : null}
        {at === 'audience' ? <Glass style={{ gap: 6 }}><T look="title">{t.total(String(audience?.total ?? 0))}</T>{audience?.total ? null : <T look="soft">{t.audienceNone}</T>}{audience?.told.map((id, i) => <View key={id}>{i ? <Rule /> : null}<Who tie={q.data.find((p) => p.person === id) ?? { person: id, ...EMPTY }} /></View>)}</Glass> : null}
        {at === 'crew' ? <><CrewAsks />{crews.mine.length ? <Glass>{crews.mine.map((c, i) => <View key={c.id}>{i ? <Rule /> : null}<CrewLine crew={c} /></View>)}</Glass> : null}<Glass>{making ? <NewCrew cancel={() => setMaking(false)} /> : <Clear title={t.newCrew} icon="plus" onPress={() => setMaking(true)} />}</Glass></> : null}
        {list.length ? <Glass>{list.map((p, i) => <View key={p.person}>{i ? <Rule /> : null}<Who tie={p} /></View>)}</Glass> : at === 'audience' || at === 'crew' ? null : <Empty title={t.none} text={t.noneText} action={t.find} onPress={() => router.navigate('/')} />}
      </>}
    </Screen>
  );
}
/** Человек и кто он для меня, одной строкой. */
function Who({ tie }: { tie: Person }) {
  const t = useT(), p = useRow('profiles', { id: tie.person }).data, world = useWorld(tie.person); if (!p) return null;
  const said = [tie.friend === 'yes' && t.isFriend, tie.friend === 'sent' && t.isSent, tie.crew && t.isCrew, tie.inspires && t.isInspires, tie.learn && t.isLearn, tie.teach && t.isTeach, tie.together && t.isTogether].filter(Boolean).join(', ');
  return <Line title={p.name} text={said || undefined} left={<Buddy color={world.edge} size={44} />} onPress={() => go(`/world/${p.handle}`)} />;
}
function CrewLine({ crew }: { crew: Crew }) { const { rows, people } = useMates(crew.id), names = rows.filter((m) => m.ok).flatMap((m) => people.find((p) => p.id === m.profile_id)?.name ?? []); return <Line title={crew.name} text={names.join(', ') || undefined} left={<TalkThing size={40} />} onPress={() => go(`/crew/${crew.id}`)} />; }

function Asks() { return <>{useTies().data?.filter((p) => p.friend === 'asked').map((p) => <Ask key={p.person} person={p.person} />)}</>; }
function Ask({ person }: { person: string }) {
  const t = useT(), p = useRow('profiles', { id: person }).data, world = useWorld(person), act = useSetTie(person); if (!p) return null;
  return <Glass style={{ gap: 10 }}><Line title={t.askFriend(p.name)} text={[p.can, p.near].filter(Boolean).join('. ') || undefined} left={<Buddy color={world.edge} size={48} />} onPress={() => go(`/world/${p.handle}`)} /><Two><Clear title={t.yes} label={`${t.yes}: ${p.name}`} busy={act.busy} onPress={() => act.run('friend', true)} /><Clear title={t.later} label={`${t.later}: ${p.name}`} disabled={act.busy} onPress={() => act.run('friend', false)} /></Two></Glass>;
}
function CrewAsks() { return <>{useCrews().asks.map((a) => <CrewAsk key={a.crew.id} crew={a.crew} by={a.by} />)}</>; }
function CrewAsk({ crew, by }: { crew: Crew; by: string | null }) { const t = useT(), p = useRow('profiles', { id: by ?? undefined }).data; return <Glass style={{ gap: 10 }}><T look="lead">{t.askCrew(p?.name ?? t.someone, crew.name)}</T><Clear title={t.open} label={`${t.open}: ${crew.name}`} onPress={() => go(`/crew/${crew.id}`)} /></Glass>; }
const Two = ({ children }: { children: [React.ReactNode, React.ReactNode] }) => <View style={{ flexDirection: 'row', gap: 8 }}>{children.map((c, i) => <View key={i} style={{ flex: 1 }}>{c}</View>)}</View>;

/** Верх «Своих»: кто зовёт, мои команды и самые близкие. Остальное за одной кнопкой. */
export function PeopleBlock() {
  const t = useT(), q = useTies(), { mine } = useCrews(); if (!q.data) return null;
  const near = q.data.filter((p) => p.friend === 'yes' || p.crew || p.matched.length), list = near.slice(0, 4);
  return (
    <>
      <Asks /><CrewAsks />
      <Glass style={{ gap: 6 }}>
        <T look="title">{t.title}</T>
        {list.length || mine.length ? null : <T look="soft">{t.noneText}</T>}
        {list.map((p, i) => <View key={p.person}>{i ? <Rule /> : null}<Who tie={p} /></View>)}
        {mine.slice(0, 2).map((c) => <View key={c.id}><Rule /><CrewLine crew={c} /></View>)}
        <Clear title={t.all} label={t.all} onPress={() => go('/people')} />
      </Glass>
    </>
  );
}
