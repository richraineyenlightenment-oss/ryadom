// Проводник: короткая полоса под экраном. Ведёт новичка по пяти местам, ничего не закрывает, потом уходит сам.
// Остальные подсказки ждут на своих местах: появляются один раз, когда человек туда пришёл. Весь список лежит в «Что здесь можно».
import { router, usePathname } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Keyboard, View } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { create } from 'zustand';
import { LOCAL } from '@/core/config';
import { useProfile } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import { useMood, useTheme } from '@/core/design/theme';
import { useLang, words } from '@/core/i18n';
import { keep } from '@/core/store';
import { Air, Clear, Gel, Glass, IconButton, T, say, useDock, useInsets } from '@/core/ui';
import { useIsModerator } from '@/features/safety/settings';
import { STEPS, firstOf, tipAt } from './steps';

export const useSeen = create<{ seen: string[]; /** Первый путь пройден или пропущен. */ done: boolean; see(id: string): void; end(): void; again(): void }>()(keep('guide', (set) => ({ seen: [], done: false, see: (id) => set((s) => (s.seen.includes(id) ? s : { seen: [...s.seen, id] })), end: () => set({ done: true }), again: () => set({ seen: [], done: false }) }), ({ seen, done }) => ({ seen, done }) as never));
/** Шаги, которые есть у этого человека. */
export function useSteps() {
  const me = useMe(), member = useProfile()?.status === 'member', mod = useIsModerator();
  return useMemo(() => STEPS.filter((s) => !s.when || s.when({ me, member, mod, demo: LOCAL })), [me, member, mod]);
}
// Там, где человек занят вводом или решает важное, проводник молчит.
// На главном всё и так сказано словами.
const HUSH = /^\/(|quiet|enter|bring|wait|report|block|places|settings\/leave|invite\/.*)$/;
const useT = words({
  uk: { go: 'Далі', ok: 'Зрозуміло', finish: 'Готово', shut: 'Не показувати', off: 'Усі підказки лежать у «Я», «Що тут можна»', of: (a: number, b: number) => `${a} з ${b}` },
  ru: { go: 'Дальше', ok: 'Понятно', finish: 'Готово', shut: 'Не показывать', off: 'Все подсказки лежат в «Я», «Что здесь можно»', of: (a: number, b: number) => `${a} из ${b}` },
});
export function Guide() {
  const path = usePathname(), on = useMood((s) => s.tips), me = useMe(), ready = useProfile(), [typing, setTyping] = useState(false);
  useEffect(() => { const a = Keyboard.addListener('keyboardDidShow', () => setTyping(true)), b = Keyboard.addListener('keyboardDidHide', () => setTyping(false)); return () => { a.remove(); b.remove(); }; }, []);
  return on && me && ready && !typing && !HUSH.test(path) ? <Strip key={path} path={path} /> : null;
}
function Strip({ path }: { path: string }) {
  const t = useT(), lang = useLang((s) => s.lang), ins = useInsets(), c = useTheme(), { seen, done, see, end } = useSeen(), setTips = useMood((s) => s.setTips), steps = useSteps(), first = firstOf(steps), [shut, setShut] = useState(false);
  // Первый путь: место, где человек стоит, или следующее по порядку. После него одна подсказка места, пока её не видели.
  const [now] = useState(() => (done ? tipAt(steps, path, seen) : (first.find((s) => s.go === path) ?? null))), n = now && !done ? first.indexOf(now) : -1, next = done ? null : n >= 0 ? (first[n + 1] ?? null) : null, show = !!now && !shut;
  useEffect(() => { if (!show) return; if (now) see(now.id); useDock.setState({ under: true }); return () => useDock.setState({ under: false }); }, [show, now, see]);
  if (!show || !now) return null;
  const [title, text] = now[lang], close = () => { setShut(true); if (!done) end(); };
  return (
    <Animated.View entering={c.calm ? undefined : FadeInUp.duration(220)} style={{ overflow: 'hidden', paddingTop: 2, paddingHorizontal: 10, paddingBottom: ins.bottom + 10 }}>
      <Air move={false} drops={false} />
      <Glass style={{ padding: 12, paddingLeft: 16, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1 }} accessibilityLiveRegion="polite"><T look="lead">{title}{n >= 0 ? <T look="small">{`   ${t.of(n + 1, first.length)}`}</T> : null}</T><T look="soft">{text}</T></View>
        {done ? <Clear title={t.ok} onPress={close} /> : <Gel title={next ? t.go : t.finish} label={next ? `${t.go}. ${next[lang][0]}` : t.finish} onPress={() => { if (next) router.navigate(next.go as never); else { close(); router.navigate('/'); } }} />}
        <IconButton name="close" size={40} label={t.shut} onPress={() => { close(); if (done) setTips(false); say(t.off); }} />
      </Glass>
    </Animated.View>
  );
}
