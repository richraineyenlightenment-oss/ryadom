import { router, usePathname, type Href } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { View } from 'react-native';
import { useTheme } from '../design/theme';
import { FONT, SIZE } from '../design/tokens';
import { useLang, words } from '../i18n';
import { wayAt } from '../places';
import { Slot } from '../slots';
import { ALL, Alive, useTurns } from './alive';
import { bar } from './bar';
import { Icon, type IconName } from './icons';
import { useInsets } from './insets';
import { Press } from './kit';
import { T } from './text';

const useT = words({
  uk: { home: 'На головний', make: 'Покласти', makeLong: 'Покласти річ', me: 'Я', map: 'Карта', turn: 'Поворот', theme: 'тема', color: 'колір', sound: 'звук', author: 'автор' },
  ru: { home: 'На главный', make: 'Положить', makeLong: 'Положить вещь', me: 'Я', map: 'Карта', turn: 'Поворот', theme: 'тема', color: 'цвет', sound: 'звук', author: 'автор' },
});
/** Нижняя панель. Середина всегда C и всегда ведёт на главный, слева шаг вверх, справа ты и карта. На главном C стоит в самом названии, поэтому здесь её нет. */
export function TabBar(_: BottomTabBarProps) {
  const t = useTheme(), tr = useT(), lang = useLang((s) => s.lang), ins = useInsets(), path = usePathname(), home = path === '/', way = wayAt(path), lens = bar.useLens(), turns = useTurns(1, !home && !t.calm, 5200);
  const item = (id: string, icon: IconName, name: string, label: string, onPress: () => void, on = false, mark?: 'me' | 'people') => (
    <View key={id} style={{ flex: 1 }}><Press accessibilityRole="tab" aria-selected={on} label={label} onPress={onPress} style={{ height: SIZE.tabs - 8, alignItems: 'center', justifyContent: 'center', gap: 3 }}>
      <Icon name={icon} size={25} color={t.ink} /><T numberOfLines={1} style={{ fontFamily: on ? FONT.bold : FONT.semi, fontSize: 12, lineHeight: 15 }}>{name}</T>
      {mark ? <View pointerEvents="none" style={{ position: 'absolute', right: '24%', top: 8 }}><Slot name="tab.mark" props={{ tab: mark }} /></View> : null}
    </Press></View>
  );
  const put = item('make', 'plus', tr.make, tr.makeLong, () => router.push('/make')), map = item('map', 'map', tr.map, tr.map, () => bar.map());
  return (
    <View accessibilityRole="tablist" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: SIZE.tabs + ins.bottom, paddingBottom: ins.bottom, paddingHorizontal: 6, backgroundColor: t.bar, flexDirection: 'row', alignItems: 'center' }}>
      {home ? <>{put}{item('me', 'me', tr.me, tr.me, () => router.navigate('/to/center' as Href), false, 'me')}{map}</> : <>
        {way ? item('up', 'up', way[lang], way[lang], () => router.navigate(`/to/${way.id}` as Href)) : item('turn', 'turn', tr.turn, `${tr.turn}: ${tr[lens]}`, () => bar.turn())}{put}
        <View style={{ width: 70, alignItems: 'center' }}><Press label={tr.home} onPress={() => router.navigate('/')} style={{ width: 66, height: SIZE.tabs - 6, alignItems: 'center', justifyContent: 'center' }}><Alive text="C" w={42} h={46} suits={ALL} turn={turns[0]} seed={4} /></Press></View>
        {item('me', 'me', tr.me, tr.me, () => router.navigate('/to/center' as Href), path === '/to/center' || path === '/me', 'me')}{map}
      </>}
    </View>
  );
}
