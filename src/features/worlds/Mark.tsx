// Имя на входе. «project C» стоит и не меняется. «(reativity)» к нему не приклеено: буквы плавают сами, переодеваются и собираются снова.
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useFrameCallback, useSharedValue, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Pattern, Rect, Stop, Text as Letter } from 'react-native-svg';
import { APP } from '@/core/config';
import { FONT } from '@/core/design/tokens';
import { T } from '@/core/ui';
import { rng } from './suits';

/** Шрифт, поправка кегля и ширина: буквы разных семей стоят вровень. */
const FACES = [['dela', 0.8, 1.32], ['unbounded', 0.78, 1.34], ['yeseva', 0.98, 1], ['handjet', 1.22, 0.86], ['pangolin', 1.02, 1], [FONT.big, 1.3, 0.72], [FONT.handBold, 1.05, 0.95], [FONT.bold, 1, 1.02]] as const;
const FILLS = ['ink', 'dots', 'stitch', 'line', 'paint', 'holo', 'hatch', 'raw', 'moss', 'acid'] as const;
const WIDE: Record<string, number> = { '(': 0.36, ')': 0.36, r: 0.42, e: 0.56, a: 0.56, c: 0.52, t: 0.42, i: 0.3, v: 0.54, y: 0.54 };
const WORD = [...'(reativity)'], POSES = [[0.5, 0.88, -3, 1], [0.42, 0.12, 5, 0.92], [0.56, 0.91, 4, 1.02], [0.6, 0.09, -6, 0.9], [0.46, 0.86, -8, 0.96]] as const;
type Look = { face: number; fill: (typeof FILLS)[number] };
const roll = (): Look => ({ face: (Math.random() * FACES.length) | 0, fill: FILLS[(Math.random() * FILLS.length) | 0] });

export function Mark({ width, height, calm }: { width: number; height: number; calm: boolean }) {
  const size = Math.min(48, width * 0.125), [looks, setLooks] = useState<Look[]>(() => WORD.map(roll));
  useEffect(() => { if (calm) return; const id = setInterval(() => setLooks((all) => { const next = [...all]; for (let i = 0, n = Math.random() < 0.12 ? 4 : 1; i < n; i++) next[(Math.random() * all.length) | 0] = roll(); return next; }), 420); return () => clearInterval(id); }, [calm]);
  // Ширина букв меняется вместе с одеждой, поэтому строка каждый раз раскладывается заново.
  const { spots, fit } = useMemo(() => { const w = looks.map((l, i) => WIDE[WORD[i]] * size * FACES[l.face][1] * FACES[l.face][2] + 3), sum = w.reduce((s, v) => s + v, 0), k = Math.min(1.2, (width * 0.9) / sum); let x = -sum / 2; return { fit: k, spots: w.map((v) => { const at = (x + v / 2) * k; x += v; return at; }) }; }, [looks, size, width]);
  const seat = useSharedValue(spots), hand = useSharedValue<[number, number, number]>([0, 0, -9]), clock = useSharedValue(0);
  const start = useMemo(() => { const r = rng(5); return WORD.map((_, i) => (calm ? place(spots[i], width, height, 0) : { x: r() * width, y: r() * height, u: 0, v: 0, a: 0 })); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const at = useSharedValue(start), turn = useSharedValue({ pose: 0, until: 6.5, loose: 0 });
  useEffect(() => { seat.value = spots; if (calm) at.value = WORD.map((_, i) => place(spots[i], width, height, 0)); }, [spots, calm, width, height, seat, at]);
  useFrameCallback((f) => {
    'worklet';
    const k = Math.min(2, (f.timeSincePreviousFrame ?? 16.7) / 16.7), t = f.timeSinceFirstFrame / 1000; clock.value = t;
    // Раз в несколько секунд слово отпускает буквы и собирается в другом месте.
    if (t > turn.value.until) turn.value = { pose: (turn.value.pose + 1 + Math.floor(Math.random() * (POSES.length - 1))) % POSES.length, until: t + 6.5, loose: t + 1.1 };
    const far = t < turn.value.loose, touch = t - hand.value[2] < 0.5;
    at.value = at.value.map((q, i) => {
      const h = place(seat.value[i], width, height, turn.value.pose), a = i * 1.9, x = h.x + Math.sin(t * 0.9 + a) * (far ? 64 : 4), y = h.y + Math.cos(t * 1.15 + a * 1.7) * (far ? 80 : 6), pull = far ? 0.004 : 0.011 + (i % 3) * 0.003;
      let u = q.u + (x - q.x) * pull * k, v = q.v + (y - q.y) * pull * k;
      if (touch) { const dx = q.x - hand.value[0], dy = q.y - hand.value[1], d = Math.hypot(dx, dy) || 1; if (d < 96) { u += (dx / d) * (96 - d) * 0.05 * k; v += (dy / d) * (96 - d) * 0.05 * k; } }
      u *= 0.9 ** k; v *= 0.9 ** k; return { x: q.x + u * k, y: q.y + v * k, u, v, a: h.a + Math.sin(t * 0.8 + a) * 7 + u * 3 };
    });
  }, !calm);
  const feel = (e: { nativeEvent: { locationX: number; locationY: number } }) => { hand.value = [e.nativeEvent.locationX, e.nativeEvent.locationY, clock.value]; };
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={APP.name} onTouchStart={feel} onTouchMove={feel} style={{ width, height, alignSelf: 'center' }}>
      <View pointerEvents="none" style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}><T numberOfLines={1} adjustsFontSizeToFit color="#14171a" style={{ fontFamily: FONT.big, fontSize: Math.min(118, width * 0.31), lineHeight: Math.min(124, width * 0.33) }}>{APP.short}</T></View>
      {WORD.map((c, i) => <Swim key={i} at={at} i={i} fit={fit}><Sign char={c} look={looks[i]} size={size} /></Swim>)}
    </View>
  );
}
function place(seat: number, W: number, H: number, pose: number) { 'worklet'; const [px, py, deg, s] = POSES[pose], a = deg / 57.3; return { x: px * W * 0.2 + W * 0.4 + Math.cos(a) * seat * s, y: py * H + Math.sin(a) * seat * s, u: 0, v: 0, a: deg as number }; }

