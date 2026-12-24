// Название на входе. C стоит, а слово после неё меняется: буквы разбегаются, каждая становится чьей-то вещью, и из C вырастает следующее слово.
import { useFonts } from 'expo-font';
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Defs, Image, LinearGradient, Path, Pattern, Rect, Stop, Text as Letter } from 'react-native-svg';
import { ASSETS } from '@/core/data/assets.gen';
import { useTheme } from '@/core/design/theme';
import { FACES, TOP, WORDS, lay, wear, type Look } from './letters';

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
        <Animated.View style={[{ position: 'absolute', inset: 0 }, dim]}>{TOP.map((c, i) => <Stand key={i} x={up.at[i]} y={high / 2} calm={calm} look={top[i]}><Sign char={c} look={top[i]} size={up.size} /></Stand>)}</Animated.View>
        {LOW.map((c, i) => i ? <Runner key={`${born}-${i}`} i={i} x={down.at[i]} y={high + big / 2} from={down.at[0]} run={runs?.[i - 1] ?? null} born={born}><Pop look={word[i]} calm={calm}><Sign char={c} look={word[i]} size={down.size} /></Pop></Runner> : null)}
        <Lone x={down.at[0]} y={high + big / 2} mid={width / 2} alone={!!runs}><Pop look={word[0]} calm={calm}><Sign char="C" look={word[0]} size={down.size} /></Pop></Lone>
      </View>
    </Pressable>
  );
}

const FULL = 176;
export const BOX = FULL, SOFT = Easing.bezier(0.3, 1.35, 0.5, 1), PLACE = { position: 'absolute', left: -BOX / 2, top: -BOX / 2, width: BOX, height: BOX, alignItems: 'center', justifyContent: 'center' } as const;
function Stand({ x, y, look, calm, children }: { x: number; y: number; look: Look; calm: boolean; children: ReactNode }) { return <View style={[PLACE, { transform: [{ translateX: x }, { translateY: y }] }]}><Pop look={look} calm={calm}>{children}</Pop></View>; }
/** Переодевание: буква переворачивается, приседает или качается. */
export function Pop({ look, calm, children }: { look: Look; calm: boolean; children: ReactNode }) {
  const t = useSharedValue(1), kind = useSharedValue(0), first = useRef(true);
  useEffect(() => { if (first.current || calm) { first.current = false; return; } kind.value = (Math.random() * 3) | 0; t.value = 0; t.value = withTiming(1, { duration: 400, easing: SOFT }); }, [look, calm, kind, t]);
  const style = useAnimatedStyle(() => { const q = 1 - t.value; return { transform: kind.value === 0 ? [{ scaleY: Math.max(0.05, t.value) }] : kind.value === 1 ? [{ translateY: -20 * q }, { scaleX: 1 + 0.15 * q }, { scaleY: 1 - 0.2 * q }] : [{ rotate: `${24 * q}deg` }] }; });
  return <Animated.View style={style}>{children}</Animated.View>;
}
/** Буква, которая убегает. Сначала приседает, потом летит по дуге и у самого места раскрывается вещью. Новая вырастает из C. */
export function Runner({ i, x, y, from, run, born, children }: { i: number; x: number; y: number; from: number; run: Run | null; born: number; children: ReactNode }) {
  const far = useSharedValue(0), grow = useSharedValue(born ? 0 : 1);
  useEffect(() => { if (run) far.value = withDelay(run.late, withTiming(1, { duration: run.time, easing: Easing.bezier(0.45, 0.05, 0.4, 1) })); }, [run, far]);
  useEffect(() => { if (!born) return; far.value = 0; grow.value = 0; grow.value = withDelay(120 + i * 60, withTiming(1, { duration: 560, easing: SOFT })); }, [born, i, far, grow]);
  const style = useAnimatedStyle(() => {
    const p = far.value, g = grow.value;
    if (run && p > 0) {
      const sit = Math.min(1, p / 0.16), fly = Math.max(0, (p - 0.16) / 0.84), arc = Math.sin(fly * Math.PI), dip = p < 0.16 ? sit : Math.max(0, 1 - fly * 4);
      return { opacity: fly < 0.6 ? 1 : 1 - (fly - 0.6) / 0.4, transform: [{ translateX: x + run.dx * fly + run.bx * arc }, { translateY: y + run.dy * fly + run.by * arc + 5 * dip }, { rotate: `${run.turn * fly}deg` }, { scaleX: 1 + 0.18 * dip + 0.9 * fly }, { scaleY: 1 - 0.28 * dip + 0.9 * fly }] };
    }
    return { opacity: Math.min(1, g * 3), transform: [{ translateX: from + (x - from) * g }, { translateY: y }, { rotate: `${-50 * (1 - g)}deg` }, { scaleX: 0.1 + 0.9 * g }, { scaleY: 0.1 + 0.9 * g }] };
  }, [run, x, y, from]);
  return <Animated.View style={[PLACE, style]}>{children}</Animated.View>;
}
/** C остаётся: одна выходит на середину и подрастает. */
export function Lone({ x, y, mid, alone, children }: { x: number; y: number; mid: number; alone: boolean; children: ReactNode }) {
  const t = useSharedValue(alone ? 1 : 0); useEffect(() => { t.value = withDelay(alone ? 420 : 0, withTiming(alone ? 1 : 0, { duration: alone ? 900 : 620, easing: SOFT })); }, [alone, t]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x + (mid - x) * t.value }, { translateY: y }, { scale: 1 + 0.75 * t.value }] }), [x, y, mid]);
  return <Animated.View style={[PLACE, style]}>{children}</Animated.View>;
}

