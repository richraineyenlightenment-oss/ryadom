// Команда проекта: кто что делает, общая комната и вещь, которую делают.
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { db } from '@/core/data/client';
import { useAct, useRow, useRows } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import { PLAIN } from '@/core/design/worlds';
import { useInfect } from '@/core/design/theme';
import { Buddy, Clear, Empty, Failed, Field, Gel, Glass, IconButton, Line, Loading, Rule, Screen, T, ThingArt, say } from '@/core/ui';
import { useCrewWorld, useMates, useTies, type Crew, type Mate } from './data';
import { CREW_MAX } from './local';
import { useT } from './words';

const go = (to: string) => router.push(to as Href);

/** Название, и команда собрана. person: сразу позвать этого человека. */
export function NewCrew({ person, cancel }: { person?: string; cancel?: () => void }) {
  const t = useT(), [name, setName] = useState(''), act = useAct(async () => { const id = await db.rpc('start_crew', { name: name.trim() }); if (person) await db.rpc('ask_crew', { crew: id, person }); return id; }, (id) => { setName(''); cancel?.(); if (person) say(t.sentCrew); go(`/crew/${id}`); });
  return <View style={{ gap: 10 }}><Field label={t.crewName} hint={t.crewNameHint} value={name} maxLength={60} onChangeText={setName} /><Clear title={t.make} icon="check" busy={act.busy} disabled={!name.trim()} onPress={() => act.run()} />{cancel ? <Clear title={t.cancel} onPress={cancel} /> : null}</View>;
}

