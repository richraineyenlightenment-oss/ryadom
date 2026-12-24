// Главный. Тот же экран, что вход: живое слово, строка под ним и внизу четыре окна в направления. Слово по очереди называет направления, и у названного приоткрывается окно.
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useTheme } from '@/core/design/theme';
import { useLang, words } from '@/core/i18n';
import { WAYS } from '@/core/places';
import { Press, T } from '@/core/ui';
import { SideKey } from '@/core/ui/tabs';
import { Stage, type Scene } from '@/features/worlds/Stage';
import { WORDS } from '@/features/worlds/letters';
import { Door } from './Door';

const useT = words({ uk: { quiet: 'Тиша', hello: 'Показуй своє.\nЗнаходь своїх.' }, ru: { quiet: 'Тишина', hello: 'Показывай своё.\nНаходи своих.' } });
export function Hub() {
  const c = useTheme(), t = useT(), lang = useLang((s) => s.lang), [said, setSaid] = useState(0);
  // Название, потом четыре направления, и снова название, уже с другим словом после C.
  const scenes = useMemo((): Scene[] => WORDS.flatMap((w) => [{ word: w, line: t.hello, kind: 'all' as const }, ...WAYS.map((x) => ({ word: x[lang], line: x.line[lang], kind: x.id }))]), [lang, t]), lit = said % (WAYS.length + 1) - 1;
  // Назад, за C: сожми два пальца.
  const behind = Gesture.Pinch().runOnJS(true).onEnd((e) => { if (e.scale < 0.8) router.push('/quiet'); });
  const door = (i: number) => <Door key={WAYS[i].id} way={WAYS[i]} lit={lit === i} />;
  return (
    <GestureDetector gesture={behind}><View collapsable={false} testID="hub" style={{ flex: 1 }}>
      <Stage scenes={scenes} rule="still" onScene={setSaid} corners={<><SideKey id="me" /><SideKey id="settings" /></>}>
        <View style={{ flexDirection: 'row', gap: 9 }}>{[0, 1].map(door)}</View>
        <View style={{ flexDirection: 'row', gap: 9 }}>{[2, 3].map(door)}</View>
        <Press label={t.quiet} onPress={() => router.push('/quiet')} style={{ minHeight: 46, alignItems: 'center', justifyContent: 'center' }}><T look="bold" size={15} color={c.ink} style={{ textDecorationLine: 'underline' }}>{t.quiet}</T></Press>
      </Stage>
    </View></GestureDetector>
  );
}
