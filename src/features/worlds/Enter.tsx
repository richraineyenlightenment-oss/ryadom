// Вход. Главный путь один: своя вещь. Почта нужна только тому, у кого вход уже есть.
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { LOCAL } from '@/core/config';
import { auth } from '@/core/data/auth';
import { useAct } from '@/core/data/query';
import { useTheme } from '@/core/design/theme';
import { words } from '@/core/i18n';
import { Clear, Gel, Glass, Press, T, useInsets, useWidth } from '@/core/ui';
import { useDraft } from './draft';
import { Mail } from './Mail';
import { Mark } from './Mark';
import { Sea } from './Sea';

const useT = words({
  uk: { text: 'Показуй своє.\nЗнаходь своїх.', bring: 'Увійти зі своєю річчю', go: 'Продовжити свою річ', have: 'Уже є вхід', look: 'Роздивитися', demo: 'Увійти як Матвій (показ)', back: 'Назад' },
  ru: { text: 'Показывай своё.\nНаходи своих.', bring: 'Войти со своей вещью', go: 'Продолжить свою вещь', have: 'Уже есть вход', look: 'Осмотреться', demo: 'Войти как Матвей (показ)', back: 'Назад' },
});
export function Enter() {
  const t = useT(), { calm } = useTheme(), ins = useInsets(), width = useWidth(), { height } = useWindowDimensions(), [mail, setMail] = useState(false), kind = useDraft((s) => s.d.kind), demo = useAct(() => auth.demo('matvey')), low = height < 680;
  return (
    <View style={{ flex: 1 }}>
      <Sea calm={calm} />
      <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, justifyContent: 'space-between', paddingTop: ins.top + 14, paddingBottom: ins.bottom + 20, paddingHorizontal: 16, gap: 18 }}>
        <View style={{ flexGrow: 1, justifyContent: 'center', gap: 12 }}>
          <Mark width={width - 24} height={low || mail ? 200 : 246} calm={calm} />
          {mail ? null : <T color="#14171a" style={{ textAlign: 'center', fontSize: 19, lineHeight: 26 }}>{t.text}</T>}
        </View>
        {mail ? (
          <Animated.View entering={calm ? undefined : FadeInDown.springify().damping(17)}><Glass style={{ gap: 14 }}><Mail /><Clear title={t.back} onPress={() => setMail(false)} /></Glass></Animated.View>
        ) : (
          <View style={{ gap: 9 }}>
            <Gel title={kind ? t.go : t.bring} onPress={() => router.push('/bring')} />
            <View style={{ flexDirection: 'row', gap: 9 }}><View style={{ flex: 1 }}><Clear title={t.have} onPress={() => setMail(true)} /></View><View style={{ flex: 1 }}><Clear title={t.look} onPress={() => router.push('/look')} /></View></View>
            {LOCAL ? <Press label={t.demo} onPress={() => demo.run()} style={{ minHeight: 46, alignItems: 'center', justifyContent: 'center' }}><T look="bold" size={15} color="#14171a" style={{ textDecorationLine: 'underline' }}>{t.demo}</T></Press> : null}
          </View>
        )}
      </ScrollView>
    </View>
  );
}
