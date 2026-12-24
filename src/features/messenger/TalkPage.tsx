import { setStringAsync } from 'expo-clipboard';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { FlatList, View } from 'react-native';
import { db } from '@/core/data/client';
import { useAct, useRow, useRows } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import { useInfect, useTheme } from '@/core/design/theme';
import { errorText, useLang } from '@/core/i18n';
import { Buddy, Clear, Empty, Failed, Gel, Glass, IconButton, Loading, Press, Rule, Screen, T, ThingArt, say, useThingFiles, useWorld } from '@/core/ui';
import type { DbError } from '@/core/db/types';
import { Bubble } from './Bubble';
import { Composer } from './Composer';
import { Marker } from './Marker';
import { messageTarget, thingTarget, useDrafts, useMessages, useReading, useTalk, useTalks, type Target } from './data';
import { circleOfTalk } from './circle';
import { PlayButton, Row, Sheet } from './parts';
import { PROTECTION, pipe, type Draft } from './pipe';
import { saveOriginal } from './save';
import { SoundRoom } from './sound';
import { attached, placeOf, type Message, type Place, type TalkRow } from './types';
import { useT } from './words';

export function TalkPage() {
  const { id, thing, about } = useLocalSearchParams<{ id: string; thing?: string; about?: string }>();
  return <SoundRoom key={id}>{id === 'new' && thing ? <NewTalk thing={thing} /> : <OldTalk id={id} about={about} />}</SoundRoom>;
}
/** Что показать одной строкой вместо сообщения. */
export function useShort() {
  const tr = useT();
  return useCallback((m: { kind: string; body: string; gone?: boolean; marked?: boolean }) => (m.gone ? tr.gone : m.body || (m.marked ? tr.pMark : m.kind === 'image' ? tr.pImage : m.kind === 'audio' ? tr.pAudio : m.kind === 'voice' ? tr.pVoice : m.kind === 'file' ? tr.pFile : tr.pThing)), [tr]);
}

function OldTalk({ id, about }: { id: string; about?: string }) {
  const { talk, failed, again } = useTalk(id), tr = useT();
  if (talk) return <Room talk={talk} about={about} />;
  return <Screen back title={tr.talks}>{failed ? <Failed onPress={again} /> : talk === null ? <Empty title={tr.lost} action={tr.talks} onPress={() => router.replace('/talks')} /> : <Loading />}</Screen>;
}

