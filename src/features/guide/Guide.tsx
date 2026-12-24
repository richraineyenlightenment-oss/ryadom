// Проводник: полоса из старого Windows под экраном. Ничего не закрывает, экран просто становится ниже.
// Слова меняются сами, когда человек пришёл в место. «Вперёд» ведёт туда, где он ещё не был.
import { LinearGradient } from 'expo-linear-gradient';
import { router, usePathname } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Keyboard, ScrollView, View } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { create } from 'zustand';
import { LOCAL } from '@/core/config';
import { useProfile } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import { useMood, useTheme } from '@/core/design/theme';
import { useLang, words } from '@/core/i18n';
import { keep } from '@/core/store';
import { Icon, Press, T, say, useDock, useInsets } from '@/core/ui';
import { useIsModerator } from '@/features/safety/settings';
import { STEPS, nextOf, stepAt, type Step } from './steps';

const useSeen = create<{ seen: string[]; see(id: string): void }>()(keep('guide', (set) => ({ seen: [], see: (id) => set((s) => (s.seen.includes(id) ? s : { seen: [...s.seen, id] })) }), ({ seen }) => ({ seen }) as never));
// Там, где человек занят вводом или решает важное, проводник молчит.
const HUSH = /^\/(enter|bring|wait|report|block|settings\/leave|invite\/.*)$/;
const useT = words({
  uk: { name: 'Провідник', go: 'Вперед', all: 'Усі місця', shut: 'Вимкнути провідника', off: 'Провідника вимкнено. Повернути можна в налаштуваннях', of: (a: number, b: number) => `${a} із ${b}`, idle: 'Натисни «Вперед», і я проведу далі.', done: 'Ти бачиш усе, що тут є. Список місць ліворуч.' },
  ru: { name: 'Проводник', go: 'Вперёд', all: 'Все места', shut: 'Выключить проводника', off: 'Проводник выключен. Вернуть можно в настройках', of: (a: number, b: number) => `${a} из ${b}`, idle: 'Нажми «Вперёд», и я проведу дальше.', done: 'Ты видишь всё, что здесь есть. Список мест слева.' },
});
export function Guide() {
  const path = usePathname(), on = useMood((s) => s.tips), me = useMe(), [typing, setTyping] = useState(false);
  useEffect(() => { const a = Keyboard.addListener('keyboardDidShow', () => setTyping(true)), b = Keyboard.addListener('keyboardDidHide', () => setTyping(false)); return () => { a.remove(); b.remove(); }; }, []);
  return on && me && !typing && !HUSH.test(path) ? <Strip path={path} me={me} /> : null;
}
function Strip({ path, me }: { path: string; me: string }) {
  const t = useT(), lang = useLang((s) => s.lang), ins = useInsets(), { calm } = useTheme(), { seen, see } = useSeen(), setTips = useMood((s) => s.setTips), member = useProfile()?.status === 'member', mod = useIsModerator(), [list, setList] = useState(false), [pick, setPick] = useState<Step | null>(null);
  const steps = useMemo(() => STEPS.filter((s) => !s.when || s.when({ me, member, mod, demo: LOCAL })), [me, member, mod]);
  // Выбранное слово держится, пока человек на этом месте: иначе, едва показанное, оно сразу сменилось бы следующим.
  const now = pick?.go === path && steps.includes(pick) ? pick : stepAt(steps, path, seen), next = nextOf(steps, now, seen), count = steps.filter((s) => seen.includes(s.id)).length;
  useEffect(() => { if (now) { setPick(now); see(now.id); } }, [now, see]);
  useEffect(() => { useDock.setState({ under: true }); return () => useDock.setState({ under: false }); }, []);
  const to = (s: Step) => { setList(false); setPick(s); if (s.go !== path) router.navigate(s.go as never); }, [title, text] = now ? now[lang] : [t.name, next ? t.idle : t.done];
  return (
    <View style={{ backgroundColor: '#d6d2ca', paddingBottom: ins.bottom, boxShadow: 'inset 0 2px 0 #ffffff, 0 -1px 0 #3a3a3a' }}>
      <LinearGradient colors={['#1b4fa8', '#5f9be8']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: 32, margin: 3, marginBottom: 0, paddingLeft: 10, flexDirection: 'row', alignItems: 'center' }}>
        <T look="bold" color="#ffffff" numberOfLines={1} style={{ flex: 1, fontSize: 14 }}>{title}</T>
        <Press label={t.shut} onPress={() => { setTips(false); say(t.off); }} style={{ width: 48, height: 32, alignItems: 'center', justifyContent: 'center' }}><View style={{ width: 26, height: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: '#d6d2ca', boxShadow: BEVEL }}><Icon name="close" size={14} color="#111111" /></View></Press>
      </LinearGradient>
      {list ? <ScrollView style={{ maxHeight: 260, margin: 6, marginBottom: 0, backgroundColor: '#ffffff', boxShadow: 'inset 1px 1px 0 #6b6b6b' }}>{steps.map((s) => <Press key={s.id} label={s[lang][0]} aria-selected={s === now} onPress={() => to(s)} style={{ minHeight: 44, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: s === now ? '#1b4fa8' : undefined }}><View style={{ width: 20 }}>{seen.includes(s.id) ? <Icon name="check" size={18} color={s === now ? '#ffffff' : '#1b4fa8'} /> : null}</View><T color={s === now ? '#ffffff' : '#111111'} style={{ fontSize: 15 }}>{s[lang][0]}</T></Press>)}</ScrollView> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 6 }}>
        <Press label={`${t.all}. ${t.of(count, steps.length)}`} aria-expanded={list} onPress={() => setList(!list)} style={{ width: 54, height: 46, alignItems: 'center', justifyContent: 'center', backgroundColor: '#d6d2ca', boxShadow: list ? 'inset 1px 1px 0 #6b6b6b' : BEVEL }}><T color="#111111" style={{ fontSize: 13, lineHeight: 17, textAlign: 'center' }}>{t.of(count, steps.length)}</T></Press>
        <Animated.View key={title} entering={calm ? undefined : FadeInUp.duration(180)} style={{ flex: 1, minHeight: 54, justifyContent: 'center' }}><T accessibilityLiveRegion="polite" color="#111111" style={{ fontSize: 13.5, lineHeight: 18 }}>{text}</T></Animated.View>
        {next ? <Press label={t.go} onPress={() => to(next)} style={{ height: 46, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#d6d2ca', boxShadow: BEVEL }}><T look="bold" color="#111111" style={{ fontSize: 14 }}>{t.go}</T></Press> : null}
      </View>
    </View>
  );
}
const BEVEL = 'inset 1px 1px 0 #ffffff, inset -1px -1px 0 #4a4a4a, inset -2px -2px 0 #8f8b84';
