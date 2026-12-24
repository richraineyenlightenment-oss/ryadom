import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useMe } from '../data/who';
import { useBody } from '../design/body';
import { useTheme } from '../design/theme';
import { ACID, FONT, SIZE } from '../design/tokens';
import { alpha } from '../design/worlds';
import { words } from '../i18n';
import { Buddy, FeedThing, Icon, TalkThing } from './icons';
import { useInsets } from './insets';
import { Press } from './kit';
import { T } from './text';
import { useWorld } from './thing';

const useT = words({ uk: { index: 'Сьогодні', near: 'Поруч', talks: 'Розмови', me: 'Я', make: 'Покласти річ' }, ru: { index: 'Сегодня', near: 'Рядом', talks: 'Разговоры', me: 'Я', make: 'Положить вещь' } });

/** Нижняя панель. Места кнопок не меняются никогда, мир красит только цвет. */
export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const t = useTheme(), tr = useT(), ins = useInsets(), mine = useWorld(useMe()), now = state.routes[state.index]?.name;
  const shake = [useBody(3), useBody(4), useBody(5), useBody(6)], go = (name: string) => { const r = state.routes.find((x) => x.name === name); if (!r) return; const e = emitter.emit({ type: 'tabPress', target: r.key, canPreventDefault: true }); if (now !== name && !e.defaultPrevented) navigateToTab(r.key); };
  const pic = { index: <FeedThing />, near: <View style={{ width: 40, height: 38 }}><View style={{ position: 'absolute', right: 0, top: 0 }}><Buddy color="#9a62ff" size={26} /></View><View style={{ position: 'absolute', left: 0, bottom: 0 }}><Buddy color="#1f8dff" size={31} /></View></View>, talks: <TalkThing />, me: <Buddy color={mine.edge} size={38} /> };
  const tab = (name: keyof typeof pic) => {
    const on = now === name;
    return <View key={name} style={{ flex: 1 }}><Press accessibilityRole="tab" aria-selected={on} label={tr[name]} onPress={() => go(name)} style={{ height: 70, alignItems: 'center', justifyContent: 'center', gap: 3, marginHorizontal: 1, borderRadius: 18, backgroundColor: on ? '#ffffff24' : undefined }}><View style={on ? { transform: [{ translateY: -3 }, { scale: 1.1 }, { rotate: '-4deg' }] } : null}><Animated.View style={shake[Object.keys(pic).indexOf(name)]}>{pic[name]}</Animated.View></View><T numberOfLines={1} color={on ? ACID : '#d9d5cc'} style={{ fontFamily: on ? FONT.handBold : FONT.hand, fontSize: on ? 12.5 : 13, lineHeight: 16 }}>{tr[name]}</T></Press></View>;
  };
  return (
    <View accessibilityRole="tablist" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: SIZE.tabs + ins.bottom, paddingBottom: ins.bottom, backgroundColor: t.bar, flexDirection: 'row', alignItems: 'center', boxShadow: 'inset 0 1px 0 #ffffff3d' }}>
      {tab('index')}{tab('near')}
      <View style={{ width: 78, alignItems: 'center' }}>
        <Press label={tr.make} onPress={() => router.push('/make')} style={{ width: 66, height: 66, marginTop: -28, borderRadius: 33, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: t.plus, boxShadow: `inset 0 -2px 5px #ffffffb0, 0 8px 18px -6px ${alpha('#000000', 0.7)}` }}><LinearGradient colors={['#ffffffc8', '#ffffff14']} style={{ position: 'absolute', left: '9%', right: '9%', top: 2, height: '46%', borderRadius: 30 }} /><Icon name="plus" size={30} color={t.onPlus} /></Press>
      </View>
      {tab('talks')}{tab('me')}
    </View>
  );
}
