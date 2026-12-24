import { router } from 'expo-router';
import { auth } from '@/core/data/auth';
import { useMood } from '@/core/design/theme';
import { SKINS, type SkinId } from '@/core/design/tokens';
import { LANGS, useLang, words, type Lang } from '@/core/i18n';
import { Slot } from '@/core/slots';
import { Choice, Glass, Line, Rule, Screen, T, Toggle } from '@/core/ui';

const useT = words({
  uk: { title: 'Налаштування', lang: 'Мова', skin: 'Вигляд', immune: 'Імунітет', immuneText: 'Чужий дизайн не чіпає твій екран', world: 'Твій світ', out: 'Вийти', print: 'Друк', lack: 'Лак', paper: 'Папір' },
  ru: { title: 'Настройки', lang: 'Язык', skin: 'Вид', immune: 'Иммунитет', immuneText: 'Чужой дизайн не трогает твой экран', world: 'Твой мир', out: 'Выйти', print: 'Печать', lack: 'Лак', paper: 'Бумага' },
});
export function Settings() {
  const t = useT(), { lang, setLang } = useLang(), { skin, setSkin, immune, setImmune } = useMood();
  return (
    <Screen title={t.title} back>
      <Glass style={{ gap: 14 }}>
        <T look="bold">{t.lang}</T><Choice label={t.lang} value={lang} onChange={setLang} options={(Object.keys(LANGS) as Lang[]).map((id) => ({ id, name: LANGS[id] }))} />
        <T look="bold">{t.skin}</T><Choice label={t.skin} value={skin} onChange={setSkin} options={(Object.keys(SKINS) as SkinId[]).map((id) => ({ id, name: t[id] }))} />
        <Rule /><Toggle title={t.immune} text={t.immuneText} value={immune} onChange={setImmune} />
      </Glass>
      <Glass><Line title={t.world} onPress={() => router.push('/settings/world')} /><Slot name="settings.rows" props={{}} /><Rule /><Line title={t.out} onPress={() => auth.signOut()} /></Glass>
    </Screen>
  );
}
