// Раздел, который ещё строится. Новичок видит, что здесь будет, и не попадает в пустоту.
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useTheme } from '@/core/design/theme';
import { useLang, words } from '@/core/i18n';
import { placeOf } from '@/core/places';
import { Alive, Clear, Glass, Screen, T, useTurns, useWidth } from '@/core/ui';
import { lines, suitsOf, upper } from './looks';

const useT = words({ uk: { soon: 'Цей розділ ще будується. Тут поки нічого не можна натиснути.', back: 'Назад у' }, ru: { soon: 'Этот раздел ещё строится. Здесь пока ничего нельзя нажать.', back: 'Назад в' } });
export function PlacePage() {
  const t = useT(), c = useTheme(), lang = useLang((s) => s.lang), hit = placeOf(useLocalSearchParams<{ id: string }>().id), w = useWidth() - 32, turns = useTurns(1, !c.calm, 2400); if (!hit) return <Redirect href="/" />;
  const { way, place } = hit;
  return (
    <Screen back>
      {lines(place[lang][0]).map((s) => <Alive key={s} text={s} w={w} h={92} suits={suitsOf(way.id, upper(place[lang][0]))} turn={turns[0]} seed={3} />)}
      <Glass style={{ gap: 10 }}><T look="title">{place[lang][1]}</T><T>{t.soon}</T></Glass>
      <Clear title={`${t.back} «${way[lang]}»`} onPress={() => router.navigate(`/to/${way.id}`)} />
    </Screen>
  );
}
