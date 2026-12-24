// Экран по образцу входа: пусто, одно живое слово из разных букв, строка под ним и внизу ясные кнопки. Из слова вылетают вещи.
// Так устроены главный, четыре направления, «Я» и «Тишина». Отличается только то, как ведёт себя слово: у каждого места своё правило.
import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useFrameCallback, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import type { Row } from '@/core/db/types';
import { useTheme } from '@/core/design/theme';
import { CLIP } from '@/core/design/tokens';
import { T, useDock, useGate, useInsets, useWidth } from '@/core/ui';
import { Living } from './Living';
import { Lone, Runner, shuffle, useSignFonts, type Run } from './Mark';
import { Sea, bloom, type Bloom, type Kind } from './Sea';
import { landing } from './arrive';
import { FILLS, lay, wearAny, type Fill, type Look } from './letters';

/** see: по буквам идёт свет. listen: слово качается волной. make: буквы по одной берут и кладут рукой. together: соседние тянутся друг к другу. still: стоит. breath: дышит. */
export type Rule = 'see' | 'listen' | 'make' | 'together' | 'still' | 'breath';
export interface Scene { word: string; line: string; kind: Kind }
interface Props {
  /** Одно слово или несколько: тогда они сменяют друг друга, и каждый раз остаётся C. */ scenes: Scene[]; rule: Rule; onScene?: (i: number) => void;
  /** Углы сверху: назад, «Я», настройки. */ corners?: ReactNode; /** Кнопки внизу. */ children?: ReactNode; /** Снизу стоит панель вкладок. */ under?: number;
  /** Вещи самого человека вместо общих. */ own?: Row<'things'>[]; /** 0…1, дыхание снаружи. */ breath?: SharedValue<number>; /** Сменилось: выпустить одну вещь. */ puff?: number;
  fills?: readonly Fill[]; /** Громкость того, что играет. */ level?: number; /** Нажали на слово, вместо отклика по правилу. */ onWord?: () => void; /** Поверх открыто другое: замереть. */ hold?: boolean;
}
/** Девять мест вокруг слова: пять над ним, четыре между строкой и кнопками. */
const ABOVE = [[0.17, 0.42], [0.5, 0.22], [0.83, 0.46], [0.33, 0.78], [0.69, 0.76]], BELOW = [[0.14, 0.34], [0.86, 0.3], [0.37, 0.6], [0.65, 0.64]], HIGH = 112, MOST = 86;

