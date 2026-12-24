// Летающий фон главного экрана: слова, вещи и абстракции. Он тише связей: дальше, бледнее и медленнее.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useFrameCallback, useSharedValue, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useRows } from '@/core/data/query';
import { useTheme } from '@/core/design/theme';
import { useLang, pickLang, type Lang } from '@/core/i18n';
import { ALL, Alive, ThingArt, canSpell, type Suit } from '@/core/ui';
import { upper } from './looks';

/** Поворот меняет, по какой связи собран фон. */
export const LENSES = ['theme', 'color', 'sound', 'author'] as const;
export type Lens = (typeof LENSES)[number];
const HUES: Record<Lang, string[]> = { ru: ['Янтарь', 'Уголь', 'Малина', 'Ржавчина', 'Мел', 'Лёд'], uk: ['Бурштин', 'Вугілля', 'Малина', 'Іржа', 'Крейда', 'Лід'] };
const NOISE: Record<Lang, string[]> = { ru: ['Гул', 'Шорох', 'Бит', 'Эхо', 'Тишина', 'Голос'], uk: ['Гул', 'Шурхіт', 'Біт', 'Луна', 'Тиша', 'Голос'] };

function useWords(lens: Lens) {
  const lang = useLang((s) => s.lang), topics = useRows('topics', { limit: 40 }).data, people = useRows('profiles', { where: { status: 'member' }, limit: 30 }).data;
  return useMemo(() => {
    const all = lens === 'theme' ? (topics ?? []).map((t) => pickLang(t, lang)) : lens === 'author' ? (people ?? []).map((p) => p.name) : lens === 'color' ? HUES[lang] : NOISE[lang];
    const fit = all.map(upper).filter((w) => w.length > 1 && w.length < 13 && canSpell(w)); return fit.length ? fit : NOISE[lang].map(upper);
  }, [lens, lang, topics, people]);
}
/** Места по кругу от середины, а не вразброс: пустых углов и куч не бывает. */
const SEATS = [[0.16, 0.12, 0.9], [0.78, 0.07, 0.6], [0.9, 0.3, 1], [0.1, 0.36, 0.55], [0.22, 0.52, 1], [0.8, 0.5, 0.8], [0.12, 0.72, 0.7], [0.88, 0.7, 0.55], [0.3, 0.9, 0.95], [0.7, 0.93, 0.7], [0.5, 0.24, 0.5], [0.55, 0.76, 0.5]] as const;

export function Field({ W, H, lens, on, open, suits = ALL }: { suits?: Suit[]; W: number; H: number; lens: Lens; on: boolean; /** 0 всё собрано в C, 1 разлетелось. */ open: SharedValue<number> }) {
  const c = useTheme(), words = useWords(lens), things = useRows('things', { where: { state: 'live' }, order: [['live_at', 'desc']], limit: 5 }).data ?? [], arts = things.slice(0, 5), t = useSharedValue(0), [turn, setTurn] = useState(0);
  const clock = useFrameCallback((f) => { t.value += Math.min(50, f.timeSincePreviousFrame ?? 16) / 1000; }, false);
  useEffect(() => { clock.setActive(on && !c.calm); return () => clock.setActive(false); }, [on, c.calm, clock]);
  useEffect(() => { if (!on || c.calm) return; const id = setInterval(() => setTurn((n) => n + 1), 2600); return () => clearInterval(id); }, [on, c.calm]);
  let art = 0, word = 0;
  return (
    <View pointerEvents="none" accessible={false} aria-hidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      {SEATS.map(([x, y, z], i) => {
        const kind = i % 4 === 1 ? 'art' : i % 4 === 3 ? 'shape' : 'word', thing = kind === 'art' ? arts[art++ % Math.max(1, arts.length)] : null, text = kind === 'word' ? words[(word++ * 3 + LENSES.indexOf(lens)) % words.length] : '';
        const h = 26 + 40 * z, w = Math.min(W * 0.62, h * text.length * 0.78);
        return (
          <Drift key={i} x={x * W} y={y * H} i={i} z={z} W={W} H={H} t={t} open={open} dim={0.15 + 0.2 * z}>
            {thing ? <ThingArt thing={thing} width={70 + 60 * z} max={90 + 60 * z} /> : kind === 'word' && text ? <Alive text={text} w={w} h={h} seed={i * 5 + 3} suits={suits} turn={Math.floor((turn + i) / SEATS.length)} /> : <Shape kind={i + turnOf(turn, i)} size={60 + 80 * z} />}
          </Drift>
        );
      })}
    </View>
  );
}
const turnOf = (turn: number, i: number) => Math.floor((turn + i * 2) / 7);

function Drift({ x, y, i, z, W, H, t, open, dim, children }: { x: number; y: number; i: number; z: number; W: number; H: number; t: SharedValue<number>; open: SharedValue<number>; dim: number; children: ReactNode }) {
  const way = i % 2 ? 1 : -1, vx = way * (5 + 9 * z), sway = 10 + 14 * z, M = 130;
  const style = useAnimatedStyle(() => {
    const span = W + 2 * M, raw = (((x + vx * t.value + M) % span) + span) % span - M, yy = y + Math.sin(t.value * 0.16 + i * 1.7) * sway, o = open.value;
    // У самого края предмет тает, поэтому переход с края на край не виден.
    const edge = Math.min(1, Math.max(0, (raw + M) / 70), Math.max(0, (W + M - raw) / 70));
    return { opacity: dim * Math.min(1, o) * edge, transform: [{ translateX: W / 2 + (raw - W / 2) * o }, { translateY: H / 2 + (yy - H / 2) * o }, { rotate: `${way * 5 + Math.sin(t.value * 0.11 + i) * 6 + (1 - o) * 90 * way}deg` }, { scale: 0.2 + 0.8 * o }] };
  }, [x, y, i, z, W, H, dim]);
  return <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, style]}><View style={{ transform: [{ translateX: '-50%' }, { translateY: '-50%' }] }}>{children}</View></Animated.View>;
}
/** Абстракции: по одной от каждого правила. Кольца, окна, стежок, касание, сбой. */
export function Shape({ kind, size }: { kind: number; size: number }) {
  const { ink } = useTheme(), k = kind % 5;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {k === 0 ? [46, 36, 26, 16, 6].map((r) => <Circle key={r} cx={50} cy={50} r={r} fill="none" stroke="#ffc21a" strokeWidth={4.5} />)
        : k === 1 ? [0, 1, 2, 3].map((n) => <Rect key={n} x={4 + n * 13} y={4 + n * 9} width={92 - n * 24} height={92 - n * 22} fill={['#2f7bff', '#bfe0ff', '#ffcf3f', ink][n]} />)
        : k === 2 ? [20, 40, 60, 80].map((y) => <Path key={y} d={`M2 ${y}C30 ${y - 26} 60 ${y + 26} 98 ${y - 4}`} fill="none" stroke="#ff6a45" strokeWidth={5} strokeDasharray="12 9" strokeLinecap="round" />)
        : k === 3 ? <><Circle cx={36} cy={42} r={32} fill="#ff7fb6" /><Circle cx={64} cy={56} r={32} fill="#5fa8ff" fillOpacity={0.8} /><Path d="M53 15A32 32 0 0 1 47 83 32 32 0 0 1 53 15z" fill="#7a2cff" /></>
        : [8, 22, 30, 46, 58, 66, 84].map((y, n) => <Rect key={y} x={(n * 37) % 40} y={y} width={30 + ((n * 53) % 50)} height={n % 2 ? 4 : 9} fill={n % 3 ? ink : '#ff1f6b'} />)}
    </Svg>
  );
}
