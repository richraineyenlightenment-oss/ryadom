// «Я». Экран как вход, только слово это твоё имя, и вылетают из него твои вещи. Полка и сохранённое лежат за кнопками. Чисел и уровней нет.
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useMemo } from 'react';
import { Share, View } from 'react-native';
import { APP } from '@/core/config';
import { useProfile, useRows } from '@/core/data/query';
import { SIZE } from '@/core/design/tokens';
import { words } from '@/core/i18n';
import { Slot } from '@/core/slots';
import { Clear, Empty, Gel, Loading, Press, Screen, T, useWorld } from '@/core/ui';
import { Tiles } from '@/features/feed';
import { Stage } from './Stage';
import { Traces } from './Traces';

const useT = words({
  uk: { mine: 'Мої роботи', kept: 'Збережене', news: 'Що нового', world: 'Подивитися мій світ', me: 'Я', back: 'Назад', empty: 'Полиця поки порожня', emptyText: 'Недороблене теж можна класти.', put: 'Покласти річ', bringText: 'Твій світ збереться з однієї речі.\nКривої, недоробленої, будь-якої.', go: 'Принести річ', waitText: 'Річ у людей, відповідь прийде сюди.\nПоки можна ходити чужими світами.', see: 'Подивитися', call: 'Покликати свого', invite: (n: string, u: string) => `${n} кличе тебе у свій світ: ${u}` },
  ru: { mine: 'Мои работы', kept: 'Сохранённое', news: 'Что нового', world: 'Посмотреть мой мир', me: 'Я', back: 'Назад', empty: 'Полка пока пустая', emptyText: 'Недоделанное тоже можно класть.', put: 'Положить вещь', bringText: 'Твой мир соберётся из одной вещи.\nКривой, недоделанной, любой.', go: 'Принести вещь', waitText: 'Вещь у людей, ответ придёт сюда.\nПока можно ходить по чужим мирам.', see: 'Посмотреть', call: 'Позвать своего', invite: (n: string, u: string) => `${n} зовёт тебя в свой мир: ${u}` },
});
export function Me() { const { part } = useLocalSearchParams<{ part?: string }>(); return part === 'mine' || part === 'kept' ? <Part part={part} /> : <Face />; }

function Face() {
  const t = useT(), p = useProfile(), world = useWorld(p?.id), things = useRows('things', { where: { author_id: p?.id, state: 'live' }, order: [['live_at', 'desc']], limit: 12 }).data, member = p?.status === 'member', applied = p?.status === 'applied';
  const word = member ? p.name.split(' ')[0].slice(0, 12) : t.me, line = member ? [world.name, p.focus].filter(Boolean).join(', ') : applied ? t.waitText : t.bringText, scenes = useMemo(() => [{ word, line, kind: 'all' as const }], [word, line]);
  if (!p) return <Screen tab><Loading /></Screen>;
  return (
    <View testID="me" style={{ flex: 1 }}>
      <Stage key={word} scenes={scenes} rule="still" own={member ? things : undefined} under={SIZE.tabs}>
        {member ? <Gel title={t.mine} onPress={() => router.navigate('/me?part=mine' as Href)} /> : <Gel title={applied ? t.see : t.go} onPress={() => router.push(applied ? '/wait' : '/bring')} />}
        <View style={{ flexDirection: 'row', gap: 9 }}>
          <View style={{ flex: 1 }}><Clear title={t.kept} onPress={() => router.navigate('/me?part=kept' as Href)} /></View>
          <View style={{ flex: 1 }}><Clear title={t.news} onPress={() => router.push('/news')} /><View pointerEvents="none" style={{ position: 'absolute', right: 10, top: 10 }}><Slot name="tab.mark" props={{ tab: 'me' }} /></View></View>
        </View>
        {member ? <Press label={t.world} onPress={() => router.push(`/world/${p.handle}`)} style={{ minHeight: 40, alignItems: 'center', justifyContent: 'center' }}><T look="bold" size={15} style={{ textDecorationLine: 'underline' }}>{t.world}</T></Press> : null}
      </Stage>
    </View>
  );
}
function Part({ part }: { part: 'mine' | 'kept' }) {
  const t = useT(), p = useProfile(), q = useRows('things', { where: { author_id: p?.id, state: 'live' }, order: [['live_at', 'desc']] }), things = q.data ?? []; if (!p) return <Screen tab><Loading /></Screen>;
  return (
    <Screen title={t[part]} tab up={{ go: '/me', name: t.me }}>
      <Slot name="me.sections" props={{ profile: p, part }} />
      {part === 'mine' ? <>
        {things.length ? <Tiles things={things} /> : q.isPending ? null : <Empty title={t.empty} text={t.emptyText} action={t.put} onPress={() => router.push('/make')} />}
        <Traces person={p.id} />
        {APP.site ? <Clear title={t.call} icon="share" onPress={() => { void Share.share({ message: t.invite(p.name, `${APP.site}/invite/${p.handle}`) }).catch(() => {}); }} /> : null}
      </> : null}
    </Screen>
  );
}