export function Stage({ scenes, rule, onScene, corners, children, under = 0, own, breath, puff = 0, fills = FILLS, level = 0, onWord, hold }: Props) {
  useSignFonts();
  const c = useTheme(), ins = useInsets(), dock = useDock((s) => s.height), W = useWidth(), { height } = useWindowDimensions(), focus = useIsFocused(), here = useGate((s) => !s.pass) && focus && !hold, calm = c.calm, many = scenes.length > 1;
  const [H, setH] = useState(height), [foot, setFoot] = useState(200), [from] = useState(landing), [n, setN] = useState(0), scene = scenes[n % scenes.length], chars = useMemo(() => [...scene.word], [scene.word]);
  const [looks, setLooks] = useState<Look[]>(() => chars.map((ch, i) => (i === 0 && from ? from.look : wearAny(ch, fills)))), [runs, setRuns] = useState<(Run | null)[]>([]), [born, setBorn] = useState<number[]>([]), [alone, setAlone] = useState(!!from), [finds, setFinds] = useState<Bloom[]>([]);
  // Слово сменилось снаружи (язык, имя): одеваем новые буквы сразу, без старых ширин.
  const worn = looks.length === chars.length ? looks : chars.map((ch, i) => looks[i] ?? wearAny(ch, fills));
  const top = ins.top + 64, end = H - foot - ins.bottom - dock - under, mid = top + (end - top) * 0.43, line = useMemo(() => lay(chars, worn, W - 40, MOST), [chars, worn, W]), text = mid + HIGH / 2 + 8;
  const live = useRef({ line, n: chars.length, mid, top, end, W, own }); useEffect(() => { live.current = { line, n: chars.length, mid, top, end, W, own }; });
  const seats = useCallback(() => { const { mid: m, top: a, end: b, W: w } = live.current, high = m - HIGH / 2 - a, gap = Math.max(40, b - m - HIGH / 2 - 64); return [...ABOVE.map(([x, y]) => ({ x: x * w, y: a + y * high })), ...BELOW.map(([x, y]) => ({ x: x * w, y: m + HIGH / 2 + 64 + y * gap }))]; }, []);
  const shown = useRef<Record<string, number>>({}), show = useCallback((at: { x: number; y: number; delay: number }[], kind: Kind, thing?: Row<'things'>) => setFinds((was) => [...was.slice(-9), ...at.map((s, i) => { return bloom(s.x, s.y, s.delay, kind, thing); })]), []);
  /** Буква i бежит на место s. */
  const run = (i: number, s: { x: number; y: number }, late: number): Run => { const { line: l, mid: m } = live.current, dx = s.x - 20 - l.at[i], dy = s.y - m, long = Math.hypot(dx, dy) || 1, bend = Math.random() < 0.5 ? -46 : 46; return { dx, dy, bx: (-dy / long) * bend, by: (dx / long) * bend, turn: (Math.random() - 0.5) * 300, late, time: 820 + Math.random() * 260 }; };

  // Буквы переодеваются по одной, как на входе. В «Тишине» ничего само не меняется.
  useEffect(() => {
    if (calm || !here || rule === 'breath') return;
    const id = setInterval(() => setLooks((a) => { const k = (Math.random() * a.length) | 0; return a.map((l, i) => (i === k && chars[i] ? wearAny(chars[i], fills) : l)); }), many ? 420 : 620); return () => clearInterval(id);
  }, [calm, here, rule, chars, fills, many]);

  // Несколько слов: сказал, разлетелся вещами, осталась C, из неё выросло следующее.
  const at = useRef(0), say = useRef(onScene); useEffect(() => { say.current = onScene; });
  useEffect(() => {
    if (!many || !here) return; let on = true; const ids: ReturnType<typeof setTimeout>[] = [], hold = (ms: number) => new Promise<void>((ok) => { ids.push(setTimeout(ok, ms)); });
    const grow = (k: number) => { at.current = k; const next = [...scenes[k % scenes.length].word]; setN(k); setRuns([]); setBorn(next.map((_, i) => k * 100 + i + 1)); setLooks((a) => next.map((ch, i) => (i === 0 && ch === 'C' ? a[0] : wearAny(ch, fills)))); setAlone(false); say.current?.(k % scenes.length); };
    (async () => {
      if (from && at.current === 0) { await hold(calm ? 0 : 620); if (!on) return; grow(0); } else { setRuns([]); setAlone(false); }
      while (on) {
        await hold(calm ? 5200 : 3400); if (!on) return;
        if (!calm) { const places = shuffle(seats()), kind = scenes[at.current % scenes.length].kind, go = Array.from({ length: live.current.n }, (_, i) => (i && i <= places.length ? run(i, places[i - 1], (i - 1) * 85) : null)); setRuns(go); setAlone(true); show(go.flatMap((r, i) => (r ? [{ ...places[i - 1], delay: r.late + r.time * 0.6 }] : [])), kind); await hold(2500); if (!on) return; }
        grow(at.current + 1);
      }
    })();
    return () => { on = false; ids.forEach(clearTimeout); };
  }, [many, here, calm, scenes]); // eslint-disable-line react-hooks/exhaustive-deps

  // Одно слово: оно остаётся на месте, а убегает то одна буква, то другая. На её месте вырастает новая.
  useEffect(() => {
    if (many || calm || !here || rule === 'breath') return; const later: ReturnType<typeof setTimeout>[] = [];
    const go = () => {
      const { n: size } = live.current, i = (Math.random() * size) | 0, s = shuffle(seats())[0], r = run(i, s, 0), now = Date.now(), mine = [...(live.current.own ?? [])].sort((x, y) => (shown.current[x.id] ?? 0) - (shown.current[y.id] ?? 0)).find((x) => now - (shown.current[x.id] ?? 0) > 8600);
      // Своя вещь на экране одна: пока она не ушла, второй раз не вылетает.
      if (own) { if (!mine) return; shown.current = { ...shown.current, [mine.id]: now }; }
      setRuns(Array.from({ length: size }, (_, k) => (k === i ? r : null))); show([{ ...s, delay: r.time * 0.6 }], scene.kind, mine);
      later.push(setTimeout(() => { setRuns([]); setBorn((b) => Array.from({ length: size }, (_, k) => (b[k] ?? 0) + (k === i ? 1 : 0))); }, r.time + 260));
    };
    const first = setTimeout(go, 1300), id = setInterval(go, 2700); return () => { clearInterval(id); clearTimeout(first); later.forEach(clearTimeout); setRuns([]); };
  }, [many, calm, here, rule, scene.kind, own?.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (puff && !calm) show([{ ...seats()[puff % 9], delay: 0 }], scene.kind); }, [puff]); // eslint-disable-line react-hooks/exhaustive-deps

  const clock = useSharedValue(0), hit = useSharedValue(0), loud = useSharedValue(0), tick = useFrameCallback((f) => { const dt = Math.min(50, f.timeSincePreviousFrame ?? 16) / 1000; clock.value += dt; hit.value *= Math.exp(-dt * 1.6); }, false);
  useEffect(() => { const on = here && !calm && rule !== 'still' && rule !== 'breath'; tick.setActive(on); return () => tick.setActive(false); }, [here, calm, rule, tick]);
  useEffect(() => { loud.value = withTiming(level, { duration: 260 }); }, [level, loud]);
  return (
    <View onLayout={(e) => setH(e.nativeEvent.layout.height)} style={{ flex: 1, backgroundColor: c.back, ...CLIP }}>
      <Sea calm={calm} finds={finds} room={mid - HIGH / 2} />
      <Pressable accessibilityRole="header" accessibilityLabel={many ? 'project C' : scene.word} onPress={() => { if (onWord) onWord(); else hit.value = withSpring(1, { damping: 9, stiffness: 260 }); }} style={{ position: 'absolute', left: 20, top: mid - HIGH / 2, width: W - 40, height: HIGH }}>
        <View pointerEvents="none" style={{ position: 'absolute', inset: 0 }}>
          {chars.map((ch, i) => {
            const letter = <Living char={many && alone && !i ? 'C' : ch} look={worn[i]} size={line.size} calm={calm} />;
            return <Bend key={many && !i ? 'c' : `${many ? n : 0}-${i}`} i={i} n={chars.length} x={line.at[i]} mid={(W - 40) / 2} rule={rule} clock={clock} hit={hit} loud={loud} breath={breath}>{many && !i ? <Lone x={line.at[0]} y={HIGH / 2} mid={(W - 40) / 2} alone={alone}>{letter}</Lone> : from && many && !born.length ? null : <Runner key={born[i] ?? 0} i={many ? i : 0} x={line.at[i]} y={HIGH / 2} from={many ? line.at[0] : line.at[i]} run={runs[i] ?? null} born={born[i] ?? 0}>{letter}</Runner>}</Bend>;
          })}
        </View>
      </Pressable>
      <View pointerEvents="none" style={{ position: 'absolute', left: 24, right: 24, top: text, minHeight: 52, alignItems: 'center' }}><T accessibilityLiveRegion={many ? 'none' : 'polite'} style={{ textAlign: 'center', fontSize: 19, lineHeight: 26, opacity: many && alone ? 0 : 1 }}>{scene.line}</T></View>
      <View style={{ position: 'absolute', left: 16, right: 16, top: ins.top + 14, flexDirection: 'row', justifyContent: 'space-between' }}>{corners}</View>
      <View onLayout={(e) => setFoot(e.nativeEvent.layout.height)} style={{ position: 'absolute', left: 16, right: 16, bottom: ins.bottom + dock + under + 20, gap: 9 }}>{children}</View>
    </View>
  );
}
/** Правило места: что слово делает само и как отвечает на касание. */
function Bend({ i, n, x, mid, rule, clock, hit, loud, breath, children }: { i: number; n: number; x: number; mid: number; rule: Rule; clock: SharedValue<number>; hit: SharedValue<number>; loud: SharedValue<number>; breath?: SharedValue<number>; children: ReactNode }) {
  // Точка нулевого размера в середине буквы: вокруг неё буква и поворачивается.
  const style = useAnimatedStyle(() => {
    const t = clock.value, h = hit.value;
    if (rule === 'listen') return { opacity: 1, transform: [{ translateY: Math.sin(t * 2.4 - i * 0.85) * (7 + 9 * loud.value) + Math.sin(t * 26 + i * 2) * 15 * h }, { rotate: `${Math.cos(t * 2.4 - i * 0.85) * 4}deg` }] };
    if (rule === 'see') { const p = ((t * 1.9) % (n + 3)) - 1.5, near = Math.max(h, Math.exp(-((i - p) ** 2) / 0.9)); return { opacity: 0.5 + 0.5 * near, transform: [{ translateY: -5 * near }, { rotate: '0deg' }] }; }
    if (rule === 'make') { const q = (t / 1.25 + 0.4) % n, k = Math.floor(q), up = k === i ? Math.sin((q - k) * Math.PI) : 0, lift = Math.max(up, h); return { opacity: 1, transform: [{ translateY: -22 * lift }, { rotate: `${Math.sin(Math.floor((t / 1.25 + 0.4 - i) / n) * 5 + i * 3) * 7 * (1 - up) + 9 * lift}deg` }] }; }
    if (rule === 'together') { const pull = (0.5 + 0.5 * Math.sin(t * 1.3 + Math.floor(i / 2))) * (1 + h), side = i % 2 ? -1 : 1; return { opacity: 1, transform: [{ translateX: side * 7 * pull }, { rotate: `${side * 8 * pull}deg` }] }; }
    if (rule === 'breath' && breath) { const b = breath.value; return { opacity: 0.8 + 0.2 * b, transform: [{ translateX: (x - mid) * (b - 1) * 0.38 }, { translateY: -Math.sin((i / Math.max(1, n - 1)) * Math.PI) * 14 * b }, { rotate: `${(i - (n - 1) / 2) * 2.4 * b}deg` }, { scale: 0.62 + 0.38 * b }] }; }
    return { opacity: 1, transform: [{ translateY: -12 * h * (i % 2 ? 1 : -1) }, { rotate: '0deg' }] };
  }, [i, n, x, mid, rule]);
  return <Animated.View style={[{ position: 'absolute', left: x, top: HIGH / 2, width: 0, height: 0 }, style]}><View style={{ position: 'absolute', left: -x, top: -HIGH / 2 }}>{children}</View></Animated.View>;
}