export function Sign({ char, look, size, box: BOX = FULL }: { char: string; look: Look; size: number; /** Клетка буквы. Мелким буквам большая не нужна. */ box?: number }) {
  const { ink: INK, back, dark } = useTheme(), PLAIN: Partial<Record<Look['fill'], string>> = { ink: INK, line: back, raw: dark ? '#8f9dff' : '#0000ee', acid: '#ff2b9d' };
  const [family, k] = FACES[look.face], f = look.fill, /** Свой у каждой буквы: иначе браузер берёт узор со спрятанного экрана, и буква пропадает. */ id = `sign-${useId().replace(/\W/g, '')}`, mid = BOX / 2, /** На чёрном тёмный снимок без контура пропадает. */ photo = f === 'fungi' || f === 'moth' || f === 'jacket2' || f === 'dusk', base = mid + size * 0.34;
  return (
    <Svg width={BOX} height={BOX}>
      {PLAIN[f] ? null : <Defs>
        {f === 'dots' ? <Pattern id={id} width={7} height={7} patternUnits="userSpaceOnUse"><Rect width={7} height={7} fill="#ffd400" /><Path d="M3.5 .6a2.9 2.9 0 1 0 .01 0z" fill="#e0004f" /></Pattern>
          : f === 'stitch' ? <Pattern id={id} width={8} height={8} patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><Rect width={8} height={8} fill="#5b2bd0" /><Rect width={3} height={8} fill="#ff2b7d" /></Pattern>
          : f === 'hatch' ? <Pattern id={id} width={4} height={4} patternUnits="userSpaceOnUse" patternTransform="rotate(-30)"><Rect width={4} height={4} fill={dark ? '#4a4d52' : '#9aa3a6'} /><Rect width={4} height={2.4} fill={INK} /></Pattern>
          : f === 'moss' ? <Pattern id={id} width={9} height={8} patternUnits="userSpaceOnUse"><Rect width={9} height={8} fill={dark ? '#3f8f2a' : '#2f6b1f'} /><Path d="M3 1.200a1.800 1.800 0 1 0 .01 0z" fill="#a9c94a" /></Pattern>
          : f === 'paint' ? <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset=".48" stopColor={dark ? '#e6cf8e' : '#a8925a'} /><Stop offset=".48" stopColor={dark ? '#0b0b0c' : '#17302f'} /><Stop offset=".54" stopColor={dark ? '#0b0b0c' : '#17302f'} /><Stop offset=".54" stopColor={dark ? '#4fb8b0' : '#235f5e'} /></LinearGradient>
          : f === 'holo' ? <LinearGradient id={id} x1="0" y1="0" x2="1" y2=".6"><Stop offset="0" stopColor="#0a7cff" /><Stop offset=".5" stopColor="#ff2b9d" /><Stop offset="1" stopColor="#ff8a1c" /></LinearGradient>
          : <Pattern id={id} width={BOX} height={BOX} patternUnits="userSpaceOnUse"><Image href={ASSETS[`photos/${f}` as 'photos/moth']} width={BOX} height={BOX} preserveAspectRatio="xMidYMid slice" />{dark ? <Rect width={BOX} height={BOX} fill="#ffffff" fillOpacity={0.22} /> : null}</Pattern>}
      </Defs>}
      <Letter x={mid} y={base} textAnchor="middle" fontFamily={family} fontSize={size * k} fill={PLAIN[f] ?? `url(#${id})`} stroke={f === 'line' ? INK : photo && dark ? '#ffffffcc' : 'none'} strokeWidth={f === 'line' ? 1.6 : photo && dark ? 1.2 : 0}>{char}</Letter>
      {f === 'raw' ? <Rect x={mid - size * 0.24} y={base + size * 0.1} width={size * 0.48} height={2.5} fill={PLAIN.raw} /> : null}
    </Svg>
  );
}