export function CrewPage() {
  const t = useT(), me = useMe(), { id } = useLocalSearchParams<{ id: string }>(), q = useRow('crews', { id }), world = useCrewWorld(q.data?.id), mates = useMates(q.data?.id), mine = mates.rows.find((m) => m.profile_id === me);
  useInfect(world, 0.5, !!q.data);
  if (q.isError) return <Screen back title={t.crew}><Failed onPress={() => q.refetch()} /></Screen>;
  if (q.isPending) return <Screen back><Loading /></Screen>;
  if (!q.data) return <Screen back title={t.crew}><Empty title={t.crewGone} action={t.toPeople} onPress={() => router.replace('/people?part=crew' as Href)} /></Screen>;
  if (!mine) return <Screen back title={t.crew}><Loading /></Screen>;
  return <Inside key={id} crew={q.data} mine={mine} mates={mates} />;
}
function Inside({ crew, mine, mates }: { crew: Crew; mine: Mate; mates: ReturnType<typeof useMates> }) {
  const t = useT(), me = useMe(), [edit, setEdit] = useState(false), [inviting, setInviting] = useState(false), [name, setName] = useState(crew.name), [part, setPart] = useState(mine.part), [sure, setSure] = useState<string | null>(null), thing = useRow('things', { id: crew.thing_id ?? undefined }).data;
  const answer = useAct((yes: boolean) => db.rpc('answer_crew', { crew: crew.id, yes }).then(() => yes), (yes) => { if (!yes) router.replace('/near?part=near' as Href); });
  const save = useAct(async () => { if (name.trim() && name.trim() !== crew.name) await db.update('crews', { id: crew.id }, { name: name.trim() }); }, () => setEdit(false)), say1 = useAct(() => db.update('crew_members', { crew_id: crew.id, profile_id: me! }, { part: part.trim() }), () => say(t.saved));
  const leave = useAct((person: string) => db.rpc('leave_crew', { crew: crew.id, person }).then(() => person), (person) => { setSure(null); if (person === me) router.replace('/near?part=near' as Href); });
  return (
    <Screen back title={t.crew} right={mine.ok ? <IconButton name={edit ? 'close' : 'edit'} label={edit ? t.close : t.rename} onPress={() => { setName(crew.name); setEdit(!edit); }} /> : null}>
      <Glass style={{ gap: 12 }}>
        {edit ? <><Field label={t.crewName} value={name} maxLength={60} onChangeText={setName} /><Clear title={t.save} icon="check" busy={save.busy} disabled={!name.trim()} onPress={() => save.run()} /></> : <T look="face">{crew.name}</T>}
        {mine.ok ? <Gel title={t.room} onPress={() => go(`/talk/${crew.talk_id}`)} /> : <><T>{t.joinText}</T><Gel title={t.join} busy={answer.busy} onPress={() => answer.run(true)} /><Clear title={t.later} disabled={answer.busy} onPress={() => answer.run(false)} /></>}
      </Glass>
      <Glass style={{ gap: 6 }}>
        <T look="title">{t.members}</T>
        {mates.rows.map((m, i) => {
          const p = mates.people.find((x) => x.id === m.profile_id), self = m.profile_id === me, may = !self && mine.ok && (crew.created_by === me || (!m.ok && m.asked_by === me)); if (!p) return null;
          return <View key={m.profile_id}>{i ? <Rule /> : null}<Line title={self ? t.you : p.name} text={m.ok ? m.part || undefined : t.invited} left={<Buddy color={(mates.worlds[p.id] ?? PLAIN).edge} size={44} />} onPress={self ? undefined : () => go(`/world/${p.handle}`)} />
            {may ? <Clear title={sure === p.id ? `${m.ok ? t.drop : t.undo}?` : m.ok ? t.drop : t.undo} label={`${m.ok ? t.drop : t.undo}: ${p.name}`} busy={leave.busy && sure === p.id} onPress={() => (sure === p.id ? leave.run(p.id) : setSure(p.id))} /> : null}</View>;
        })}
        {!mine.ok ? null : mates.rows.length >= CREW_MAX ? <T look="soft">{t.full}</T> : inviting ? <Invite crew={crew.id} inside={mates.rows.map((m) => m.profile_id)} close={() => setInviting(false)} /> : <Clear title={t.invite} icon="plus" onPress={() => setInviting(true)} />}
      </Glass>
      {mine.ok ? <Glass style={{ gap: 10 }}><Field label={t.part} hint={t.partHint} value={part} maxLength={60} onChangeText={setPart} />{part.trim() !== mine.part ? <Clear title={t.save} icon="check" busy={say1.busy} onPress={() => say1.run()} /> : null}</Glass> : null}
      {thing || mine.ok ? <Glass style={{ gap: 10 }}><T look="title">{t.thing}</T>{thing ? <Line title={thing.title} text={thing.craft || undefined} left={<View style={{ width: 54, alignItems: 'center' }}><ThingArt thing={thing} width={50} max={54} /></View>} onPress={() => go(`/thing/${thing.id}`)} /> : null}{mine.ok ? <PickThing crew={crew} /> : null}</Glass> : null}
      {mine.ok ? <Clear danger title={sure === me ? t.leaveSure : t.leave} busy={leave.busy && sure === me} onPress={() => (sure === me ? leave.run(me!) : setSure(me))} /> : null}
    </Screen>
  );
}
function Invite({ crew, inside, close }: { crew: string; inside: string[]; close: () => void }) {
  const t = useT(), list = useTies().data?.filter((p) => !inside.includes(p.person) && (p.friend === 'yes' || p.crew || p.matched.length || p.inspires || p.together || p.learn || p.teach)) ?? [], people = useRows('profiles', { where: { id: { in: list.map((p) => p.person) } } }, { enabled: list.length > 0 }).data ?? [];
  const ask = useAct((person: string) => db.rpc('ask_crew', { crew, person }), () => { say(t.sentCrew); close(); }), rank = (id: string) => (list.find((p) => p.person === id)?.friend === 'yes' ? 0 : 1);
  return <View style={{ gap: 8 }}><T look="soft">{list.length ? t.inviteText : t.inviteNone}</T>{[...people].sort((a, b) => rank(a.id) - rank(b.id) || a.name.localeCompare(b.name)).map((p) => <Clear key={p.id} title={p.name} label={`${t.invite}: ${p.name}`} disabled={ask.busy} onPress={() => ask.run(p.id)} />)}<Clear title={t.cancel} icon="close" onPress={close} /></View>;
}
/** Свои вещи, вышедшие и черновики: вещь можно привязать до того, как она готова. */
function PickThing({ crew }: { crew: Crew }) {
  const t = useT(), me = useMe(), [open, setOpen] = useState(false), own = useRows('things', { where: { author_id: me ?? undefined, state: { in: ['live', 'draft'] } }, order: [['created_at', 'desc']], limit: 30 }, { enabled: open }).data ?? [];
  const set = useAct((thing_id: string | null) => db.update('crews', { id: crew.id }, { thing_id }), () => setOpen(false));
  if (!open) return <Clear title={t.pick} onPress={() => setOpen(true)} />;
  return <View style={{ gap: 8 }}>{own.map((x) => <Clear key={x.id} title={x.title} icon={x.id === crew.thing_id ? 'check' : undefined} disabled={set.busy} onPress={() => set.run(x.id)} />)}{crew.thing_id ? <Clear title={t.noThing} disabled={set.busy} onPress={() => set.run(null)} /> : null}<Clear title={t.cancel} icon="close" onPress={() => setOpen(false)} /></View>;
}
