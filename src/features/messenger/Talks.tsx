import { router } from 'expo-router';
import { View } from 'react-native';
import { useRow } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import { InWorld, useTheme } from '@/core/design/theme';
import { MARK } from '@/core/design/tokens';
import { ago } from '@/core/i18n';
import { Slot } from '@/core/slots';
import { Buddy, Dot, Empty, Failed, Glass, Loading, PeopleParts, Press, Rule, Screen, T, TalkThing, ThingArt, usePeopleTitle, useWorld } from '@/core/ui';
import { useCrews, useTies } from '@/features/ties';
import { circleOfTalk } from './circle';
import { useTalks } from './data';
import { useBuddyColor } from './parts';
import { useShort } from './TalkPage';
import type { TalkRow } from './types';
import { useT } from './words';

export function Talks() {
  const tr = useT(), title = usePeopleTitle().title, me = useMe(), { data, isError, refetch } = useTalks(), list = data ?? [];
  const asks = list.filter((t) => t.kind === 'direct' && t.state === 'asked' && !t.accepted), sent = list.filter((t) => t.kind === 'direct' && t.state === 'asked' && t.accepted), open = list.filter((t) => t.kind === 'direct' && t.state === 'open'), rooms = new Set(useCrews().mine.map((c) => c.talk_id)), crews = list.filter((t) => rooms.has(t.id)), circles = list.filter((t) => t.kind === 'circle' && !rooms.has(t.id)), close = new Set(useTies().data?.filter((p) => p.friend === 'yes').map((p) => p.person)), friends = open.filter((t) => close.has(t.other_id ?? '')), others = open.filter((t) => !close.has(t.other_id ?? '')), shut = list.filter((t) => t.kind === 'direct' && t.state === 'closed' && (!t.accepted || t.last));
  const group = (title: string | null, rows: TalkRow[]) => rows.length ? <Glass style={{ gap: 4 }}>{title ? <T look="bold" accessibilityRole="header">{title}</T> : null}{rows.map((t, i) => <View key={t.id}>{i ? <Rule /> : null}<TalkLine talk={t} me={me} /></View>)}</Glass> : null;
  return (
    <Screen title={title} tab>
      <PeopleParts at="talks" />
      <Slot name="talks.top" props={{}} />
      {!data ? isError ? <Failed onPress={() => void refetch()} /> : <Loading /> : <>
        {asks.map((t) => <Ask key={t.id} talk={t} />)}
        {group(tr.friends, friends)}{group(tr.crews, crews)}{group(friends.length || crews.length ? tr.others : null, others)}{group(tr.circles, circles)}{group(tr.sentAsks, sent)}{group(tr.shut, shut)}
        {!asks.length && !open.length && !crews.length && !circles.length ? <Empty title={tr.emptyTitle} text={tr.emptyText} action={tr.toFeed} onPress={() => router.navigate('/feed')} /> : null}
      </>}
    </Screen>
  );
}
/** Точка на вкладке «Люди»: кто-то написал или просит разговора. */
export function FreshTalk() { return useTalks().data?.some((t) => t.fresh || (t.kind === 'direct' && t.state === 'asked' && !t.accepted)) ? <Dot /> : null; }
function TalkLine({ talk, me }: { talk: TalkRow; me: string | null }) {
  const tr = useT(), t = useTheme(), short = useShort(), { data: p } = useRow('profiles', { id: talk.other_id ?? undefined }), { data: thing } = useRow('things', { id: talk.thing_id ?? undefined }), world = useWorld(talk.other_id), skin = useBuddyColor(world), circle = circleOfTalk.use(talk.kind === 'circle' ? talk.id : undefined);
  const name = talk.kind === 'circle' ? (circle?.name ?? tr.circle) : p ? p.name : p === null ? tr.nobody : ' ', text = talk.last ? (talk.last.author_id === me ? tr.you : '') + short(talk.last) : thing ? tr.about(thing.title) : tr.nothing;
  return (
    <Press onPress={() => router.push(`/talk/${talk.id}`)} label={`${name}. ${text}${talk.fresh ? `. ${tr.fresh}` : ''}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72 }}>
      <View style={{ width: 58, height: 58, alignItems: 'center', justifyContent: 'center' }}>{talk.kind === 'circle' ? <TalkThing size={48} /> : <Buddy color={skin} size={54} />}{thing ? <View style={{ position: 'absolute', right: -6, bottom: -3, transform: [{ rotate: '6deg' }] }}><ThingArt thing={thing} width={30} max={34} /></View> : null}</View>
      <View style={{ flex: 1 }}><View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}><T look="lead" numberOfLines={1} style={{ flex: 1 }}>{name}</T><T look="small">{ago(talk.last?.at ?? talk.last_at)}</T></View><T look={talk.fresh ? 'bold' : 'soft'} numberOfLines={2}>{text}</T></View>
      {talk.fresh ? <View style={{ width: 13, height: 13, borderRadius: 7, backgroundColor: MARK, borderWidth: 2, borderColor: t.field }} /> : null}
    </Press>
  );
}
/** Просьба о разговоре приходит в цветах того, кто просит. */
function Ask({ talk }: { talk: TalkRow }) {
  const tr = useT(), { data: p } = useRow('profiles', { id: talk.other_id ?? undefined }), { data: thing } = useRow('things', { id: talk.thing_id ?? undefined }), world = useWorld(talk.other_id), skin = useBuddyColor(world); if (!p) return null;
  return (
    <InWorld world={world} level={0.5}>
      <Press label={`${tr.askTitle(p.name)}. ${talk.last?.body ?? ''}`} onPress={() => router.push(`/talk/${talk.id}`)}>
        <Glass style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View><Buddy color={skin} size={58} /></View>
          <View style={{ flex: 1, gap: 2 }}><T look="lead">{tr.askTitle(p.name)}</T>{thing ? <T look="soft">{tr.about(thing.title)}</T> : null}{talk.last ? <T numberOfLines={2}>{talk.last.body}</T> : null}</View>
          {thing ? <ThingArt thing={thing} width={54} max={64} /> : null}
        </Glass>
      </Press>
    </InWorld>
  );
}
