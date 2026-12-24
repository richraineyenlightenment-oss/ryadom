// «Что здесь можно»: все места приложения одним списком, по делам, а не по устройству. Сюда же ведут все подсказки.
import { router } from 'expo-router';
import { type ReactNode } from 'react';
import { View } from 'react-native';
import { useMood } from '@/core/design/theme';
import { useLang, words } from '@/core/i18n';
import { Buddy, Clear, FeedThing, Glass, Line, Rule, Screen, T, TalkThing, TapeThing, say, useWorld } from '@/core/ui';
import { useMe } from '@/core/data/who';
import { useSeen, useSteps } from './Guide';
import type { Room } from './steps';

const useT = words({
  uk: { title: 'Що тут можна', look: 'Дивитися', hear: 'Слухати', people: 'Бути з людьми', make: 'Показати своє', mine: 'Налаштувати під себе', worlds: 'Зайти у світ автора', again: 'Провести мене ще раз', started: 'Підказки знову внизу' },
  ru: { title: 'Что здесь можно', look: 'Смотреть', hear: 'Слушать', people: 'Быть с людьми', make: 'Показать своё', mine: 'Настроить под себя', worlds: 'Зайти в мир автора', again: 'Провести меня ещё раз', started: 'Подсказки снова внизу' },
});
const ROOMS: Room[] = ['look', 'hear', 'people', 'make', 'worlds', 'mine'];
export function Places() {
  const t = useT(), lang = useLang((s) => s.lang), steps = useSteps(), again = useSeen((s) => s.again), setTips = useMood((s) => s.setTips), mine = useWorld(useMe());
  const art: Partial<Record<Room, ReactNode>> = { look: <FeedThing size={34} />, hear: <TapeThing size={34} />, people: <TalkThing size={34} />, mine: <Buddy color={mine.edge} size={34} /> };
  return (
    <Screen back title={t.title}>
      {ROOMS.map((room) => { const list = steps.filter((s) => s.in === room); return list.length ? <Glass key={room} style={{ gap: 2 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40 }}>{art[room]}<T look="title">{t[room]}</T></View>{list.map((s, i) => <View key={s.id}>{i ? <Rule /> : null}<Line title={s[lang][0]} text={s[lang][1]} onPress={() => router.push(s.go as never)} /></View>)}</Glass> : null; })}
      <Clear title={t.again} onPress={() => { again(); setTips(true); say(t.started); router.navigate('/feed'); }} />
    </Screen>
  );
}
