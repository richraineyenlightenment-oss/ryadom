import { router, usePathname, type Href } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { View } from 'react-native';
import { useTheme } from '../design/theme';
import { FONT, SIZE } from '../design/tokens';
import { useLang, words } from '../i18n';
import { CENTER_NAME, wayAt } from '../places';
import { Slot } from '../slots';
import { Icon, type IconName } from './icons';
import { useInsets } from './insets';
import { CKey } from './key';
import { Press } from './kit';
import { T } from './text';

const useT = words({ uk: { home: 'Головний', homeLong: 'На головний' }, ru: { home: 'Главный', homeLong: 'На главный' } });
/** Нижняя панель: слева шаг вверх, посередине C с картой, справа ты. На главном панели нет, всё нужное стоит на нём словами. */
export function TabBar(_: BottomTabBarProps) {
  const t = useTheme(), tr = useT(), lang = useLang((s) => s.lang), ins = useInsets(), path = usePathname(), way = wayAt(path), mine = path === '/to/center';
  if (path === '/') return null;
  const item = (icon: IconName, name: string, label: string, onPress: () => void, on = false, mark = false) => (
    <View style={{ flex: 1 }}><Press accessibilityRole="tab" aria-selected={on} label={label} onPress={onPress} style={{ height: SIZE.tabs - 8, alignItems: 'center', justifyContent: 'center', gap: 3 }}>
      <View><Icon name={icon} size={25} color={t.ink} />{mark ? <View pointerEvents="none" style={{ position: 'absolute', right: -9, top: -3 }}><Slot name="tab.mark" props={{ tab: 'me' }} /></View> : null}</View><T numberOfLines={1} style={{ fontFamily: on ? FONT.bold : FONT.semi, fontSize: 12, lineHeight: 15 }}>{name}</T>
    </Press></View>
  );
  return (
    <View accessibilityRole="tablist" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: SIZE.tabs + ins.bottom, paddingBottom: ins.bottom, paddingHorizontal: 6, backgroundColor: t.bar, flexDirection: 'row', alignItems: 'center' }}>
      {way ? item('up', way[lang], way[lang], () => router.navigate(`/to/${way.id}` as Href)) : item('up', tr.home, tr.homeLong, () => router.navigate('/'))}
      <CKey on />
      {item('me', CENTER_NAME[lang], CENTER_NAME[lang], () => router.navigate('/to/center' as Href), mine, true)}
    </View>
  );
}
