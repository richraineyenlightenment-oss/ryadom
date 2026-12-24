// Карта: всё приложение на одном экране, два уровня сразу. Можно нажать, а можно вести пальцем и отпустить над нужным местом.
import { router, type Href } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, type HostInstance } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useTheme } from '@/core/design/theme';
import { SIZE } from '@/core/design/tokens';
import { useLang, words } from '@/core/i18n';
import { CENTER, CENTER_NAME, WAYS, hrefOf, type Place } from '@/core/places';
import { ALL, Alive, IconButton, Press, T, useInsets, useTurns, useWidth, type Suit } from '@/core/ui';
import { TINT, suitsOf, upper } from './looks';
import { useHub } from './state';

const useT = words({ uk: { title: 'Карта', shut: 'Закрити карту' }, ru: { title: 'Карта', shut: 'Закрыть карту' } });
export function MapLayer() { return useHub((s) => s.map) ? <Sheet /> : null; }
function Sheet() {
  const c = useTheme(), t = useT(), lang = useLang((s) => s.lang), ins = useInsets(), W = useWidth(), turns = useTurns(5, !c.calm, 1900), spots = useRef(new Map<string, { go: string; v: HostInstance | null }>()), [aim, setAim] = useState<string | null>(null), start = useRef({ x: 0, y: 0 });
  const shut = () => useHub.setState({ map: false }), to = (go: string) => { shut(); router.navigate(go as Href); };
  // Палец ведут по карте: ищем, над чем он сейчас.
  const find = (x: number, y: number) => { for (const [id, { v }] of spots.current) v?.measureInWindow((a, b, w, h) => { if (x >= a && x <= a + w && y >= b && y <= b + h) setAim(id); }); };
  const group = (id: string, name: string, word: string, suits: Suit[], tint: string, go: string, places: Place[], i: number) => (
    <View key={id} style={{ gap: 6 }}>
      <Press label={name} onPress={() => to(go)} style={{ alignSelf: 'flex-start' }}><Alive text={word} w={Math.min(W - 40, 27 * word.length)} h={40} suits={suits} turn={turns[i]} seed={i * 3 + 2} /></Press>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 6, rowGap: 6 }}>{places.map((p) => <View key={p.id} ref={(v) => { spots.current.set(p.id, { go: hrefOf(p), v }); }} collapsable={false}><Press label={`${p[lang][0]}. ${p[lang][1]}`} onPress={() => to(hrefOf(p))} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 13, borderRadius: 6, borderWidth: 1.5, borderColor: aim === p.id ? tint : c.line, backgroundColor: aim === p.id ? tint : c.back }}><T look="bold" size={16} color={aim === p.id ? '#0b0b0c' : c.ink}>{p[lang][0]}</T></Press></View>)}</View>
    </View>
  );
  return (
    <Animated.View testID="map" accessibilityViewIsModal entering={c.calm ? undefined : FadeIn.duration(160)} exiting={c.calm ? undefined : FadeOut.duration(140)} style={[StyleSheet.absoluteFill, { zIndex: 40, backgroundColor: c.back }]}
      onMoveShouldSetResponder={(e) => Math.abs(e.nativeEvent.pageX - start.current.x) > 14} onTouchStart={(e) => { start.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY }; }} onResponderMove={(e) => find(e.nativeEvent.pageX, e.nativeEvent.pageY)} onResponderRelease={() => { const s = aim && spots.current.get(aim); if (s) to(s.go); }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'space-between', gap: 14, paddingTop: ins.top + 14, paddingHorizontal: 20, paddingBottom: ins.bottom + SIZE.tabs }}>
        {WAYS.map((w, i) => group(w.id, w[lang], upper(w[lang]), suitsOf(w.id, upper(w[lang])), TINT[w.id], `/to/${w.id}`, w.places, i))}
        {group('center', CENTER_NAME[lang], upper(CENTER_NAME[lang]), ALL, TINT.center, '/to/center', CENTER, 4)}
      </ScrollView>
      <View style={{ position: 'absolute', right: 14, bottom: ins.bottom + 14 }}><IconButton name="close" label={t.shut} onPress={shut} size={54} /></View>
    </Animated.View>
  );
}
