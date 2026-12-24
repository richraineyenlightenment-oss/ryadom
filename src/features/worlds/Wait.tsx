// Вещь отдана. Человек ждёт ответа живого человека, и ответ приходит сюда же.
import { router } from 'expo-router';
import { View } from 'react-native';
import { useRow, useRows } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import { useInfect } from '@/core/design/theme';
import { words } from '@/core/i18n';
import { Clear, Empty, Gel, Glass, Loading, Screen, T, ThingArt, useWidth, useWorld } from '@/core/ui';
import { useBringWords } from './Bring';

const useT = words({
  uk: { title: 'Твоя річ у людей', text: 'Її дивиться хтось із тих, хто робить це місце. Відповість словами, сюди й у «Що нового».', who: 'Поки чекаєш, можна ходити чужими світами. Свій уже одягнений у твої фарби.', look: 'Дивитися', world: 'Мій світ', in: 'Тебе впустили', enter: 'Увійти', again: 'Просять розказати більше', tell: 'Розказати' },
  ru: { title: 'Твоя вещь у людей', text: 'Её смотрит кто-то из тех, кто делает это место. Ответит словами, сюда и в «Что нового».', who: 'Пока ждёшь, можно ходить по чужим мирам. Свой уже одет в твои краски.', look: 'Смотреть', world: 'Мой мир', in: 'Тебя впустили', enter: 'Войти', again: 'Просят рассказать больше', tell: 'Рассказать' },
});
export function Wait() {
  const t = useT(), b = useBringWords(), me = useMe(), my = useRow('profiles', { id: me ?? undefined }, { live: true }).data, world = useWorld(me), width = useWidth();
  const things = useRows('things', { where: { author_id: me ?? undefined }, order: [['created_at', 'desc']] }), thing = things.data?.find((x) => x.state === 'entry') ?? things.data?.[0];
  const note = useRows('notices', { where: { owner_id: me ?? undefined, kind: { in: ['welcome', 'tell_more'] } }, order: [['created_at', 'desc']], limit: 1 }, { live: true }).data?.[0], by = useRow('profiles', { id: note?.from_id ?? undefined }).data;
  useInfect(my ? world : null, 1);
  if (!my || things.isPending) return <Screen><Loading /></Screen>;
  if (!thing) return <Screen back><Empty title={b.kind} text={b.rule} action={b.next} onPress={() => router.replace('/bring')} /></Screen>;
  const applied = my.status === 'applied', inside = my.status === 'member', said = applied ? null : (note?.data as { words?: string } | null)?.words;
  return (
    <Screen title={inside ? t.in : applied ? t.title : t.again}>
      <View style={{ alignItems: 'center', paddingVertical: 14 }}><ThingArt thing={thing} width={width * 0.68} max={330} /></View>
      <Glass style={{ gap: 12 }}>
        <T look="face">{thing.title}</T>
        {said ? <View><T look="small">{by ? b.by(by.name) : b.asked}</T><T look="lead">{said}</T></View> : <T>{t.text}</T>}
        {inside ? <Gel title={t.enter} onPress={() => router.replace('/')} /> : applied ? <><T look="soft">{t.who}</T><Gel title={t.look} onPress={() => router.replace('/')} /><Clear title={t.world} onPress={() => router.push(`/world/${my.handle}`)} /></> : <Gel title={t.tell} onPress={() => router.replace('/bring')} />}
      </Glass>
    </Screen>
  );
}
