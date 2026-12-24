import { router, usePathname } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { View } from 'react-native';
import { useTheme } from '../design/theme';
import { FONT, SIZE } from '../design/tokens';
import { useLang, words } from '../i18n';
import { CENTER_NAME } from '../places';
import { Slot } from '../slots';
import { Icon } from './icons';
import { useInsets } from './insets';
import { CKey } from './key';
import { Press } from './kit';
import { T } from './text';

const useT = words({ uk: { settings: 'Налаштування' }, ru: { settings: 'Настройки' } });
/** «Я» и «Настройки». Стоят по бокам от C везде: на панели, на карте и в углах главного. Других входов у них нет. */
export function SideKey({ id, on = false, go }: { id: 'me' | 'settings'; on?: boolean; go?: () => void }) {
  const t = useTheme(), tr = useT(), lang = useLang((s) => s.lang), me = id === 'me', name = me ? CENTER_NAME[lang] : tr.settings;
  return (
    <Press accessibilityRole="tab" aria-selected={on} label={name} onPress={go ?? (() => (me ? router.navigate('/me') : router.push('/settings')))} style={{ minWidth: 64, height: SIZE.tabs - 8, alignItems: 'center', justifyContent: 'center', gap: 3 }}>
      <View><Icon name={me ? 'me' : 'gear'} size={25} color={t.ink} />{me ? <View pointerEvents="none" style={{ position: 'absolute', right: -9, top: -3 }}><Slot name="tab.mark" props={{ tab: 'me' }} /></View> : null}</View><T numberOfLines={1} style={{ fontFamily: on ? FONT.bold : FONT.semi, fontSize: 12, lineHeight: 15 }}>{name}</T>
    </Press>
  );
}
/** Нижняя панель: ты, C с картой и настройки. На главном панели нет. */
export function TabBar(_: BottomTabBarProps) {
  const t = useTheme(), ins = useInsets(), path = usePathname(); if (path === '/') return null;
  return (
    <View accessibilityRole="tablist" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: SIZE.tabs + ins.bottom, paddingBottom: ins.bottom, paddingHorizontal: 6, backgroundColor: t.bar, flexDirection: 'row', alignItems: 'center' }}>
      <View style={{ flex: 1 }}><SideKey id="me" on={path === '/me'} /></View><CKey on /><View style={{ flex: 1 }}><SideKey id="settings" /></View>
    </View>
  );
}
