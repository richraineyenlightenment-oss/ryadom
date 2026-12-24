import { View } from 'react-native';
import { db } from '@/core/data/client';
import { useAct, useRow, useRows } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import { words } from '@/core/i18n';
import { Choice, Glass, Line, Rule, Screen, T, Toggle } from '@/core/ui';
import { useLess } from './Less';
import { useToday, useTopics } from './use';

const useT = words({
  uk: { title: 'Як підібрано день', rules: 'До восьми речей. Спочатку свої, потім близьке, потім щось несподіване. Друга річ від однієї людини приходить тільки після перших від усіх інших: хто робить багато, не займає більше місця. Нове приходить о шостій ранку, і додаткової порції немає.', signals: 'Рахується тільки те, що ти робиш свідомо: розмова, слід, відповідь, збережене і теми. Скільки ти дивишся і як часто заходиш, ніхто не записує.', reach: 'Чого більше', r0: 'Своїх', r1: 'Порівну', r2: 'Несподіваного', soon: 'Зміни запрацюють з наступного дня.', topics: 'Що тобі близько', less: 'Менше такого', back: 'Натисни, щоб повернути' },
  ru: { title: 'Как подобран день', rules: 'До восьми вещей. Сначала свои, потом близкое, потом что-то неожиданное. Вторая вещь от одного человека приходит только после первых от всех остальных: кто делает много, не занимает больше места. Новое приходит в шесть утра, и добавки нет.', signals: 'Считается только то, что ты делаешь осознанно: разговор, след, ответ, сохранённое и темы. Сколько ты смотришь и как часто заходишь, никто не записывает.', reach: 'Чего больше', r0: 'Своих', r1: 'Поровну', r2: 'Неожиданного', soon: 'Перемены заработают со следующего дня.', topics: 'Что тебе близко', less: 'Меньше такого', back: 'Нажми, чтобы вернуть' },
});
export function Day() {
  const t = useT(), me = useMe(), topics = useTopics(), less = useLess(); useToday();
  const taste = useRow('feed_tastes', { owner_id: me ?? undefined }).data, mine = useRows('profile_topics', { where: { profile_id: me ?? undefined } }).data ?? [], people = useRows('profiles', { where: { id: { in: less.list.flatMap((l) => l.person_id ?? []) } } }).data ?? [];
  const reach = useAct((v: string) => db.update('feed_tastes', { owner_id: me! }, { reach: Number(v) })), topic = useAct(async (id: string) => { if (mine.some((m) => m.topic_id === id)) await db.remove('profile_topics', { profile_id: me!, topic_id: id }); else await db.insert('profile_topics', { topic_id: id }); });
  return (
    <Screen back title={t.title}>
      <Glass style={{ gap: 10 }}><T>{t.rules}</T><T look="soft">{t.signals}</T></Glass>
      <Glass style={{ gap: 10 }}><T look="title">{t.reach}</T><Choice label={t.reach} value={String(taste?.reach ?? 1)} options={[{ id: '0', name: t.r0 }, { id: '1', name: t.r1 }, { id: '2', name: t.r2 }]} onChange={(v) => reach.run(v)} /><T look="small">{t.soon}</T></Glass>
      <Glass><T look="title">{t.topics}</T>{topics.list.map((x) => <Toggle key={x.id} title={x.name} value={mine.some((m) => m.topic_id === x.id)} onChange={() => topic.run(x.id)} />)}</Glass>
      {less.list.length ? <Glass><T look="title">{t.less}</T>{less.list.map((l, i) => <View key={l.id}>{i ? <Rule /> : null}<Line title={l.topic_id ? topics.name(l.topic_id) : (people.find((p) => p.id === l.person_id)?.name ?? '')} text={t.back} onPress={() => less.toggle(l.topic_id ? { topic_id: l.topic_id } : { person_id: l.person_id! })} /></View>)}</Glass> : null}
    </Screen>
  );
}
