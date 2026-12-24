// Три соседа ленты: Подписки, Новые имена, По вайбу. Обычные экраны, к виду главного экрана не привязаны.
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useRows, useRpc } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import { useTheme } from '@/core/design/theme';
import { SIZE } from '@/core/design/tokens';
import { words } from '@/core/i18n';
import { Clear, Empty, Failed, Glass, Loading, Press, Screen, T } from '@/core/ui';
import { useTies } from '@/features/ties';
import { Tiles } from './Tile';
import { TONES, type Tone } from './tone';
import { useTopics } from './use';

const useT = words({
  uk: {
    follow: 'Підписки', fresh: 'Нові імена', vibe: 'За вайбом',
    noFollow: 'Підписок поки немає', noFollowText: 'Під річчю або у світі автора є кнопка «Надихає мене». Після неї нове від автора приходить сюди.', noWorks: 'Тут поки порожньо', noWorksText: 'Ті, хто тебе надихає, ще нічого не виклали.', people: 'Люди',
    freshText: 'Автори, у яких поки одна або дві речі. По останній від кожного.', noFresh: 'Нових імен зараз немає',
    colour: 'Колір', topic: 'Про що', honest: 'Підбираю за кольором картинки й темами, які назвав автор. Настрій, музику та сенс я не розумію. Річ без картинки знайдеться тільки за темою.', start: 'Обери колір, тему або те й інше', none: 'Такого поки немає', noneText: 'Спробуй прибрати щось одне.',
    red: 'Червоний', orange: 'Помаранчевий', yellow: 'Жовтий', green: 'Зелений', blue: 'Синій', violet: 'Фіолетовий', pink: 'Рожевий', brown: 'Коричневий', light: 'Світлий', dark: 'Темний',
  },
  ru: {
    follow: 'Подписки', fresh: 'Новые имена', vibe: 'По вайбу',
    noFollow: 'Подписок пока нет', noFollowText: 'Под вещью или в мире автора есть кнопка «Вдохновляет меня». После неё новое от автора приходит сюда.', noWorks: 'Здесь пока пусто', noWorksText: 'Те, кто тебя вдохновляет, ещё ничего не выложили.', people: 'Люди',
    freshText: 'Авторы, у которых пока одна или две вещи. По последней от каждого.', noFresh: 'Новых имён сейчас нет',
    colour: 'Цвет', topic: 'О чём', honest: 'Подбираю по цвету картинки и темам, которые назвал автор. Настроение, музыку и смысл я не понимаю. Вещь без картинки найдётся только по теме.', start: 'Выбери цвет, тему или то и другое', none: 'Такого пока нет', noneText: 'Попробуй убрать что-то одно.',
    red: 'Красный', orange: 'Оранжевый', yellow: 'Жёлтый', green: 'Зелёный', blue: 'Синий', violet: 'Фиолетовый', pink: 'Розовый', brown: 'Коричневый', light: 'Светлый', dark: 'Тёмный',
  },
});

/** Ряд входов над лентой. Уйдёт, когда разделы будут на карте. */
export function Sections() {
  const t = useT(), me = useMe(); if (!me) return null;
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}><Clear title={t.follow} onPress={() => router.push('/follow')} /><Clear title={t.fresh} onPress={() => router.push('/fresh')} /><Clear title={t.vibe} onPress={() => router.push('/vibe')} /></View>;
}
/** Вещи в том порядке, в каком их назвал сервер. */
function Found({ ids, none, text }: { ids: string[]; none: string; text?: string }) {
  const q = useRows('things', { where: { id: { in: ids }, state: 'live' } }, { enabled: ids.length > 0 });
  if (!ids.length) return <Empty title={none} text={text} />; if (q.isError && !q.data) return <Failed onPress={() => q.refetch()} />; if (!q.data) return <Loading />;
  return <Tiles things={ids.flatMap((id) => q.data.find((x) => x.id === id) ?? [])} />;
}
export function FollowPage() {
  const t = useT(), ties = useTies(), who = (ties.data ?? []).filter((x) => x.inspires || x.learn).map((x) => x.person);
  const q = useRows('things', { where: { author_id: { in: who }, state: 'live' }, order: [['live_at', 'desc']], limit: 120 }, { enabled: who.length > 0 });
  return (
    <Screen back title={t.follow} right={<Clear title={t.people} onPress={() => router.push('/people')} />}>
      {ties.isError || q.isError ? <Failed onPress={() => { void ties.refetch(); void q.refetch(); }} /> : ties.isLoading || (who.length && q.isPending) ? <Loading /> : !who.length ? <Empty title={t.noFollow} text={t.noFollowText} action={t.fresh} onPress={() => router.push('/fresh')} /> : q.data?.length ? <Tiles things={q.data} /> : <Empty title={t.noWorks} text={t.noWorksText} />}
    </Screen>
  );
}
export function FreshPage() {
  const t = useT(), q = useRpc('fresh_names', {}, { tables: ['things', 'blocks', 'feed_less'] });
  return <Screen back title={t.fresh}><T look="soft">{t.freshText}</T>{q.isError ? <Failed onPress={() => q.refetch()} /> : q.data ? <Found ids={q.data} none={t.noFresh} /> : <Loading />}</Screen>;
}
export function VibePage() {
  const t = useT(), c = useTheme(), topics = useTopics(), [tone, setTone] = useState<Tone | null>(null), [on, setOn] = useState<string[]>([]), asked = !!tone || on.length > 0;
  const q = useRpc('vibe', { tone, topics: on }, { enabled: asked, tables: ['things', 'thing_topics', 'blocks', 'feed_less'] });
  return (
    <Screen back title={t.vibe}>
      <Glass style={{ gap: 12 }}>
        <T look="bold">{t.colour}</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{(Object.keys(TONES) as Tone[]).map((x) => <Press key={x} label={t[x]} aria-pressed={tone === x} onPress={() => setTone(tone === x ? null : x)} style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: TONES[x], borderWidth: tone === x ? 4 : 1, borderColor: tone === x ? c.ink : c.line }} />)}</View>
        <T look="bold">{t.topic}</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{topics.list.map((x) => { const yes = on.includes(x.id); return <Press key={x.id} label={x.name} aria-pressed={yes} onPress={() => setOn(yes ? on.filter((y) => y !== x.id) : [...on, x.id])} style={{ minHeight: SIZE.tap, justifyContent: 'center', paddingHorizontal: 16, borderRadius: Math.min(23, c.radius), backgroundColor: yes ? c.chip : c.field, borderWidth: 1, borderColor: yes ? c.chip : c.line }}><T look="bold" color={yes ? c.on : undefined}>{x.name}</T></Press>; })}</View>
        <T look="small">{t.honest}</T>
      </Glass>
      {!asked ? <T look="soft">{t.start}</T> : q.isError ? <Failed onPress={() => q.refetch()} /> : q.data ? <Found ids={q.data} none={t.none} text={t.noneText} /> : <Loading />}
    </Screen>
  );
}
