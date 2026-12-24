// «Я»: полка, сцены своего мира и чужие следы. Чисел и уровней нет.
import { router } from 'expo-router';
import { Share, View } from 'react-native';
import { APP } from '@/core/config';
import { useProfile, useRows } from '@/core/data/query';
import { useTheme } from '@/core/design/theme';
import { words } from '@/core/i18n';
import { Slot } from '@/core/slots';
import { Buddy, Clear, Empty, Gel, Glass, IconButton, Loading, Motif, Press, Screen, T, ThingArt, useWorld } from '@/core/ui';
import { Tiles } from '@/features/feed';
import { Traces } from './Traces';

const useT = words({
  uk: { title: 'Я', settings: 'Налаштування', world: 'Мій світ', dress: 'Переодягнути', scenes: 'Сцени твого світу', scenesText: 'Кожна річ додає сцену. Гучнішим за інших вона не робить: гучність в усіх одна.', scenesOne: 'Однієї речі досить: вона розкривається вглиб, кусок за куском.', add: 'Додати річ', empty: 'Полиця поки порожня', emptyText: 'Недороблене теж можна класти.', put: 'Покласти річ', bring: 'Твого світу ще немає', bringText: 'Він збереться з однієї твоєї речі. Кривої, недоробленої, будь-якої.', go: 'Принести річ', wait: 'Річ у людей', waitText: 'Відповідь прийде сюди. Поки що можна ходити чужими світами.', see: 'Подивитися', call: 'Покликати свого', invite: (n: string, u: string) => `${n} кличе тебе у свій світ: ${u}` },
  ru: { title: 'Я', settings: 'Настройки', world: 'Мой мир', dress: 'Переодеть', scenes: 'Сцены твоего мира', scenesText: 'Каждая вещь добавляет сцену. Громче других она не делает: громкость у всех одна.', scenesOne: 'Одной вещи хватает: она раскрывается вглубь, кусок за куском.', add: 'Добавить вещь', empty: 'Полка пока пустая', emptyText: 'Недоделанное тоже можно класть.', put: 'Положить вещь', bring: 'Твоего мира ещё нет', bringText: 'Он соберётся из одной твоей вещи. Кривой, недоделанной, любой.', go: 'Принести вещь', wait: 'Вещь у людей', waitText: 'Ответ придёт сюда. Пока можно ходить по чужим мирам.', see: 'Посмотреть', call: 'Позвать своего', invite: (n: string, u: string) => `${n} зовёт тебя в свой мир: ${u}` },
});
export function Me() {
  const t = useT(), c = useTheme(), p = useProfile(), world = useWorld(p?.id), q = useRows('things', { where: { author_id: p?.id, state: 'live' }, order: [['live_at', 'desc']] }), things = q.data ?? [];
  if (!p) return <Screen title={t.title} tab><Loading /></Screen>;
  const member = p.status === 'member';
  return (
    <Screen title={t.title} tab right={<IconButton name="gear" label={t.settings} onPress={() => router.push('/settings')} />}>
      {member ? null : <Glass style={{ gap: 12 }}><T look="title">{p.status === 'applied' ? t.wait : t.bring}</T><T>{p.status === 'applied' ? t.waitText : t.bringText}</T><Gel title={p.status === 'applied' ? t.see : t.go} onPress={() => router.push(p.status === 'applied' ? '/wait' : '/bring')} /></Glass>}
      {member ? <Glass style={{ gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><Buddy color={world.edge} size={74} /><View style={{ flex: 1 }}><T look="face">{p.name}</T><T look="soft">{[world.name, p.focus].filter(Boolean).join(', ')}</T></View><Motif world={world} size={30} color={c.dark ? world.a : undefined} /></View>
        <View style={{ flexDirection: 'row', gap: 8 }}><View style={{ flex: 1 }}><Clear title={t.world} onPress={() => router.push(`/world/${p.handle}`)} /></View><View style={{ flex: 1 }}><Clear title={t.dress} icon="edit" onPress={() => router.push('/settings/world')} /></View></View>
        {APP.site ? <Clear title={t.call} icon="share" onPress={() => { void Share.share({ message: t.invite(p.name, `${APP.site}/invite/${p.handle}`) }).catch(() => {}); }} /> : null}
      </Glass> : null}
      {member && things.length ? <Glass style={{ gap: 10 }}>
        <T look="title">{t.scenes}</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{things.slice(0, 11).map((x) => <Press key={x.id} label={x.title} onPress={() => router.push(`/thing/${x.id}`)} style={{ width: 62, height: 62, overflow: 'hidden', borderRadius: Math.min(16, world.shape), backgroundColor: world.b, alignItems: 'center', justifyContent: 'center' }}><ThingArt thing={x} width={58} max={58} /></Press>)}<IconButton name="plus" size={62} label={t.add} onPress={() => router.push('/make')} /></View>
        <T look="soft">{things.length === 1 ? t.scenesOne : t.scenesText}</T>
      </Glass> : null}
      <Slot name="me.sections" props={{ profile: p }} />
      {member ? <Traces person={p.id} /> : null}
      {member ? things.length ? <Tiles things={things} /> : q.isPending ? null : <Empty title={t.empty} text={t.emptyText} action={t.put} onPress={() => router.push('/make')} /> : null}
    </Screen>
  );
}
