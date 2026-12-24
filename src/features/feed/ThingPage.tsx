import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useProfile, useRow, useRows } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import { words } from '@/core/i18n';
import { Slot, slotFilled } from '@/core/slots';
import { Choice, Clear, Empty, Gel, Glass, IconButton, Line, Loading, Screen, T, ThingArt, say, useThingFiles, useWidth } from '@/core/ui';
import { Look, isImage, openEcho, useDraft, useReplies } from '@/features/responses';
import { Veil } from '@/features/safety';
import { Infect } from './Infect';
import { Author, KinLine, WhyLine } from './Plate';
import { MarkedBy, TakeMark } from './TakeMark';
import { Tiles } from './Tile';
import { useFeedWords, useKeep, useMain, useToday } from './use';

const useT = words({
  uk: { gone: 'Цієї речі тут немає', goneText: 'Автор її прибрав, або вона ще не вийшла.', more: 'Ще', made: 'Як зʼявилась', tools: 'Чим зроблено', asks: 'Автор питає', look: 'Роздивитися і поставити точку', see: 'Роздивитися', shelf: 'Показати як річ', hint: 'Натисни на місце, про яке хочеш сказати', step: 'Кроки', stepN: (n: number) => `Крок ${n}`, from: 'Виросло з', grown: 'З цього виросло', draft: 'Чернетка. Її бачиш тільки ти.', entry: 'Ця річ чекає на відповідь.', hidden: 'Річ прихована модератором.' },
  ru: { gone: 'Этой вещи здесь нет', goneText: 'Автор её убрал, или она ещё не вышла.', more: 'Ещё', made: 'Как появилась', tools: 'Чем сделано', asks: 'Автор спрашивает', look: 'Рассмотреть и поставить точку', see: 'Рассмотреть', shelf: 'Показать как вещь', hint: 'Нажми на место, о котором хочешь сказать', step: 'Шаги', stepN: (n: number) => `Шаг ${n}`, from: 'Выросло из', grown: 'Из этого выросло', draft: 'Черновик. Его видишь только ты.', entry: 'Эта вещь ждёт ответа.', hidden: 'Вещь скрыта модератором.' },
});

export function ThingPage() {
  const { id } = useLocalSearchParams<{ id: string }>(), t = useT(), q = useRow('things', { id });
  if (q.isPending) return <Screen back><Loading /></Screen>;
  if (!q.data) return <Screen back><Empty title={t.gone} text={t.goneText} /></Screen>;
  return <><Infect author={q.data.author_id} /><Shown key={id} thing={q.data} /></>;
}
function Shown({ thing }: { thing: NonNullable<ReturnType<typeof useRow<'things'>>['data']> }) {
  const params = useLocalSearchParams<{ reply?: string }>(), t = useT(), f = useFeedWords(), me = useMe(), my = useProfile(), width = useWidth(), mine = me === thing.author_id;
  const [menu, setMenu] = useState(false), [near, setNear] = useState(false); const spot = useDraft((s) => (s.thing === thing.id ? s.spot : null)), [step, setStep] = useState<string | null>(null);
  const files = useThingFiles(thing.id), pictures = files.filter((x) => x.kind === 'image'), shown = pictures.find((x) => x.id === step) ?? pictures[0], keep = useKeep(thing.id), main = useMain(thing, () => openEcho(thing.id)), { points } = useReplies(thing);
  const pick = useToday().data?.find((p) => p.thing === thing.id), from = useRow('things', { id: thing.from_thing_id ?? undefined }).data, grown = useRows('things', { where: { from_thing_id: thing.id, state: 'live' }, order: [['live_at', 'desc']], limit: 6 }).data ?? [];
  // Точку ставит тот, кто может откликнуться: не автор и не там, где автор просто делится.
  const tells = my?.status === 'member' && !mine && thing.ear !== 'share' && thing.state === 'live', ask = !!params.reply && tells;
  useEffect(() => { if (ask) openEcho(thing.id); }, [ask, thing.id]);
  const body = { thing, files, large: true }, player = slotFilled('thing.body', body), state = thing.state === 'live' ? null : t[thing.state];
  return (
    <Screen back title={thing.title} poster={thing.poster} right={me ? <IconButton name="more" label={t.more} on={menu} onPress={() => setMenu(!menu)} /> : null}>
      {menu ? <Glass style={{ gap: 8 }}><Slot name="thing.menu" props={{ thing, close: () => setMenu(false) }} />{mine ? <Clear title={f.edit} icon="edit" onPress={() => router.push(`/make?id=${thing.id}`)} /> : null}</Glass> : null}
      {state ? <Glass><T look="bold">{state}</T></Glass> : null}
      <View style={{ minHeight: player ? 0 : 300, alignItems: 'center', justifyContent: 'center', paddingVertical: 12 }}>
        <Veil thing={thing}>{player ? <Slot name="thing.body" props={body} only /> : near && shown ? <Look key={shown.id} file={shown} alt={thing.title} width={width - 24} max={520} points={points} point={isImage(spot) ? spot : null} onPoint={tells ? (p) => openEcho(thing.id, p) : undefined} /> : <ThingArt thing={thing} files={shown ? [shown] : files} width={width * 0.78} max={400} />}</Veil>
      </View>
      {!player && shown && pictures.length > 1 ? <Glass><Choice label={t.step} value={shown.id} options={pictures.map((x, i) => ({ id: x.id, name: x.label || t.stepN(i + 1) }))} onChange={setStep} /></Glass> : null}
      {!player && shown ? <Clear title={near ? (tells ? t.hint : t.shelf) : tells ? t.look : t.see} label={near ? t.shelf : tells ? t.look : t.see} icon={near ? 'close' : undefined} onPress={() => setNear(!near)} /> : null}
      <Glass style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}><View style={{ flex: 1 }}><Author thing={thing} /></View>{keep.can && !mine ? <IconButton name="save" label={f.save} on={keep.saved} onPress={() => { if (!keep.saved) say(f.saved); keep.run(); }} /> : null}</View>
        {thing.body ? <T look={thing.body.length > 300 ? 'body' : 'face'} size={thing.body.length > 90 && thing.body.length <= 300 ? 20 : undefined}>{thing.body}</T> : null}
        {thing.question ? <View><T look="small">{t.asks}</T><T look="lead">{thing.question}</T></View> : null}
        {mine ? <Clear title={main.title} icon={main.icon} onPress={main.run} /> : <Gel title={main.title} icon={main.icon} busy={main.busy} onPress={main.run} />}
        <TakeMark author={thing.author_id} thing={thing} /><MarkedBy thing={thing} />
        <Slot name="thing.actions" props={{ thing }} />
        {thing.how ? <View><T look="bold">{t.made}</T><T look="soft">{thing.how}</T></View> : null}
        {thing.tools ? <View><T look="bold">{t.tools}</T><T look="soft">{thing.tools}</T></View> : null}
        {from ? <Line title={from.title} text={t.from} onPress={() => router.push(`/thing/${from.id}`)} /> : null}
        {pick ? <WhyLine pick={pick} thing={thing} /> : null}
        <KinLine thing={thing} />
      </Glass>
      <Slot name="thing.sections" props={{ thing, files }} />
      {grown.length ? <><T look="title">{t.grown}</T><Tiles things={grown} /></> : null}
    </Screen>
  );
}
