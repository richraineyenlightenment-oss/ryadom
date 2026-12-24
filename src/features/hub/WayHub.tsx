// Мир направления: такой же хаб, но живёт по своему правилу. Слушать это колебание, Смотреть кадр и свет, Делать след руки, Вместе касание.
import { Redirect, router, useIsFocused, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withDelay, withSpring, type SharedValue } from 'react-native-reanimated';
import { useTheme } from '@/core/design/theme';
import { CLIP, SIZE } from '@/core/design/tokens';
import { useLang, words } from '@/core/i18n';
import { hrefOf, wayOf, type Way } from '@/core/places';
import { Alive, useDock, useGate, useInsets, useTurns } from '@/core/ui';
import { usePlayer, useTrack } from '@/features/music/player';
import { Field } from './Field';
import { Frames } from './Frames';
import { Touches } from './Touches';
import { Traces } from './Traces';
import { twist } from './turn';
import { useHub } from './state';
import type { Genre } from '@/core/ui/alive/suits';
import { CAPTION, Row, heightOf } from './Row';
import { Strings, useSway, type Sway } from './Strings';
import { TINT, dressing, lines, suitsOf, upper } from './looks';

const useT = words({ uk: { soon: 'Будується' }, ru: { soon: 'Строится' } });
export function WayHub() { const way = wayOf(useLocalSearchParams<{ way: string }>().way); return way ? <World key={way.id} way={way} /> : <Redirect href="/" />; }

/** Насколько громко сейчас играет: берём волну самого трека в этой секунде. */
function useVolume() {
  const track = useTrack(); return usePlayer((s) => { if (!s.playing) return 0; const w = track?.wave, k = s.duration ? s.time / s.duration : 0; return Math.max(0.35, w?.length ? w[Math.min(w.length - 1, Math.floor(k * w.length))] / 100 : 0.6); });
}
function World({ way }: { way: Way }) {
  const c = useTheme(), t = useT(), ins = useInsets(), dock = useDock((s) => s.height), lang = useLang((s) => s.lang), here = useIsFocused(), passing = useGate((s) => !!s.pass), [size, setSize] = useState({ w: 0, h: 0 }), on = here && !passing, n = way.places.length, turns = useTurns(n + 1, on && !c.calm, 1500);
  const [mood, setMood] = useState(0), kick = useHub((s) => s.kick), lens = useHub((s) => s.lens), sway = useSway(on, useVolume()), come = useSharedValue(c.calm ? 1 : 0), name = upper(way[lang]), first = dressing(way.id, lines(way.places[0][lang][0]).join(' '));
  useEffect(() => { if (c.calm) { come.value = 1; return; } if (here) { come.value = 0; come.value = withDelay(80, withSpring(1, { damping: 17, stiffness: 70 })); } }, [here, c.calm, come]);
  const { w: W, h: H } = size, top = ins.top + 76, room = H - SIZE.tabs - ins.bottom - dock - 10 - top, text = way.places.map((p) => lines(p[lang][0])), rows = text.reduce((s, x) => s + x.length, 0), gap = Math.max(12, Math.min(26, room * 0.03)), h = Math.min(104, (room - gap * (n - 1) - n * CAPTION - (rows - n) * 8) / rows), used = text.reduce((s, x) => s + heightOf(x.length, h), 0) + gap * (n - 1);
  const pluck = (e: { x: number; y: number }) => { 'worklet'; sway.x.value = e.x; sway.y.value = e.y; sway.hit.value = Math.min(1.4, sway.hit.value + 0.22); };
  const spin = Gesture.Rotation().onEnd((e) => { if (Math.abs(e.rotation) > 0.35) runOnJS(twist)(1); });
  const touch = Gesture.Pan().minDistance(8).onBegin((e) => { pluck(e); }).onUpdate((e) => { pluck(e); });
  let y = top + Math.max(0, (room - used) / 2);
  return (
    <GestureDetector gesture={Gesture.Simultaneous(touch, spin)}>
      <View collapsable={false} testID={`way-${way.id}`} onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} style={{ flex: 1, backgroundColor: c.back, ...CLIP }}>
        {W && h > 14 ? <>
          {way.id === 'listen' ? <Strings W={W} H={H - SIZE.tabs} genre={first.names[mood % first.names.length] as Genre} sway={sway} /> : way.id === 'see' ? <Frames W={W} H={H - SIZE.tabs} sway={sway} /> : way.id === 'make' ? <Traces W={W} H={H - SIZE.tabs} sway={sway} /> : way.id === 'together' ? <Touches W={W} H={H - SIZE.tabs} sway={sway} /> : <Field W={W} H={H - SIZE.tabs} lens={lens} on={on} open={come} />}
          <View accessible accessibilityRole="header" accessibilityLabel={way[lang]} style={{ position: 'absolute', left: 16, top: ins.top + 14 }}><Alive text={name} w={Math.min(W - 32, way[lang].length * 25)} h={36} suits={suitsOf(way.id, name)} turn={turns[n] + kick} seed={7} /></View>
          {way.places.map((p, i) => {
            const at = y, w = W - 32; y += heightOf(text[i].length, h) + gap;
            return <Shake key={p.id} i={i} x={16} y={at} sway={sway} come={come} loose={way.id === 'listen'} mid={H / 2 - at}><Row text={text[i]} label={p[lang][0]} note={p.go ? p[lang][1] : `${t.soon} · ${p[lang][1]}`} x={16} y={at} w={w} h={h} suits={suitsOf(way.id, text[i].join(' '))} turn={turns[i] + kick} seed={i * 4 + 1} tint={TINT[way.id]} onSuit={i ? undefined : setMood} onGo={() => router.navigate(hrefOf(p) as Href)} /></Shake>;
          })}
        </> : null}
      </View>
    </GestureDetector>
  );
}
/** Слово стоит на струнах: дрожит вместе с ними, но места не теряет. */
function Shake({ i, x, y, mid, sway, come, loose, children }: { /** Дрожат только слова мира, где всё колеблется. */ loose: boolean; i: number; x: number; y: number; mid: number; sway: Sway; come: SharedValue<number>; children: ReactNode }) {
  const style = useAnimatedStyle(() => { const q = Math.max(0, Math.min(1, come.value * 1.4 - i * 0.12)), near = Math.exp(-(((y + 50 - sway.y.value) / 110) ** 2)), k = loose ? 2.2 * sway.level.value + 5 * sway.hit.value * near : 0; return { opacity: Math.min(1, q * 2), transform: [{ translateY: Math.sin(sway.t.value * 19 + i) * k * 0.5 + (mid * 0.6) * (1 - q) }, { scaleX: 0.5 + 0.5 * q }, { scaleY: (0.5 + 0.5 * q) * (1 + Math.sin(sway.t.value * 11 + i * 2) * k * 0.006) }] }; }, [i, y, mid, loose]);
  return <Animated.View style={[{ position: 'absolute', left: x, top: y }, style]}>{children}</Animated.View>;
}
