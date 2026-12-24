import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { db } from '@/core/data/client';
import { useAct, useRow, useRpc } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import { words } from '@/core/i18n';
import { Clear, Empty, Failed, Gel, Glass, Line, Loading, Rule, Screen, T, say } from '@/core/ui';
import type { Slots } from '@/core/slots';

const useT = words({
  uk: { title: 'Заблокувати', ask: (n: string) => `Заблокувати: ${n}?`, text: 'Ви більше не побачите робіт і повідомлень одне одного. Людина не отримає сповіщення про це.', yes: 'Заблокувати', no: 'Скасувати', done: 'Заблоковано. Змінити можна в «Я → Налаштування → Заблоковані»', gone: 'Цієї людини тут немає', back: 'Назад', list: 'Заблоковані', empty: 'Тут порожньо', emptyText: 'Заблокувати можна в меню людини або її речі.', free: 'Розблокувати', report: 'Поскаржитися', menu: 'Заблокувати автора' },
  ru: { title: 'Заблокировать', ask: (n: string) => `Заблокировать: ${n}?`, text: 'Вы больше не увидите работ и сообщений друг друга. Человек не получит уведомления об этом.', yes: 'Заблокировать', no: 'Отменить', done: 'Заблокировано. Изменить можно в «Я → Настройки → Заблокированные»', gone: 'Этого человека здесь нет', back: 'Назад', list: 'Заблокированные', empty: 'Здесь пусто', emptyText: 'Заблокировать можно в меню человека или его вещи.', free: 'Разблокировать', report: 'Пожаловаться', menu: 'Заблокировать автора' },
});
/** /block?id=… */
export function Block() {
  const { id } = useLocalSearchParams<{ id: string }>(), t = useT(), me = useMe(), q = useRow('profiles', { id }), leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const [name, setName] = useState<string | null>(null), run = useAct(async () => { setName(q.data?.name ?? ''); await db.put('blocks', { blocked_id: id, owner_id: me! }); }, () => { say(t.done); if (router.canDismiss()) router.dismissAll(); router.replace('/'); });
  if (q.isPending && !name) return <Screen title={t.title} back><Loading /></Screen>;
  if (name === null && (!q.data || id === me)) return <Screen title={t.title} back><Empty title={t.gone} action={t.back} onPress={leave} /></Screen>;
  return <Screen title={t.title} back><Glass style={{ gap: 14 }}><T look="title">{t.ask(name ?? q.data?.name ?? '')}</T><T>{t.text}</T><Gel title={t.yes} busy={run.busy} onPress={() => run.run()} /><Clear title={t.no} onPress={leave} /></Glass></Screen>;
}
export function Blocked() {
  const t = useT(), me = useMe(), q = useRpc('my_blocks', {}, { tables: ['blocks'] }), free = useAct((id: string) => db.remove('blocks', { owner_id: me!, blocked_id: id }));
  return (
    <Screen title={t.list} back>
      {q.isError ? <Failed onPress={() => q.refetch()} /> : q.isPending ? <Loading /> : !q.data.length ? <Empty title={t.empty} text={t.emptyText} /> : (
        <Glass style={{ gap: 10 }}>{q.data.map((b) => <View key={b.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><T look="lead" style={{ flex: 1 }}>{b.name}</T><Clear title={t.free} label={`${t.free}: ${b.name}`} disabled={free.busy} onPress={() => free.run(b.id)} /></View>)}</Glass>
      )}
    </Screen>
  );
}
/** Строки в меню вещи и человека. Для своего меню пустое. */
export function ThingMenu({ thing, close }: Slots['thing.menu']) {
  const t = useT(), me = useMe(); if (!me || thing.author_id === me) return null;
  return <><Line title={t.report} onPress={() => { close(); router.push(`/report?kind=thing&id=${thing.id}`); }} /><Rule /><Line title={t.menu} onPress={() => { close(); router.push(`/block?id=${thing.author_id}`); }} /></>;
}
export function PersonMenu({ profile, close }: Slots['world.menu']) {
  const t = useT(), me = useMe(); if (!me || profile.id === me) return null;
  return <><Line title={t.report} onPress={() => { close(); router.push(`/report?kind=person&id=${profile.id}`); }} /><Rule /><Line title={t.yes} onPress={() => { close(); router.push(`/block?id=${profile.id}`); }} /></>;
}
