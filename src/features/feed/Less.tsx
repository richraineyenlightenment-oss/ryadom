import { View } from 'react-native';
import { db } from '@/core/data/client';
import { useAct, useRow, useRows } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import { words } from '@/core/i18n';
import { Clear, T, say, type Thing } from '@/core/ui';
import { useTopics } from './use';

const useT = words({
  uk: { topic: (n: string) => `«${n}» не частіше однієї на вісім речей`, person: (n: string) => `Не приносити речі: ${n}`, undo: (n: string) => `Повернути: ${n}`, soon: 'Врахую з наступної порції', text: 'Світ автора лишиться відкритим, він про це не дізнається.' },
  ru: { topic: (n: string) => `«${n}» не чаще одной на восемь вещей`, person: (n: string) => `Не приносить вещи: ${n}`, undo: (n: string) => `Вернуть: ${n}`, soon: 'Учту со следующей порции', text: 'Мир автора останется открытым, он об этом не узнает.' },
});
export function useLess() {
  const me = useMe(), list = useRows('feed_less', { where: { owner_id: me ?? undefined } }).data ?? [];
  const act = useAct(async (what: { topic_id: string } | { person_id: string }) => { const old = list.find((l) => ('topic_id' in what ? l.topic_id === what.topic_id : l.person_id === what.person_id)); if (old) await db.remove('feed_less', { id: old.id }); else await db.insert('feed_less', what); });
  return { list, toggle: act.run, topic: (id: string) => list.some((l) => l.topic_id === id), person: (id: string) => list.some((l) => l.person_id === id) };
}
/** «Меньше такого». Уже собранная порция не меняется, следующая учтёт. */
export function LessPanel({ thing }: { thing: Thing }) {
  const t = useT(), me = useMe(), less = useLess(), topics = useTopics(), on = useRows('thing_topics', { where: { thing_id: thing.id } }).data ?? [], author = useRow('profiles', { id: thing.author_id }).data;
  if (!me || me === thing.author_id || !author) return null;
  return (
    <View style={{ gap: 8 }}>
      {topics.list.filter((x) => on.some((o) => o.topic_id === x.id)).map((x) => <Clear key={x.id} title={less.topic(x.id) ? t.undo(x.name) : t.topic(x.name)} onPress={() => { less.toggle({ topic_id: x.id }); say(t.soon); }} />)}
      <Clear title={less.person(author.id) ? t.undo(author.name) : t.person(author.name)} onPress={() => { less.toggle({ person_id: author.id }); say(t.soon); }} />
      <T look="small">{t.text}</T>
    </View>
  );
}
export function LessMenu({ thing }: { thing: Thing; close: () => void }) { return <LessPanel thing={thing} />; }
