// Название на входе. C стоит, а слово после неё меняется: буквы разбегаются, каждая становится чьей-то вещью, и из C вырастает следующее слово.
import { useFonts } from 'expo-font';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useTheme } from '@/core/design/theme';
import { Living } from './Living';
import { BOX } from './Sign';
import { TOP, WORDS, lay, wear, type Look } from './letters';

export interface Seat { x: number; y: number }
export interface Run { dx: number; dy: number; bx: number; by: number; turn: number; late: number; time: number }
interface Props { width: number; low: boolean; calm: boolean; /** Куда бежать, в точках от левого верхнего угла названия. */ seats: () => Promise<Seat[] | null>; /** Буква добежала: здесь проступает вещь. */ bloom: (at: { seat: number; delay: number }[]) => void; /** Человек вошёл: буквы разбегаются в последний раз, и остаётся C. left скажет, где она стоит. */ leaving?: boolean; left?: (at: { x: number; y: number; size: number; look: Look }) => void }
export const shuffle = <T,>(a: T[]) => a.map((v) => [Math.random(), v] as const).sort((a, b) => a[0] - b[0]).map(([, v]) => v);

export const dress = (n: number) => { const low = [...WORDS[n % WORDS.length]]; return { low, looks: low.map((c) => wear(c, false)) }; };

/** Пока вырезанные буквы не загрузились, слово уже стоит: телефон рисует их запасным шрифтом. */
export function useSignFonts() {
  useFonts({ sign_glitch: require('../../../assets/fonts/sign/glitch.ttf'), sign_wet: require('../../../assets/fonts/sign/wet.ttf'), sign_pixel: require('../../../assets/fonts/sign/pixel.ttf'), sign_gothic: require('../../../assets/fonts/sign/gothic.ttf'), sign_monoton: require('../../../assets/fonts/sign/monoton.ttf'), sign_shade: require('../../../assets/fonts/sign/shade.ttf'), sign_type: require('../../../assets/fonts/sign/type.ttf'), sign_serif: require('../../../assets/fonts/sign/serif.ttf'), sign_iso: require('../../../assets/fonts/sign/iso.ttf') });
}

export function Mark({ width, low, calm, seats, bloom, leaving, left }: Props) {
  useSignFonts();
  const [top, setTop] = useState(() => TOP.map((c) => wear(c, true))), [{ low: LOW, looks: word }, setWord] = useState(() => dress(0)), [runs, setRuns] = useState<Run[] | null>(null), [born, setBorn] = useState(0), away = useRef(false), skip = useRef(() => {}), last = useRef({ seats, bloom, at: [] as Seat[], n: 0 });
  const small = low ? 50 : 60, high = low ? 62 : 76, big = low ? 92 : 112, up = useMemo(() => lay(TOP, top, width, small), [top, width, small]), down = useMemo(() => lay(LOW, word, width, 86), [LOW, word, width]);
  useEffect(() => { last.current = { seats, bloom, at: down.at.map((x) => ({ x, y: high + big / 2 })), n: LOW.length }; });

  useEffect(() => {
    if (calm) return;
    const id = setInterval(() => { for (let i = 0, n = Math.random() < 0.12 ? 5 : 1; i < n; i++) { const k = (Math.random() * (TOP.length + (away.current ? 1 : last.current.n))) | 0, j = k - TOP.length; if (j < 0) setTop((a) => a.map((l, q) => (q === k ? wear(TOP[k], true) : l))); else setWord((a) => ({ ...a, looks: a.looks.map((l, q) => (q === j ? wear(a.low[j], false) : l)) })); } }, 380);
    return () => clearInterval(id);
  }, [calm]);
  useEffect(() => {
    let live = true, turn = 0; const hold = (ms: number) => new Promise<void>((ok) => { const id = setTimeout(ok, ms); skip.current = () => { clearTimeout(id); ok(); }; });
    (async () => {
      if (calm) { await hold(300); const at = await last.current.seats(); if (live && at) last.current.bloom(at.map((_, seat) => ({ seat, delay: 0 }))); return; }
      await hold(2300);
      while (live) {
        const to = await last.current.seats(); if (!live) return; if (!to) { await hold(1200); continue; }
        const order = shuffle(Array.from({ length: last.current.n - 1 }, (_, i) => i)), aim = shuffle(to.map((_, i) => i));
        const go = order.map((late, i): Run => { const from = last.current.at[i + 1], s = to[aim[i]], dx = s.x - from.x, dy = s.y - from.y, long = Math.hypot(dx, dy) || 1, bend = Math.random() < 0.5 ? -46 : 46; return { dx, dy, bx: (-dy / long) * bend, by: (dx / long) * bend, turn: (Math.random() - 0.5) * 300, late: late * 95, time: 820 + Math.random() * 260 }; });
        away.current = true; setRuns(go); last.current.bloom(go.map((r, i) => ({ seat: aim[i], delay: r.late + r.time * 0.6 })));
        await hold(5300); if (!live) return;
        setWord((a) => { const next = dress(++turn); return { ...next, looks: [a.looks[0], ...next.looks.slice(1)] }; }); setRuns(null); setBorn((n) => n + 1); away.current = false; await hold(3500);
      }
    })();
    return () => { live = false; skip.current(); };
  }, [calm]);

  useEffect(() => {
    if (!leaving) return; const wait = calm ? 0 : away.current ? 60 : 1250; if (!away.current) skip.current();
    const id = setTimeout(() => left?.({ x: width / 2, y: high + big / 2, size: down.size * (calm ? 1 : 1.75), look: word[0] }), wait); return () => clearTimeout(id);
  }, [leaving]); // eslint-disable-line react-hooks/exhaustive-deps

  const gone = useSharedValue(0), dim = useAnimatedStyle(() => ({ opacity: 1 - gone.value })); useEffect(() => { gone.value = withDelay(500, withTiming(leaving ? 1 : 0, { duration: calm ? 0 : 450 })); }, [leaving, calm, gone]);
  return (
    <Pressable accessibilityRole="header" accessibilityLabel="project C" onPress={() => skip.current()} style={{ width, height: high + big, alignSelf: 'center' }}>
      <View pointerEvents="none" style={{ position: 'absolute', inset: 0 }}>
        <Animated.View style={[{ position: 'absolute', inset: 0 }, dim]}>{TOP.map((c, i) => <Stand key={i} x={up.at[i]} y={high / 2} ><Living char={c} look={top[i]} size={up.size} calm={calm} /></Stand>)}</Animated.View>
        {LOW.map((c, i) => i ? <Runner key={`${born}-${i}`} i={i} x={down.at[i]} y={high + big / 2} from={down.at[0]} run={runs?.[i - 1] ?? null} born={born}><Living char={c} look={word[i]} size={down.size} calm={calm} /></Runner> : null)}
        <Lone x={down.at[0]} y={high + big / 2} mid={width / 2} alone={!!runs}><Living char="C" look={word[0]} size={down.size} calm={calm} /></Lone>
      </View>
    </Pressable>
  );
}

