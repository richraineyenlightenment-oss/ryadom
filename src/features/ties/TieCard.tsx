// Кто для меня этот человек: в карточке чужого мира и кнопкой под вещью.
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { db } from '@/core/data/client';
import { useAct } from '@/core/data/query';
import type { Slots } from '@/core/slots';
import { Clear, Rule, T, Toggle, say } from '@/core/ui';
import { NewCrew } from './Crew';
import { useCrews, useSetTie, useTalkWith, useTie } from './data';
import { useT } from './words';

export const go = (to: string) => router.push(to as Href);

/** Подписка одной кнопкой. Для себя, без входа и до приёма первой вещи пустая. */
export function InspireButton({ person }: { person: string }) {
  const t = useT(), tie = useTie(person), act = useSetTie(person, (r) => { if (r !== 'off') say(t.marked); });
  if (!tie) return null;
  return <Clear title={tie.inspires ? t.inspiresOn : t.inspiresMe} icon={tie.inspires ? 'check' : undefined} busy={act.busy} onPress={() => act.run('inspires', !tie.inspires)} />;
}
export const InspireUnder = ({ thing }: Slots['thing.actions']) => <InspireButton person={thing.author_id} />;

export function TieCard({ profile }: Slots['world.actions']) {
  const t = useT(), tie = useTie(profile.id), talk = useTalkWith(profile.id), [open, setOpen] = useState(false), [sure, setSure] = useState(false);
  const act = useSetTie(profile.id, (r, kind) => { setSure(false); if (r === 'both') say(kind === 'friend' ? t.nowFriends : t.both); else if (r === 'set' && kind === 'friend') say(t.askedFriend); });
  if (!tie || profile.status !== 'member') return null;
  return (
    <View style={{ gap: 10 }}>
      {tie.friend === 'asked' ? <><T look="lead">{t.askFriend(profile.name)}</T><View style={{ flexDirection: 'row', gap: 8 }}><View style={{ flex: 1 }}><Clear title={t.yes} busy={act.busy} onPress={() => act.run('friend', true)} /></View><View style={{ flex: 1 }}><Clear title={t.later} disabled={act.busy} onPress={() => act.run('friend', false)} /></View></View></>
        : tie.friend === 'yes' ? (talk ? <Clear title={t.write} icon="edit" onPress={() => go(`/talk/${talk}`)} /> : null)
        : <Clear title={tie.friend === 'sent' ? t.sent : t.addFriend} icon={tie.friend ? undefined : 'people'} busy={act.busy} onPress={() => act.run('friend', !tie.friend)} />}
      <InspireButton person={profile.id} />
      {tie.matched.map((k) => <T key={k} look="bold">{k === 'learn' ? t.bothLearn : k === 'teach' ? t.bothTeach : t.bothTogether}</T>)}
      <Clear title={open ? t.close : t.who} onPress={() => setOpen(!open)} />
      {open ? <View style={{ gap: 6 }}>
        <T look="soft">{t.secret}</T>
        {tie.inspires ? <><Toggle title={t.tell} text={t.tellText} value={tie.told} onChange={(v) => act.run('inspires', true, v)} /><Rule /></> : null}
        <Toggle title={t.togetherOn} text={t.togetherHint} value={tie.together} onChange={(v) => act.run('together', v)} /><Rule />
        <Toggle title={t.learnOn} text={t.learnHint} value={tie.learn} onChange={(v) => act.run('learn', v)} /><Rule />
        <Toggle title={t.teachOn} text={t.teachHint} value={tie.teach} onChange={(v) => act.run('teach', v)} />
        <ToCrew person={profile.id} />
        {tie.friend === 'yes' ? <Clear danger title={sure ? t.endSure : t.endFriend} busy={act.busy} onPress={() => (sure ? act.run('friend', false) : setSure(true))} /> : null}
      </View> : null}
    </View>
  );
}
/** Позвать в одну из своих команд или собрать новую сразу с этим человеком. */
function ToCrew({ person }: { person: string }) {
  const t = useT(), { mine } = useCrews(), [open, setOpen] = useState(false), ask = useAct((crew: string) => db.rpc('ask_crew', { crew, person }), () => { say(t.sentCrew); setOpen(false); });
  if (!open) return <Clear title={t.toCrew} icon="plus" onPress={() => setOpen(true)} />;
  return <View style={{ gap: 8 }}>{mine.map((c) => <Clear key={c.id} title={c.name} label={`${t.toCrew}: ${c.name}`} disabled={ask.busy} onPress={() => ask.run(c.id)} />)}<NewCrew person={person} cancel={() => setOpen(false)} /></View>;
}
