import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useMe } from '../data/who';
import { useBody } from '../design/body';
import { useTheme } from '../design/theme';
import { FONT, SIZE } from '../design/tokens';
import { alpha, inkOn, mix } from '../design/worlds';
import { words } from '../i18n';
import { Slot } from '../slots';
import { Buddy, FeedThing, Icon, TapeThing } from './icons';
import { useInsets } from './insets';
import { Press } from './kit';
import { usePeople } from './people';
import { T } from './text';
import { useWorld } from './thing';

const useT = words({ uk: { index: 'Сьогодні', music: 'Музика', people: 'Люди', me: 'Я', make: 'Покласти річ' }, ru: { index: 'Сегодня', music: 'Музыка', people: 'Люди', me: 'Я', make: 'Положить вещь' } });
type Tab = 'index' | 'music' | 'people' | 'me';
const TABS: Tab[] = ['index', 'music', 'people', 'me'];

/** Нижняя панель: светлое стекло над воздухом. Места кнопок не меняются никогда, мир красит только цвет. Верх на высоте SIZE.tabs. */
export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const t = useTheme(), tr = useT(), ins = useInsets(), mine = useWorld(useMe()), route = state.routes[state.index]?.name, now: Tab = route === 'near' || route === 'talks' ? 'people' : (route as Tab), ink = inkOn(t.bar);
  const shake = [useBody(3), useBody(4), useBody(5), useBody(6)];
  const go = (tab: Tab) => {
    const last = usePeople.getState().last, name = tab !== 'people' ? tab : last === 'talks' ? 'talks' : 'near', r = state.routes.find((x) => x.name === name); if (!r) return;
    const e = emitter.emit({ type: 'tabPress', target: r.key, canPreventDefault: true }); if (now !== tab && !e.defaultPrevented) navigateToTab(r.key);
  };
  const pic = { index: <FeedThing />, music: <TapeThing />, people: <View style={{ width: 40, height: 38 }}><View style={{ position: 'absolute', right: 0, top: 0 }}><Buddy color="#9a62ff" size={26} /></View><View style={{ position: 'absolute', left: 0, bottom: 0 }}><Buddy color="#1f8dff" size={31} /></View></View>, me: <Buddy color={mine.edge} size={38} /> };
  const tab = (name: Tab) => {
    const on = now === name;
    return <View key={name} style={{ flex: 1 }}><Press accessibilityRole="tab" aria-selected={on} label={tr[name]} onPress={() => go(name)} style={{ height: 60, alignItems: 'center', justifyContent: 'center', gap: 1, borderRadius: 22, backgroundColor: on ? alpha(ink, 0.09) : undefined }}><View style={{ transform: on ? [{ translateY: -2 }, { scale: 1.06 }, { rotate: '-4deg' }] : [{ scale: 0.92 }] }}><Animated.View style={shake[TABS.indexOf(name)]}>{pic[name]}</Animated.View></View><T numberOfLines={1} color={on ? ink : alpha(ink, 0.72)} style={{ fontFamily: on ? FONT.bold : FONT.semi, fontSize: 12, lineHeight: 15 }}>{tr[name]}</T>{name === 'people' || name === 'me' ? <View pointerEvents="none" style={{ position: 'absolute', right: '20%', top: 3 }}><Slot name="tab.mark" props={{ tab: name }} /></View> : null}</Press></View>;
  };
  return (
    <View accessibilityRole="tablist" style={{ position: 'absolute', left: 10, right: 10, bottom: ins.bottom + 6, height: SIZE.tabs - 6, borderRadius: 30, paddingHorizontal: 5, backgroundColor: alpha(t.bar, t.dark ? 0.97 : 0.95), flexDirection: 'row', alignItems: 'center', boxShadow: `inset 0 0 0 1px ${t.dark ? '#ffffff26' : '#ffffff'}, inset 0 2px 1px #ffffff${t.dark ? '30' : ''}, 0 12px 28px -12px #14304a99` }}>
      {tab('index')}{tab('music')}
      <View style={{ width: 72, alignItems: 'center' }}>
        <Press label={tr.make} onPress={() => router.push('/make')} style={{ width: 62, height: 62, marginTop: -22, borderRadius: 31, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: t.plus, boxShadow: `inset 0 0 0 1px ${mix(t.plus, '#000000', 0.25)}, inset 0 -2px 5px #ffffffb0, 0 8px 18px -6px ${alpha('#000000', 0.6)}` }}><LinearGradient colors={['#ffffffc8', '#ffffff14']} style={{ position: 'absolute', left: '9%', right: '9%', top: 2, height: '46%', borderRadius: 30 }} /><Icon name="plus" size={30} color={t.onPlus} /></Press>
      </View>
      {tab('people')}{tab('me')}
    </View>
  );
}
