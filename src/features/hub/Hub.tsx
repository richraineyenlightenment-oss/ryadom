// Главный. Тот же экран, что вход: живое слово, строка под ним и кнопки внизу. Слово по очереди называет направления, и у названного загорается кнопка.
import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useTheme } from '@/core/design/theme';
import { useLang, words } from '@/core/i18n';
import { WAYS, type Way } from '@/core/places';
import { Clear, Gel, Press, T, passThrough } from '@/core/ui';
import { SideKey } from '@/core/ui/tabs';
import { Stage, type Scene } from '@/features/worlds/Stage';
import { WORDS } from '@/features/worlds/letters';
import { TINT } from './looks';

const useT = words({ uk: { quiet: 'Тиша', hello: 'Показуй своє.\nЗнаходь своїх.' }, ru: { quiet: 'Тишина', hello: 'Показывай своё.\nНаходи своих.' } });
export function Hub() {
  const c = useTheme(), t = useT(), lang = useLang((s) => s.lang), [said, setSaid] = useState(0), spot = useRef({ x: 195, y: 300, size: 80 });
  // Название, потом четыре направления, и снова название, уже с другим словом после C.
  const scenes = useMemo((): Scene[] => WORDS.flatMap((w) => [{ word: w, line: t.hello, kind: 'all' as const }, ...WAYS.map((x) => ({ word: x[lang], line: x.line[lang], kind: x.id }))]), [lang, t]), lit = said % (WAYS.length + 1) - 1;
  const go = (way: Way) => { const s = spot.current, w = s.size * 1.1; passThrough('C', { x: s.x - w / 2, y: s.y - w / 2, w, h: w }, TINT[way.id], () => router.navigate(`/to/${way.id}`)); };
  // Назад, за C: сожми два пальца.
  const behind = Gesture.Pinch().runOnJS(true).onEnd((e) => { if (e.scale < 0.8) router.push('/quiet'); });
  const door = (i: number) => { const way = WAYS[i], B = lit === i ? Gel : Clear; return <View key={way.id} style={{ flex: 1 }}><B title={way[lang]} label={`${way[lang]}. ${way.line[lang]}`} onPress={() => go(way)} /></View>; };
  return (
    <GestureDetector gesture={behind}><View collapsable={false} testID="hub" style={{ flex: 1 }}>
      <Stage scenes={scenes} rule="still" onScene={setSaid} spot={spot} corners={<><SideKey id="me" /><SideKey id="settings" /></>}>
        <View style={{ flexDirection: 'row', gap: 9 }}>{[0, 1].map(door)}</View>
        <View style={{ flexDirection: 'row', gap: 9 }}>{[2, 3].map(door)}</View>
        <Press label={t.quiet} onPress={() => router.push('/quiet')} style={{ minHeight: 46, alignItems: 'center', justifyContent: 'center' }}><T look="bold" size={15} color={c.ink} style={{ textDecorationLine: 'underline' }}>{t.quiet}</T></Press>
      </Stage>
    </View></GestureDetector>
  );
}