function Room({ talk, about }: { talk: TalkRow; about?: string }) {
  const me = useMe(), tr = useT(), short = useShort(), round = talk.kind === 'circle', circle = circleOfTalk.use(round ? talk.id : undefined);
  const { data: other } = useRow('profiles', { id: talk.other_id ?? undefined }), hers = useWorld(talk.other_id), world = round ? circle?.world : talk.other_id ? hers : null; useInfect(world, 0.5);
  const { rows, items, older, failed, again } = useMessages(talk.id), asked = talk.state === 'asked', invited = asked && !talk.accepted, open = talk.state === 'open'; useReading(talk.id, rows, me, open || invited);
  const crowd = useRows('talk_members', { where: { talk_id: talk.id } }, { enabled: round }).data, people = useRows('profiles', { where: { id: { in: crowd?.map((c) => c.profile_id) ?? [] } } }, { enabled: !!crowd }).data;
  const name = round ? (circle?.name ?? tr.circle) : (other?.name ?? (other === null ? tr.nobody : '')), nameOf = useCallback((x: string) => (x === me ? tr.you.replace(': ', '') : round ? (people?.find((p) => p.id === x)?.name ?? '') : name), [me, tr, round, people, name]);
  const [menu, setMenu] = useState<Message | null>(null), [more, setMore] = useState(false), [who, setWho] = useState(false), [quote, setQuote] = useState<Message | null>(null), [edit, setEdit] = useState<{ m: Message; text: string } | null>(null), [look, setLook] = useState<{ targets: Target[]; place: Place | null } | null>(null), [topic, setTopic] = useState(about && about !== talk.thing_id ? about : null);
  const { data: topicThing } = useRow('things', { id: topic ?? undefined }), draft = useDrafts((s) => (s.owner === me ? s.all[talk.id] : '') ?? ''), setDraft = useDrafts((s) => s.set);
  const canWrite = open || (asked && talk.created_by === me && rows?.length === 0 && items.length === 0);
  const answer = useAct((yes: boolean) => db.rpc('answer_talk', { talk: talk.id, yes }));

  const send = async (d: Omit<Draft, 'talk'>) => {
    try {
      if (edit && d.body !== undefined) { await pipe.edit(edit.m, d.body); setEdit(null); return true; }
      await pipe.send({ talk: talk.id, quote: quote?.id, about: d.file || d.place ? null : topic, ...d }); setQuote(null); if (!d.file && !d.place) setTopic(null); return true;
    } catch (e) { say(errorText(e)); return false; }
  };
  const mark = async (place: Place, body: string) => send({ body, place });
  const lookAt = useCallback((target: Target, place: Place | null) => setLook({ targets: [target], place }), []), retry = useCallback((m: Message) => void pipe.retry(m.id), []), forget = useCallback((m: Message) => void pipe.forget(m), []);
  const byId = useMemo(() => new Map((rows ?? []).map((m) => [m.id, m])), [rows]);
  const ticks = useMemo(() => { const out = new Map<string, number[]>(); for (const m of rows ?? []) { const p = placeOf(m); if (p?.message && p.t !== undefined && !m.gone_at) out.set(p.message, [...(out.get(p.message) ?? []), p.t]); } return out; }, [rows]);
  const lang = useLang((s) => s.lang), day = (iso: string) => { const d = new Date(iso), n = (Date.parse(new Date().toDateString()) - Date.parse(d.toDateString())) / 86_400_000; return n < 1 ? tr.today : n < 2 ? tr.yesterday : d.toLocaleDateString(lang, { day: 'numeric', month: 'long' }); };
  const last = rows?.find((m) => !m.gone_at), author = items.map((i) => (i.type === 'message' ? i.message.author_id : null));

  const footer = invited ? <Invite name={name} busy={answer.busy} onYes={() => answer.run(true)} onNo={() => { answer.run(false); router.replace('/talks'); }} onBlock={() => router.push(`/block?id=${talk.other_id}` as never)} />
    : asked && !canWrite ? <Glass style={{ gap: 4 }}><T look="lead">{tr.waitTitle}</T><T look="soft">{tr.waitText}</T></Glass>
    : talk.state === 'closed' ? <Glass style={{ gap: 10 }}><T look="lead">{talk.accepted ? tr.shutTheirs : tr.shutMine}</T>{talk.accepted ? null : <Clear title={tr.reopen} busy={answer.busy} onPress={() => answer.run(true)} />}</Glass>
    : <Composer value={edit ? edit.text : draft} onChange={(v) => (edit ? setEdit({ ...edit, text: v }) : me && setDraft(me, talk.id, v))} onSend={send} editing={!!edit} files={open} quick={open && !!last && last.author_id !== me && !round}
        note={edit ? { title: tr.editing, text: edit.m.body, onClose: () => setEdit(null) } : quote ? { title: `${tr.replying}: ${nameOf(quote.author_id)}`, text: short({ ...quote, gone: !!quote.gone_at }), onClose: () => setQuote(null) } : topicThing ? { title: topicThing.title, text: tr.write, onClose: () => setTopic(null) } : null} />;
  const act = (run: () => unknown) => { setMenu(null); void Promise.resolve().then(run).catch((e) => say(errorText(e))); }, mf = menu ? attached(menu) : null, mt = menu ? messageTarget(menu) : null;
  return (
    <Screen back title={name} scroll={false} footer={footer} right={<View style={{ flexDirection: 'row', gap: 6 }}><IconButton name="lock" label={tr.who} onPress={() => setWho(true)} /><IconButton name="more" label={tr.more} onPress={() => setMore(true)} /></View>}>
      {talk.thing_id ? <Pin id={talk.thing_id} onLook={(targets) => setLook({ targets, place: null })} /> : null}
      {failed && rows ? <Glass style={{ paddingVertical: 8 }}><T look="small">{tr.stale}</T></Glass> : null}
      {rows ? <FlatList data={items} inverted keyExtractor={(i) => i.id} style={{ flex: 1, marginHorizontal: -4 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 4, paddingVertical: 8 }} keyboardShouldPersistTaps="handled" onEndReached={older} onEndReachedThreshold={0.6} initialNumToRender={18} windowSize={9} accessibilityLabel={tr.talks}
        renderItem={({ item, index }) => item.type === 'day' ? <DayMark text={day(item.at)} /> : <Bubble m={item.message} mine={item.message.author_id === me} rows={rows} waiting={item.waiting} who={round && item.message.author_id !== me && author[index + 1] !== item.message.author_id ? nameOf(item.message.author_id) : null} ticks={ticks.get(item.id)}
          quote={quoteOf(item.message, byId, nameOf, short)} onMenu={setMenu} onLook={lookAt} onRetry={retry} onForget={forget} />} /> : failed ? <Failed onPress={again} /> : <Loading />}
      {menu ? <Sheet label={tr.more} onClose={() => setMenu(null)}>
        {open ? <Row icon="undo" title={tr.reply} onPress={() => act(() => { setEdit(null); setQuote(menu); })} /> : null}
        {mt && open ? <Row icon="edit" title={tr.place} onPress={() => act(() => setLook({ targets: [mt], place: null }))} /> : null}
        {mf ? <Row icon="share" title={tr.save} onPress={() => act(() => saveOriginal(mf))} /> : null}
        {menu.body ? <Row icon="file" title={tr.copy} onPress={() => act(async () => { await setStringAsync(menu.body); say(tr.copied); })} /> : null}
        {menu.author_id === me ? <>{menu.body && open ? <Row icon="edit" title={tr.edit} onPress={() => act(() => { setQuote(null); setEdit({ m: menu, text: menu.body }); })} /> : null}<Row icon="trash" danger title={tr.remove} onPress={() => act(() => pipe.remove(menu))} /></> : <Row icon="flag" danger title={tr.report} onPress={() => act(() => router.push(`/report?kind=message&id=${menu.id}`))} />}
      </Sheet> : null}
      {more ? <Sheet label={tr.more} onClose={() => setMore(false)}>
        {other ? <Row icon="people" title={tr.world} onPress={() => { setMore(false); router.push(`/world/${other.handle}`); }} /> : null}
        {circle ? <Row icon="people" title={circle.name} onPress={() => { setMore(false); router.push(`/circle/${circle.id}`); }} /> : null}
        <Row icon="lock" title={tr.who} onPress={() => { setMore(false); setWho(true); }} />
        {!round && open ? <Row icon="close" title={tr.shutTalk} onPress={() => { setMore(false); answer.run(false); }} /> : null}
        {!round && talk.other_id ? <Row icon="flag" danger title={tr.block} onPress={() => { setMore(false); router.push(`/block?id=${talk.other_id}` as never); }} /> : null}
      </Sheet> : null}
      {who ? <Who onClose={() => setWho(false)} /> : null}
      {look ? <Marker targets={look.targets} start={look.place} rows={rows ?? []} nameOf={nameOf} onClose={() => setLook(null)} onSay={open ? mark : undefined} /> : null}
    </Screen>
  );
}
function quoteOf(m: Message, byId: Map<string, Message>, nameOf: (id: string) => string, short: ReturnType<typeof useShort>) {
  const q = m.quote_id ? byId.get(m.quote_id) : undefined; return q ? { name: nameOf(q.author_id), text: short({ ...q, gone: !!q.gone_at, marked: !!q.anchor }) } : null;
}
function DayMark({ text }: { text: string }) { const t = useTheme(); return <View style={{ alignSelf: 'center', backgroundColor: t.chip, paddingHorizontal: 10, paddingVertical: 3 }}><T look="hand" color={t.on}>{text}</T></View>; }