type Spot = { x: number; y: number; u: number; v: number; a: number };
const BOX = 84;
function Swim({ at, i, fit, children }: { at: SharedValue<Spot[]>; i: number; fit: number; children: React.ReactNode }) {
  const style = useAnimatedStyle(() => { const q = at.value[i]; return { transform: [{ translateX: q.x - BOX / 2 }, { translateY: q.y - BOX / 2 }, { rotate: `${q.a}deg` }, { scale: fit }] }; }, [fit]);
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: BOX, height: BOX }, style]}>{children}</Animated.View>;
}
function Sign({ char, look, size }: { char: string; look: Look; size: number }) {
  const [family, k] = FACES[look.face], id = `f-${look.fill}`, f = look.fill, paint = f === 'ink' ? '#14171a' : f === 'line' ? '#fffdf6' : f === 'raw' ? '#0000ee' : f === 'acid' ? '#ff2b9d' : `url(#${id})`;
  return (
    <Svg width={BOX} height={BOX}>
      <Defs>
        {f === 'dots' ? <Pattern id={id} width={7} height={7} patternUnits="userSpaceOnUse"><Rect width={7} height={7} fill="#ffd400" /><Path d="M3.5 .6a2.9 2.9 0 1 0 .01 0z" fill="#e0004f" /></Pattern>
          : f === 'stitch' ? <Pattern id={id} width={8} height={8} patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><Rect width={8} height={8} fill="#5b2bd0" /><Rect width={3} height={8} fill="#ff2b7d" /></Pattern>
          : f === 'hatch' ? <Pattern id={id} width={4} height={4} patternUnits="userSpaceOnUse" patternTransform="rotate(-30)"><Rect width={4} height={4} fill="#9aa3a6" /><Rect width={4} height={2.4} fill="#14171a" /></Pattern>
          : f === 'moss' ? <Pattern id={id} width={9} height={8} patternUnits="userSpaceOnUse"><Rect width={9} height={8} fill="#2f6b1f" /><Path d="M3 1.200a1.800 1.800 0 1 0 .01 0z" fill="#a9c94a" /></Pattern>
          : f === 'paint' ? <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset=".48" stopColor="#a8925a" /><Stop offset=".48" stopColor="#17302f" /><Stop offset=".54" stopColor="#17302f" /><Stop offset=".54" stopColor="#235f5e" /></LinearGradient>
          : f === 'holo' ? <LinearGradient id={id} x1="0" y1="0" x2="1" y2=".6"><Stop offset="0" stopColor="#0a7cff" /><Stop offset=".5" stopColor="#ff2b9d" /><Stop offset="1" stopColor="#ff8a1c" /></LinearGradient> : null}
      </Defs>
      <Letter x={BOX / 2} y={BOX / 2 + size * 0.34} textAnchor="middle" fontFamily={f === 'raw' ? 'serif' : family} fontSize={size * (f === 'raw' ? 1.08 : k)} fill={paint} stroke={f === 'line' ? '#14171a' : 'none'} strokeWidth={f === 'line' ? 1.6 : 0} textDecoration={f === 'raw' ? 'underline' : 'none'}>{char}</Letter>
    </Svg>
  );
}
