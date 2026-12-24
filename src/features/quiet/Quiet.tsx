// Тишина: место за C. Экран как вход, но слово здесь не меняется, а дышит: расходится на вдохе и сходится на выдохе, и с каждым выдохом отпускает одну вещь.
// Нет счёта дней, серий и напоминаний. Это не лечение, и пользы экран не обещает. Каркас: остальное решат Микита и Матвей.
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { Easing, useSharedValue, withTiming } from 'react-native-reanimated';
import { useTheme } from '@/core/design/theme';
import { words } from '@/core/i18n';
import { Clear, Gel, Glass, IconButton, Press, T } from '@/core/ui';
import { Stage } from '@/features/worlds/Stage';
import type { Fill } from '@/features/worlds/letters';
import { TONES, useTone } from './tone';

const useT = words({
  uk: {
    title: 'Тиша', back: 'Назад', rest: 'Вдих, коли слово росте.\nВидих, коли збирається.', start: 'Дихати', deep: 'Глибоко, із затримкою', tone: 'Звук', stop: 'Зупинити', in: 'Вдих', out: 'Видих', hold: 'Не дихай, скільки комфортно', keep: 'Затримай вдих', breathe: 'Вдихнути', of: (n: number) => `${n} з 30`, sec: (n: number) => `${n} с`,
    warn: 'Перед початком', warnText: '30 глибоких вдихів, потім затримка. Тільки сидячи або лежачи. Ніколи у воді, у ванні чи за кермом: можна знепритомніти. Не роби цього при епілепсії, хворобах серця, високому тиску та вагітності. Паморочиться в голові або погано: зупинись і дихай як завжди.', got: 'Зрозуміло, почати', no: 'Не зараз',
    ears: 'Потрібні навушники: у кожне вухо йде свій тон.\nПочни з малої гучності.', alpha: 'Альфа, 10 Гц', theta: 'Тета, 6 Гц', done: 'Готово', fail: 'Звук не відкрився. Спробуй ще раз',
  },
  ru: {
    title: 'Тишина', back: 'Назад', rest: 'Вдох, когда слово растёт.\nВыдох, когда собирается.', start: 'Дышать', deep: 'Глубоко, с задержкой', tone: 'Звук', stop: 'Остановить', in: 'Вдох', out: 'Выдох', hold: 'Не дыши, сколько комфортно', keep: 'Задержи вдох', breathe: 'Вдохнуть', of: (n: number) => `${n} из 30`, sec: (n: number) => `${n} с`,
    warn: 'Перед началом', warnText: '30 глубоких вдохов, потом задержка. Только сидя или лёжа. Никогда в воде, в ванне или за рулём: можно потерять сознание. Не делай этого при эпилепсии, болезнях сердца, высоком давлении и беременности. Кружится голова или плохо: остановись и дыши как обычно.', got: 'Понятно, начать', no: 'Не сейчас',
    ears: 'Нужны наушники: в каждое ухо идёт свой тон.\nНачни с малой громкости.', alpha: 'Альфа, 10 Гц', theta: 'Тета, 6 Гц', done: 'Готово', fail: 'Звук не открылся. Попробуй ещё раз',
  },
});
/** Спокойные начинки: без кислотного, гороха и сбоя. */
const SOFT: readonly Fill[] = ['ink', 'ink', 'line', 'paint', 'moss', 'moth', 'fungi'], LAST = 30;
type Mode = 'rest' | 'calm' | 'warn' | 'deep' | 'tone';
type Phase = 'in' | 'out' | 'hold' | 'keep';
export function Quiet() {
  const t = useT(), c = useTheme(), [mode, setMode] = useState<Mode>('rest'), [phase, setPhase] = useState<Phase>('in'), [n, setN] = useState(1), [sec, setSec] = useState(0), [puff, setPuff] = useState(0), [tone, setTone] = useTone(t.fail), breath = useSharedValue(0), deep = mode === 'deep', inMs = deep ? 1800 : 4000, outMs = deep ? 1600 : 6000;
  useEffect(() => {
    const to = (v: number, ms: number) => { breath.value = withTiming(v, { duration: ms, easing: Easing.inOut(Easing.sin) }); }, later = (f: () => void, ms: number) => { const id = setTimeout(f, ms); return () => clearTimeout(id); };
    if (phase === 'in') { to(1, inMs); return later(() => setPhase('out'), inMs); }
    if (phase === 'out') { to(0, outMs); if (!deep) setPuff((v) => v + 1); return later(() => { if (deep && n >= LAST) setPhase('hold'); else { setN((v) => v + 1); setPhase('in'); } }, outMs); }
    setSec(0); const id = setInterval(() => setSec((v) => v + 1), 1000), end = phase === 'keep' ? later(() => { setMode('rest'); setN(1); setPhase('out'); }, 15_000) : undefined; to(phase === 'keep' ? 1 : 0, 900); return () => { clearInterval(id); end?.(); };
  }, [phase, n, deep, inMs, outMs, breath]);
  const begin = (m: Mode) => { setN(1); setPhase('in'); setMode(m); }, on = mode === 'calm' || deep;
  const line = mode === 'tone' ? t.ears : mode === 'warn' ? ' ' : !on ? t.rest : `${phase === 'in' ? t.in : phase === 'out' ? t.out : phase === 'hold' ? t.hold : t.keep}${!deep ? '' : phase === 'hold' || phase === 'keep' ? `\n${t.sec(sec)}` : `\n${t.of(Math.min(n, LAST))}`}`, scenes = useMemo(() => [{ word: t.title, line, kind: 'quiet' as const }], [t, line]);
  return (
    <Stage scenes={scenes} rule="breath" breath={breath} puff={puff} fills={SOFT} corners={<IconButton name="back" label={t.back} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />}>
      {mode === 'warn' ? <Glass style={{ gap: 12, backgroundColor: c.back }}><T look="title">{t.warn}</T><T>{t.warnText}</T><Gel title={t.got} onPress={() => begin('deep')} /><Clear title={t.no} onPress={() => setMode('rest')} /></Glass>
        : mode === 'tone' ? <>
          <View style={{ flexDirection: 'row', gap: 9 }}>{TONES.map((x) => { const B = tone === x.id ? Gel : Clear; return <View key={x.id} style={{ flex: 1 }}><B title={t[x.id]} label={tone === x.id ? `${t[x.id]}. ${t.stop}` : t[x.id]} onPress={() => setTone(tone === x.id ? null : x.id)} /></View>; })}</View>
          <Link title={t.done} onPress={() => setMode('rest')} />
        </> : on ? <>{phase === 'hold' ? <Gel title={t.breathe} onPress={() => setPhase('keep')} /> : null}<Link title={t.stop} onPress={() => begin('rest')} /></>
        : <>
          <Gel title={t.start} onPress={() => begin('calm')} />
          <View style={{ flexDirection: 'row', gap: 9 }}><View style={{ flex: 1 }}><Clear title={t.deep} onPress={() => setMode('warn')} /></View><View style={{ flex: 1 }}><Clear title={tone ? `${t.tone}: ${t[tone]}` : t.tone} onPress={() => setMode('tone')} /></View></View>
        </>}
    </Stage>
  );
}
function Link({ title, onPress }: { title: string; onPress: () => void }) { return <Press label={title} onPress={onPress} style={{ minHeight: 46, alignItems: 'center', justifyContent: 'center' }}><T look="bold" size={15} style={{ textDecorationLine: 'underline' }}>{title}</T></Press>; }
