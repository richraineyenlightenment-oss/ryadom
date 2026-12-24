// Раздел, который ещё строится. Новичок видит, что здесь будет, и не попадает в пустоту.
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useLang, words } from '@/core/i18n';
import { placeOf } from '@/core/places';
import { Clear, Glass, Screen, T } from '@/core/ui';

const useT = words({ uk: { soon: 'Цей розділ ще будується. Тут поки нічого не можна натиснути.', back: 'Назад у' }, ru: { soon: 'Этот раздел ещё строится. Здесь пока ничего нельзя нажать.', back: 'Назад в' } });
export function PlacePage() {
  const t = useT(), lang = useLang((s) => s.lang), hit = placeOf(useLocalSearchParams<{ id: string }>().id); if (!hit) return <Redirect href="/" />;
  const { way, place } = hit;
  return (
    <Screen back title={place[lang][0]}>
      <Glass style={{ gap: 10 }}><T look="title">{place[lang][1]}</T><T>{t.soon}</T></Glass>
      <Clear title={`${t.back} «${way[lang]}»`} onPress={() => router.navigate(`/to/${way.id}`)} />
    </Screen>
  );
}