/** Работа, о которой говорят, всегда наверху. */
function Pin({ id, onLook }: { id: string; onLook: (t: Target[]) => void }) {
  const { data } = useRow('things', { id }), files = useThingFiles(id), tr = useT(); if (!data) return null;
  const targets = files.map((f) => thingTarget(f, data.title)).filter((x) => !!x), sound = targets.find((x) => x.kind === 'audio'), list = sound ? [sound, ...targets.filter((x) => x !== sound)] : targets;
  return (
    <Glass style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, paddingHorizontal: 12 }}>
      <Press label={`${data.title}. ${targets.length ? tr.place : tr.openFile}`} onPress={() => (list.length ? onLook(list) : router.push(`/thing/${id}`))} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 58, height: 58, alignItems: 'center', justifyContent: 'center' }}><ThingArt thing={data} files={files} width={54} max={56} /></View>
        <View style={{ flex: 1 }}><T look="lead" numberOfLines={1}>{data.title}</T><T look="soft" numberOfLines={1}>{targets.length ? tr.place : data.craft}</T></View>
      </Press>
      {sound ? <PlayButton k={`target-${(sound.id as { file: string }).file}`} src={{ from: 'things', path: sound.path }} /> : null}
    </Glass>
  );
}
function Invite({ name, busy, onYes, onNo, onBlock }: { name: string; busy: boolean; onYes: () => void; onNo: () => void; onBlock: () => void }) {
  const tr = useT();
  return <Glass style={{ gap: 10 }}><T look="lead">{tr.askTitle(name)}</T><T look="soft">{tr.askText}</T><Gel title={tr.yes} busy={busy} onPress={onYes} /><View style={{ flexDirection: 'row', gap: 8 }}><View style={{ flex: 1 }}><Clear title={tr.no} disabled={busy} onPress={onNo} /></View><View style={{ flex: 1 }}><Clear danger title={tr.block} onPress={onBlock} /></View></View></Glass>;
}
/** Честно о защите. Слова зависят от того, как переписка едет на самом деле. */
function Who({ onClose }: { onClose: () => void }) {
  const tr = useT(), lines = PROTECTION === 'phone' ? [tr.whoPhone, tr.whoFiles] : [tr.whoServer, ...(PROTECTION === 'server' ? [tr.whoNot] : []), tr.whoFiles, tr.whoRead];
  return <Sheet label={tr.who} onClose={onClose}><T look="title">{tr.who}</T>{lines.map((l, i) => <View key={l} style={{ gap: 8 }}>{i ? <Rule /> : null}<T>{l}</T></View>)}<Clear title={tr.ok} onPress={onClose} style={{ marginTop: 6 }} /></Sheet>;
}

