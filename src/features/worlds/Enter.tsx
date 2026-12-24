// Вход. Главный путь один: своя вещь. Почта нужна только тому, у кого вход уже есть.
import { router } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ScrollView, View, useWindowDimensions, type HostInstance } from 'react-native';
import { CLIP_X } from '@/core/design/tokens';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { LOCAL } from '@/core/config';
import { auth } from '@/core/data/auth';
import { useAct } from '@/core/data/query';
import { useTheme } from '@/core/design/theme';
import { words } from '@/core/i18n';
import { Clear, Gel, Glass, Press, T, useInsets, useWidth } from '@/core/ui';
import { arrive } from './Brand';
import { useDraft } from './draft';
import { Mail } from './Mail';
import type { Look } from './letters';
import { Mark, type Seat } from './Mark';
import { Sea, bloom, type Bloom } from './Sea';

const useT = words({
  uk: { text: 'Показуй своє.\nЗнаходь своїх.', bring: 'Увійти зі своєю річчю', go: 'Продовжити свою річ', have: 'Уже є вхід', look: 'Роздивитися', demo: 'Увійти як тестер', back: 'Назад' },
  ru: { text: 'Показывай своё.\nНаходи своих.', bring: 'Войти со своей вещью', go: 'Продолжить свою вещь', have: 'Уже есть вход', look: 'Осмотреться', demo: 'Войти как тестер', back: 'Назад' },
});
/** Куда бегут буквы: пять мест над названием, четыре между словами и кнопками. Доли этих промежутков, поэтому текст чист на любом экране. */
const ABOVE = [[0.15, 0.3], [0.5, 0.2], [0.85, 0.34], [0.31, 0.74], [0.7, 0.72]], BELOW = [[0.13, 0.3], [0.87, 0.28], [0.38, 0.66], [0.64, 0.74]];
type Box = { x: number; y: number; w: number; h: number };
const measure = (v: HostInstance | null) => new Promise<Box | null>((ok) => { if (!v) ok(null); else v.measureInWindow((x, y, w, h) => ok({ x, y, w, h })); });

/** Вход и главный экран стоят на одном ровном фоне: название переходит из одного в другой, не меняя места. */
export function Enter() {
  const t = useT(), { calm, ink } = useTheme(), ins = useInsets(), width = useWidth(), { height } = useWindowDimensions(), [mail, setMail] = useState(false), kind = useDraft((s) => s.d.kind), demo = useAct(() => auth.demo('matvey')), low = height < 680;
  const root = useRef<HostInstance>(null), name = useRef<HostInstance>(null), text = useRef<HostInstance>(null), ways = useRef<HostInstance>(null), at = useRef<Seat[]>([]), [leaving, setLeaving] = useState(false), [finds, setFinds] = useState<Bloom[]>([]), [room, setRoom] = useState(216);
  const seats = useCallback(async () => {
    const [r, n, w, d] = await Promise.all([root, name, text, ways].map((q) => measure(q.current))); if (!r || !n || !w || !d || !r.h) return null;
    const top = n.y - r.y, end = w.y + w.h - r.y, gap = Math.max(60, d.y - w.y - w.h); setRoom(top);
    at.current = [...ABOVE.map(([x, y]) => ({ x: x * r.w, y: 12 + y * (top - 12) })), ...BELOW.map(([x, y]) => ({ x: x * r.w, y: end + y * gap }))];
    return at.current.map((s) => ({ x: s.x - (n.x - r.x), y: s.y - top }));
  }, []);
  const show = useCallback((list: { seat: number; delay: number }[]) => setFinds((was) => [...was.slice(-9), ...list.map(({ seat, delay }) => bloom(at.current[seat].x, at.current[seat].y, delay))]), []);
  // Человек вошёл: слова и кнопки гаснут, буквы разбегаются, а C остаётся и сама доезжает до своего места на главном.
  const away = useSharedValue(0), late = useSharedValue(0), hide = useAnimatedStyle(() => ({ opacity: 1 - away.value })), clear = useAnimatedStyle(() => ({ opacity: 1 - late.value }));
  const left = async (c: { x: number; y: number; size: number; look: Look }) => { const [r, n] = await Promise.all([measure(root.current), measure(name.current)]); if (r && n) arrive({ ...c, x: n.x - r.x + c.x, y: n.y - r.y + c.y }); await demo.run(); };
  return (
    <View ref={root} collapsable={false} style={{ flex: 1 }}>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', inset: 0 }, clear]}><Sea calm={calm} finds={finds} room={room} /></Animated.View>
      <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, justifyContent: 'space-between', paddingTop: ins.top + 14, paddingBottom: ins.bottom + 20, paddingHorizontal: 16, gap: 18, ...CLIP_X }}>
        <View style={{ flexGrow: 1, justifyContent: 'center', gap: 12 }}>
          <View ref={name} collapsable={false} style={{ alignSelf: 'center' }}><Mark width={width - 40} low={low || mail} calm={calm} seats={seats} bloom={show} leaving={leaving} left={left} /></View>
          <Animated.View style={hide} ref={text as never} collapsable={false}>{mail ? null : <T color={ink} style={{ textAlign: 'center', fontSize: 19, lineHeight: 26 }}>{t.text}</T>}</Animated.View>
        </View>
        <Animated.View style={hide} ref={ways as never} collapsable={false}>{mail ? (
          <Animated.View entering={calm ? undefined : FadeInDown.springify().damping(17)}><Glass style={{ gap: 14 }}><Mail /><Clear title={t.back} onPress={() => setMail(false)} /></Glass></Animated.View>
        ) : (
          <View style={{ gap: 9 }}>
            <Gel title={kind ? t.go : t.bring} onPress={() => router.push('/bring')} />
            <View style={{ flexDirection: width < 350 ? 'column' : 'row', gap: 9 }}><View style={{ flex: width < 350 ? undefined : 1 }}><Clear title={t.have} onPress={() => setMail(true)} /></View><View style={{ flex: width < 350 ? undefined : 1 }}><Clear title={t.look} onPress={() => router.push('/look')} /></View></View>
            {LOCAL ? <Press label={t.demo} onPress={() => { away.value = withDelay(150, withTiming(1, { duration: calm ? 0 : 500 })); late.value = withDelay(750, withTiming(1, { duration: calm ? 0 : 400 })); setLeaving(true); }} style={{ minHeight: 46, alignItems: 'center', justifyContent: 'center' }}><T look="bold" size={15} color={ink} style={{ textDecorationLine: 'underline' }}>{t.demo}</T></Press> : null}
          </View>
        )}</Animated.View>
      </ScrollView>
    </View>
  );
}
