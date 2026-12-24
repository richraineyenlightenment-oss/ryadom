// Титры: кто что сделал. Версии стоят рядом, мы их не сводим и не судим, кто прав.
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { db } from '@/core/data/client';
import { useAct, useProfile, useRow, useRows } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import type { Slots } from '@/core/slots';
import { Buddy, Clear, Empty, Failed, Field, Gel, Glass, IconButton, Line, Loading, Press, Rule, Screen, T, ThingArt, say, useWorld, type Thing } from '@/core/ui';
import { Tiles } from '@/features/feed';
import { useCrews, useMates, useTies } from '@/features/ties';
import { isWaiting, unsign, useCredits, useDay, usePerson, useTeam, type Credit } from './data';
import { useT } from './words';

export const go = (to: string) => router.push(to as Href);
type Team = ReturnType<typeof useTeam>;
function Face({ id, size = 40 }: { id: string; size?: number }) { return <Buddy color={useWorld(id).edge} size={size} />; }

// ---------- Под вещью ----------

export function CreditsBlock({ thing }: Slots['thing.sections']) {
  const t = useT(), me = useMe(), my = useProfile(), x = useTeam(thing), credits = useCredits(thing.id).filter((c) => !isWaiting(c)), page = `/credits/${thing.id}`;
  if (thing.state !== 'live') return null;
  if (x.mine && !x.mine.ok) return <Asked thing={thing} />;
  // Делал один: чужим здесь показывать нечего.
  if (x.team.length < 2 && !credits.length) return x.inside && my?.status === 'member' ? <Glass style={{ gap: 8 }}><Clear title={x.waiting.length ? t.more : t.invite} icon="people" onPress={() => go(page)} />{x.waiting.length ? <T look="soft">{`${t.waiting}: ${x.waiting.map((w) => w.name).join(', ')}`}</T> : null}</Glass> : null;
  return (
    <Glass style={{ gap: 12 }}>
      <T look="title">{t.who}</T>
      {x.team.map((p, i) => {
        const about = credits.filter((c) => c.about_id === p.id), own = about.find((c) => c.by_id === p.id), rest = about.filter((c) => c.by_id !== p.id);
        return (
          <View key={p.id} style={{ gap: 6 }}>{i ? <Rule /> : null}
            <Press label={[p.name, p.part].filter(Boolean).join('. ')} disabled={p.id === me} onPress={() => go(`/world/${p.handle}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 }}><Face id={p.id} /><View style={{ flex: 1 }}><T look="bold">{p.id === me ? t.you : p.name}</T>{p.part ? <T look="small">{p.part}</T> : null}</View></Press>
            {own ? <Said credit={own} /> : null}
            {rest.map((c) => { const by = x.team.find((q) => q.id === c.by_id); return by ? <Said key={c.id} credit={c} by={c.by_id === me ? t.you : t.says(by.name)} /> : null; })}
          </View>
        );
      })}
      {x.inside ? <Clear title={t.write} icon="edit" onPress={() => go(page)} /> : null}
    </Glass>
  );
}
function Said({ credit: c, by }: { credit: Credit; by?: string }) {
  const t = useT(), me = useMe();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: by ? 16 : 0 }}>
      <View style={{ flex: 1 }}>{by ? <T look="small">{by}</T> : null}<T>{c.body}</T></View>
      {me && c.by_id !== me ? <IconButton name="flag" label={`${t.report}: ${c.body.slice(0, 40)}`} size={46} onPress={() => go(`/report?kind=credit&id=${c.id}`)} /> : null}
    </View>
  );
}
/** Меня зовут подписаться. Роль подставляем из команды, если вещь делали там. */
function Asked({ thing }: { thing: Thing }) {
  const t = useT(), me = useMe(), author = usePerson(thing.author_id), crew = useCrews().mine.find((c) => c.thing_id === thing.id), drafted = useMates(crew?.id).rows.find((m) => m.profile_id === me)?.part ?? '';
  const [typed, setPart] = useState<string | null>(null), part = typed ?? drafted, act = useAct((yes: boolean) => db.rpc('answer_author', { thing: thing.id, yes, part }).then(() => yes), (yes) => { if (yes) say(t.saved); });
  return (
    <Glass style={{ gap: 12 }}>
      <T look="lead">{t.askTitle(author?.name ?? t.someone)}</T><T>{t.askText}</T>
      <Field label={t.part} hint={t.partHint} value={part} maxLength={60} onChangeText={setPart} />
      <Gel title={t.yes} busy={act.busy} onPress={() => act.run(true)} /><Clear title={t.no} disabled={act.busy} onPress={() => act.run(false)} />
    </Glass>
  );
}

// ---------- Экран титров ----------

export function CreditsPage() {
  const { id } = useLocalSearchParams<{ id: string }>(), t = useT(), q = useRow('things', { id }), x = useTeam(q.data);
  if (q.isError) return <Screen back title={t.who}><Failed onPress={() => q.refetch()} /></Screen>;
  if (q.isPending || (q.data && !x.ready)) return <Screen back title={t.who}><Loading /></Screen>;
  if (!q.data || q.data.state !== 'live') return <Screen back title={t.who}><Empty title={t.gone} /></Screen>;
  return <Inside key={id} thing={q.data} x={x} />;
}
function Inside({ thing, x }: { thing: Thing; x: Team }) {
  const t = useT(), me = useMe(), credits = useCredits(thing.id), about = credits.filter((c) => c.about_id === me && c.by_id !== me && isWaiting(c)), own = (id: string) => credits.find((c) => c.by_id === me && c.about_id === id), mine = me === thing.author_id;
  // Себя пишем первым: чужой вклад проще назвать, когда назван свой.
  const people = [...x.team].sort((a, b) => Number(b.id === me) - Number(a.id === me));
  return (
    <Screen back title={t.who}>
      <Glass><Line title={thing.title} text={thing.craft || undefined} left={<View style={{ width: 54, alignItems: 'center' }}><ThingArt thing={thing} width={50} max={54} /></View>} onPress={() => go(`/thing/${thing.id}`)} /></Glass>
      {x.mine && !x.mine.ok ? <Asked thing={thing} /> : null}
      {about.map((c) => <About key={c.id} credit={c} own={own(me!)} />)}
      {x.inside ? <Glass style={{ gap: 16 }}><T look="title">{t.mine}</T><T look="soft">{people.length > 1 ? t.rule : mine ? t.alone : t.rule}</T>{people.map((p) => <Write key={p.id} thing={thing.id} about={p.id} label={p.id === me ? t.self : t.about(p.name)} was={own(p.id)} />)}</Glass> : x.mine ? null : <Empty title={t.notYours} />}
      {mine ? <Invite thing={thing} x={x} /> : null}
      {x.mine?.ok ? <Leave thing={thing.id} /> : null}
    </Screen>
  );
}
/** Обо мне написали, но пока вижу только я. */
function About({ credit: c, own }: { credit: Credit; own?: Credit }) {
  const t = useT(), day = useDay(), by = usePerson(c.by_id), [text, setText] = useState(own?.body ?? ''), said = text.trim();
  const open = useAct(() => db.rpc('open_credit', { credit: c.id }), () => say(t.saved));
  const answer = useAct(async () => { await db.rpc('write_credit', { thing: c.thing_id, about: c.about_id, body: said }); await db.rpc('open_credit', { credit: c.id }); }, () => say(t.saved));
  return (
    <Glass style={{ gap: 12 }}>
      <T look="title">{t.aboutYou}</T><Said credit={c} by={t.says(by?.name ?? t.someone)} /><T look="soft">{t.aboutYouText(day(c.open_at))}</T>
      <Field label={t.yours} hint={t.yoursHint} value={text} maxLength={600} multiline onChangeText={setText} />
      <Gel title={t.answer} busy={answer.busy} disabled={!said || said === own?.body} onPress={() => answer.run()} /><Clear title={t.let} busy={open.busy} disabled={answer.busy} onPress={() => open.run()} />
    </Glass>
  );
}
function Write({ thing, about, label, was }: { thing: string; about: string; label: string; was?: Credit }) {
  const t = useT(), day = useDay(), [typed, setText] = useState<string | null>(null), [sure, setSure] = useState(false), text = typed ?? was?.body ?? '';
  const save = useAct(() => db.rpc('write_credit', { thing, about, body: text.trim() }), () => { setText(null); say(t.saved); }), drop = useAct(() => db.rpc('drop_credit', { credit: was!.id }), () => { setText(null); setSure(false); });
  return (
    <View style={{ gap: 8 }}>
      <Field label={label} placeholder={t.hint} hint={was && isWaiting(was) ? t.until(day(was.open_at)) : undefined} value={text} maxLength={600} multiline onChangeText={setText} />
      {text.trim() && text.trim() !== was?.body ? <Clear title={t.save} label={`${t.save}: ${label}`} icon="check" busy={save.busy} onPress={() => save.run()} /> : was ? <Clear title={sure ? t.dropSure : t.drop} label={`${sure ? t.dropSure : t.drop} ${label}`} busy={drop.busy} onPress={() => (sure ? drop.run() : setSure(true))} /> : null}
    </View>
  );
}
function Invite({ thing, x }: { thing: Thing; x: Team }) {
  const t = useT(), [open, setOpen] = useState(false), crew = useCrews().mine.find((c) => c.thing_id === thing.id), mates = useMates(crew?.id).rows.filter((m) => m.ok).map((m) => m.profile_id);
  // Сначала те, с кем делали именно эту вещь, потом остальные свои.
  const ties = useTies().data?.filter((p) => p.friend === 'yes' || p.crew || p.matched.length || p.inspires || p.together || p.learn || p.teach).map((p) => p.person) ?? [], ids = [...new Set([...mates, ...ties])].filter((id) => id !== thing.author_id && !x.all.includes(id));
  const people = useRows('profiles', { where: { id: { in: ids } } }, { enabled: open && ids.length > 0 }).data ?? [], list = ids.flatMap((id) => people.find((p) => p.id === id) ?? []);
  const ask = useAct((profile_id: string) => db.insert('thing_authors', { thing_id: thing.id, profile_id }), () => { say(t.invited); setOpen(false); }), undo = useAct((profile_id: string) => db.remove('thing_authors', { thing_id: thing.id, profile_id }));
  return (
    <Glass style={{ gap: 10 }}>
      {x.waiting.map((w) => <View key={w.id} style={{ gap: 4 }}><Line title={w.name} text={t.waiting} left={<Face id={w.id} />} /><Clear title={t.undo} label={`${t.undo}: ${w.name}`} disabled={undo.busy} onPress={() => undo.run(w.id)} /></View>)}
      {open ? <><T look="soft">{ids.length ? t.inviteText : t.inviteNone}</T>{list.map((p) => <Clear key={p.id} title={p.name} label={`${t.invite}: ${p.name}`} disabled={ask.busy} onPress={() => ask.run(p.id)} />)}<Clear title={t.cancel} icon="close" onPress={() => setOpen(false)} /></> : <Clear title={t.invite} icon="plus" onPress={() => setOpen(true)} />}
    </Glass>
  );
}
function Leave({ thing, quiet }: { thing: string; quiet?: boolean }) {
  const t = useT(), me = useMe(), [sure, setSure] = useState(false), act = useAct(() => unsign(thing, me!), () => { say(t.left); if (!quiet) { if (router.canGoBack()) router.back(); else router.replace('/me'); } });
  return <Clear danger title={sure ? t.leaveSure : t.leave} busy={act.busy} onPress={() => (sure ? act.run() : setSure(true))} />;
}

// ---------- Страница человека и «Я» ----------

/** Вещи других авторов, под которыми стоит имя этого человека. Свои вещи лежат выше, на его полке. */
function useJoint(person: string) {
  const rows = useRows('thing_authors', { where: { profile_id: person, ok: true } }).data ?? [], ids = rows.map((r) => r.thing_id).sort(), q = useRows('things', { where: { id: { in: ids }, state: 'live' }, order: [['live_at', 'desc']] }, { enabled: ids.length > 0 });
  return { things: ids.length ? (q.data ?? []) : [], lost: q.data ? ids.filter((id) => !q.data.some((x) => x.id === id)) : [] };
}
export function Joint({ profile }: Slots['world.sections']) {
  const t = useT(), { things } = useJoint(profile.id);
  return things.length ? <><T look="title">{t.joint}</T><Tiles things={things} /></> : null;
}
export function MyJoint({ profile }: Slots['me.sections']) {
  const t = useT(), { things, lost } = useJoint(profile.id);
  return <>{things.length ? <><T look="title">{t.joint}</T><Tiles things={things} /></> : null}{lost.map((id) => <Glass key={id} style={{ gap: 8 }}><T look="soft">{t.lost}</T><Leave thing={id} quiet /></Glass>)}</>;
}