/** Первое сообщение автору вещи. Если разговор с человеком уже есть, продолжаем его. */
function NewTalk({ thing }: { thing: string }) {
  const me = useMe(), tr = useT(), { data } = useRow('things', { id: thing }), talks = useTalks(), had = talks.data?.find((x) => x.kind === 'direct' && x.other_id === data?.author_id), { data: other } = useRow('profiles', { id: data?.author_id }), world = useWorld(data?.author_id);
  useInfect(data ? world : null, 0.5); const [look, setLook] = useState<Target[] | null>(null), draft = useDrafts((s) => (s.owner === me ? s.all[`new-${thing}`] : '') ?? ''), setDraft = useDrafts((s) => s.set);
  if (data === null || (data && data.author_id === me)) return <Screen back title={tr.talks}><Empty title={tr.lost} /></Screen>;
  if (talks.isError && !talks.data) return <Screen back title={tr.talks}><Failed onPress={() => void talks.refetch()} /></Screen>;
  if (!data || !talks.data) return <Screen back title={tr.talks}><Loading /></Screen>;
  if (had) return <Redirect href={`/talk/${had.id}?about=${thing}`} />;
  const start = async (body: string, place: Place | null) => {
    try { const talk = await db.rpc('start_talk', place ? { thing } : { thing, first: body.trim() }); if (place) await pipe.send({ talk, body, place }); if (me) setDraft(me, `new-${thing}`, ''); router.replace(`/talk/${talk}`); return true; } catch (e) { const code = (e as DbError).code; say(code === 'too_many_asks' ? tr.tooMany : code === 'talks_closed' ? tr.closed : errorText(e)); return false; }
  };
  return (
    <Screen back title={other?.name ?? ''} scroll={false} footer={<Composer files={false} value={draft} onChange={(v) => me && setDraft(me, `new-${thing}`, v)} onSend={(d) => start(d.body ?? '', null)} />}>
      <Pin id={thing} onLook={setLook} />
      <View style={{ flex: 1, justifyContent: 'flex-end', paddingBottom: 8 }}><Wrap><Buddy key={world.edge} color={world.edge} size={52} /><T style={{ flex: 1 }}>{tr.newHint}</T></Wrap></View>
      {look ? <Marker targets={look} rows={[]} nameOf={() => ''} onClose={() => setLook(null)} onSay={(place, text) => start(text, place)} /> : null}
    </Screen>
  );
}
const Wrap = ({ children }: { children: ReactNode }) => <Glass style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>{children}</Glass>;