export const SOFT = Easing.bezier(0.3, 1.35, 0.5, 1), PLACE = { position: 'absolute', left: -BOX / 2, top: -BOX / 2, width: BOX, height: BOX, alignItems: 'center', justifyContent: 'center' } as const;
function Stand({ x, y, children }: { x: number; y: number; children: ReactNode }) { const go = useGlide(x), style = useAnimatedStyle(() => ({ transform: [{ translateX: go.value }, { translateY: y }] }), [y]); return <Animated.View style={[PLACE, style]}>{children}</Animated.View>; }
/** Сосед сменил ширину, и буква плавно подвигается, а не прыгает. */
export function useGlide(x: number) { const calm = useTheme().calm, v = useSharedValue(x); useEffect(() => { v.value = calm ? x : withTiming(x, { duration: 520, easing: Easing.inOut(Easing.quad) }); }, [x, calm, v]); return v; }
/** Буква, которая убегает. Сначала приседает, потом летит по дуге и у самого места раскрывается вещью. Новая вырастает из C. */
export function Runner({ i, x, y, from, run, born, children }: { i: number; x: number; y: number; from: number; run: Run | null; born: number; children: ReactNode }) {
  const go = useGlide(x), far = useSharedValue(0), grow = useSharedValue(born ? 0 : 1);
  useEffect(() => { if (run) far.value = withDelay(run.late, withTiming(1, { duration: run.time, easing: Easing.bezier(0.45, 0.05, 0.4, 1) })); }, [run, far]);
  useEffect(() => { if (!born) return; far.value = 0; grow.value = 0; grow.value = withDelay(120 + i * 60, withTiming(1, { duration: 560, easing: SOFT })); }, [born, i, far, grow]);
  const style = useAnimatedStyle(() => {
    const p = far.value, g = grow.value;
    if (run && p > 0) {
      const sit = Math.min(1, p / 0.16), fly = Math.max(0, (p - 0.16) / 0.84), arc = Math.sin(fly * Math.PI), dip = p < 0.16 ? sit : Math.max(0, 1 - fly * 4);
      return { opacity: fly < 0.6 ? 1 : 1 - (fly - 0.6) / 0.4, transform: [{ translateX: go.value + run.dx * fly + run.bx * arc }, { translateY: y + run.dy * fly + run.by * arc + 5 * dip }, { rotate: `${run.turn * fly}deg` }, { scaleX: 1 + 0.18 * dip + 0.9 * fly }, { scaleY: 1 - 0.28 * dip + 0.9 * fly }] };
    }
    return { opacity: Math.min(1, g * 3), transform: [{ translateX: from + (go.value - from) * g }, { translateY: y }, { rotate: `${-50 * (1 - g)}deg` }, { scaleX: 0.1 + 0.9 * g }, { scaleY: 0.1 + 0.9 * g }] };
  }, [run, y, from]);
  return <Animated.View style={[PLACE, style]}>{children}</Animated.View>;
}
/** C остаётся: одна выходит на середину и подрастает. */
export function Lone({ x, y, mid, alone, children }: { x: number; y: number; mid: number; alone: boolean; children: ReactNode }) {
  const go = useGlide(x), t = useSharedValue(alone ? 1 : 0); useEffect(() => { t.value = withDelay(alone ? 420 : 0, withTiming(alone ? 1 : 0, { duration: alone ? 900 : 620, easing: SOFT })); }, [alone, t]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: go.value + (mid - go.value) * t.value }, { translateY: y }, { scale: 1 + 0.75 * t.value }] }), [y, mid]);
  return <Animated.View style={[PLACE, style]}>{children}</Animated.View>;
}
