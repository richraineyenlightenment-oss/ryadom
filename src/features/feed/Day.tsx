import { View } from 'react-native';
import { db } from '@/core/data/client';
import { useAct, useRow, useRows } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import { words } from '@/core/i18n';
import { Choice, Glass, Line, Rule, Screen, T, Toggle } from '@/core/ui';
import { useLess } from './Less';
import { useTopics } from './use';

const useT = words({
  uk: { title: 'Як підібрано стрічку', rules: 'Речі чергуються: свої, нове, те, що набирає, визнане людьми, близьке за темою і щось несподіване. Нова річ іде вперед, доки її не побачать двадцять незнайомих людей. Друга річ від однієї людини приходить тільки після перших від усіх інших.', stage: 'Звідки «набирає» і «визнано»', stageText: 'Тільки від людей. Рахується частка: скількох зачепило з тих, кому річ принесла стрічка. Новачків порівнюємо з новачками. Підписники й незнайомі рахуються окремо й порівну, друзі та команда не рахуються. Число бачать тільки автори речі. ШІ нічого не оцінює.', signals: 'Рахується тільки те, що ти робиш свідомо: звʼязок, розмова, слід, відповідь, збережене, «Зачепило» і теми. Памʼятаємо, до якої речі ти догорнув, щоб решта прийшла знову. Скільки ти дивишся і як часто заходиш, ніхто не записує.', reach: 'Чого більше', r0: 'Своїх', r1: 'Порівну', r2: 'Несподіваного', soon: 'Зміни запрацюють з наступної порції.', topics: 'Що тобі близько', less: 'Менше такого', back: 'Натисни, щоб повернути' },
  ru: { title: 'Как подобрана лента', rules: 'Вещи чередуются: свои, новое, то, что набирает, признанное людьми, близкое по теме и что-то неожиданное. Новая вещь идёт вперёд, пока её не увидят двадцать незнакомых людей. Вторая вещь от одного человека приходит только после первых от всех остальных.', stage: 'Откуда «набирает» и «признано»', stageText: 'Только от людей. Считается доля: скольких зацепило из тех, кому вещь принесла лента. Новичков сравниваем с новичками. Подписчики и незнакомые считаются отдельно и поровну, друзья и команда не считаются. Число видят только авторы вещи. ИИ ничего не оценивает.', signals: 'Считается только то, что ты делаешь осознанно: связь, разговор, след, ответ, сохранённое, «Зацепило» и темы. Помним, до какой вещи ты дошёл, чтобы остальные пришли снова. Сколько ты смотришь и как часто заходишь, никто не записывает.', reach: 'Чего больше', r0: 'Своих', r1: 'Поровну', r2: 'Неожиданного', soon: 'Перемены заработают со следующей порции.', topics: 'Что тебе близко', less: 'Меньше такого', back: 'Нажми, чтобы вернуть' },
});
export function Day() {
  const t = useT(), me = useMe(), topics = useTopics(), less = useLess();
  const taste = useRow('feed_tastes', { owner_id: me ?? undefined }).data, mine = useRows('profile_topics', { where: { profile_id: me ?? undefined } }).data ?? [], people = useRows('profiles', { where: { id: { in: less.list.flatMap((l) => l.person_id ?? []) } } }).data ?? [];
  const reach = useAct((v: string) => db.update('feed_tastes', { owner_id: me! }, { reach: Number(v) })), topic = useAct(async (id: string) => { if (mine.some((m) => m.topic_id === id)) await db.remove('profile_topics', { profile_id: me!, topic_id: id }); else await db.insert('profile_topics', { topic_id: id }); });
  return (
    <Screen back title={t.title}>
      <Glass style={{ gap: 10 }}><T>{t.rules}</T><T look="soft">{t.signals}</T></Glass>
      <Glass style={{ gap: 10 }}><T look="title">{t.stage}</T><T>{t.stageText}</T></Glass>
      <Glass style={{ gap: 10 }}><T look="title">{t.reach}</T><Choice label={t.reach} value={String(taste?.reach ?? 1)} options={[{ id: '0', name: t.r0 }, { id: '1', name: t.r1 }, { id: '2', name: t.r2 }]} onChange={(v) => reach.run(v)} /><T look="small">{t.soon}</T></Glass>
      <Glass><T look="title">{t.topics}</T>{topics.list.map((x) => <Toggle key={x.id} title={x.name} value={mine.some((m) => m.topic_id === x.id)} onChange={() => topic.run(x.id)} />)}</Glass>
      {less.list.length ? <Glass><T look="title">{t.less}</T>{less.list.map((l, i) => <View key={l.id}>{i ? <Rule /> : null}<Line title={l.topic_id ? topics.name(l.topic_id) : (people.find((p) => p.id === l.person_id)?.name ?? '')} text={t.back} onPress={() => less.toggle(l.topic_id ? { topic_id: l.topic_id } : { person_id: l.person_id! })} /></View>)}</Glass> : null}
    </Screen>
  );
}
