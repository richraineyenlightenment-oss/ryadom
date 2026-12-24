// Следы: что в мире взято у других и у кого живёт взятое отсюда. Только имена, без счёта: след не лайк.
import { router } from 'expo-router';
import { View } from 'react-native';
import { db } from '@/core/data/client';
import { useAct, useRows } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import { words } from '@/core/i18n';
import { Buddy, Clear, Glass, Line, Rule, T, useWorld } from '@/core/ui';

const useT = words({
  uk: { taken: 'Сліди, які тут живуть', mine: 'Сліди, які ти взяв чи взяла', color: 'Фарба', font: 'Літери', tex: 'Фактура', shape: 'Форма', back: 'Повернути своє', gone: 'Слідів поки немає. Чужий дизайн минає разом із річчю, а слід лишається, лише якщо взяти його самому чи самій.', lives: (n: string) => `Слід звідси живе в: ${n}` },
  ru: { taken: 'Следы, которые здесь живут', mine: 'Следы, которые у тебя живут', color: 'Краска', font: 'Буквы', tex: 'Фактура', shape: 'Форма', back: 'Вернуть своё', gone: 'Следов пока нет. Чужой дизайн проходит вместе с вещью, а след остаётся, только если взять его специально.', lives: (n: string) => `След отсюда живёт у: ${n}` },
});
export function Traces({ person }: { person: string }) {
  const t = useT(), me = useMe(), mine = me === person, had = useRows('marks', { where: { owner_id: person } }).data ?? [], gave = useRows('marks', { where: { from_id: person } }).data ?? [], ids = [...new Set([...had.map((m) => m.from_id), ...gave.map((m) => m.owner_id)])];
  const people = useRows('profiles', { where: { id: { in: ids } } }, { enabled: ids.length > 0 }).data ?? [], who = (id: string) => people.find((p) => p.id === id), drop = useAct((part: string) => db.remove('marks', { owner_id: me!, part: part as never })), names = [...new Set(gave.flatMap((m) => who(m.owner_id)?.name ?? []))];
  if (!mine && !had.length && !names.length) return null;
  return (
    <Glass style={{ gap: 8 }}>
      {mine || had.length ? <T look="title">{mine ? t.mine : t.taken}</T> : null}
      {mine && !had.length ? <T look="soft">{t.gone}</T> : null}
      {had.map((m, i) => { const p = who(m.from_id), part = t[m.part as 'color']; return p ? <View key={m.part}>{i ? <Rule /> : null}<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><View style={{ flex: 1 }}><Line title={part} text={p.name} left={<Face id={p.id} />} right={<></>} onPress={() => router.push(`/world/${p.handle}`)} /></View>{mine ? <Clear title={t.back} label={`${t.back}: ${part}`} disabled={drop.busy} onPress={() => drop.run(m.part)} /> : null}</View></View> : null; })}
      {names.length ? <T look="soft">{t.lives(names.join(', '))}</T> : null}
    </Glass>
  );
}
function Face({ id }: { id: string }) { return <Buddy color={useWorld(id).edge} size={40} />; }
