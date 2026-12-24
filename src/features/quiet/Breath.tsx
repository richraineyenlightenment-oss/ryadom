// Дыхание по кругу. Круг растёт на вдохе и сжимается на выдохе. Это не лечение, и пользы экран не обещает.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useTheme } from '@/core/design/theme';
import { words } from '@/core/i18n';
import { Choice, Clear, Gel, Glass, T } from '@/core/ui';

const useT = words({
  uk: {
    pick: 'Яке дихання', calm: 'Спокійне', deep: 'Глибоке, з затримкою', calmText: 'Вдих 4 секунди, видих 6. Скільки хочеш.', deepText: '30 глибоких вдихів, потім затримка на видиху, скільки комфортно, і вдих на 15 секунд.', start: 'Почати', stop: 'Зупинити', in: 'Вдих', out: 'Видих', hold: 'Не дихай, скільки комфортно', keep: 'Затримай вдих', breathe: 'Вдихнути', ready: 'Готово', again: 'Ще коло', of: (n: number) => `${n} з 30`, sec: (n: number) => `${n} с`,
    warn: 'Перед початком', warnText: 'Тільки сидячи або лежачи. Ніколи у воді, у ванні чи за кермом: можна знепритомніти. Не роби цього при епілепсії, хворобах серця, високому тиску та вагітності. Паморочиться в голові або погано: зупинись і дихай як завжди.', got: 'Зрозуміло, почати', no: 'Не зараз',
  },
  ru: {
    pick: 'Какое дыхание', calm: 'Спокойное', deep: 'Глубокое, с задержкой', calmText: 'Вдох 4 секунды, выдох 6. Сколько хочешь.', deepText: '30 глубоких вдохов, потом задержка на выдохе, сколько комфортно, и вдох на 15 секунд.', start: 'Начать', stop: 'Остановить', in: 'Вдох', out: 'Выдох', hold: 'Не дыши, сколько комфортно', keep: 'Задержи вдох', breathe: 'Вдохнуть', ready: 'Готово', again: 'Ещё круг', of: (n: number) => `${n} из 30`, sec: (n: number) => `${n} с`,
    warn: 'Перед началом', warnText: 'Только сидя или лёжа. Никогда в воде, в ванне или за рулём: можно потерять сознание. Не делай этого при эпилепсии, болезнях сердца, высоком давлении и беременности. Кружится голова или плохо: остановись и дыши как обычно.', got: 'Понятно, начать', no: 'Не сейчас',
  },
});
type Stage = 'rest' | 'warn' | 'in' | 'out' | 'hold' | 'keep' | 'done';
const LAST = 30, SIZE = 250;
export function Breath() {
  const t = useT(), c = useTheme(), [kind, setKind] = useState<'calm' | 'deep'>('calm'), [stage, setStage] = useState<Stage>('rest'), [n, setN] = useState(1), [sec, setSec] = useState(0), p = useSharedValue(0), deep = kind === 'deep', inMs = deep ? 1800 : 4000, outMs = deep ? 1600 : 6000, on = stage !== 'rest' && stage !== 'warn' && stage !== 'done';
  useEffect(() => {
    const to = (v: number, ms: number) => { p.value = withTiming(v, { duration: ms, easing: Easing.inOut(Easing.sin) }); };
    if (stage === 'in') { to(1, inMs); const id = setTimeout(() => setStage('out'), inMs); return () => clearTimeout(id); }
    if (stage === 'out') { to(0, outMs); const id = setTimeout(() => { if (deep && n >= LAST) setStage('hold'); else { setN(n + 1); setStage('in'); } }, outMs); return () => clearTimeout(id); }
    to(stage === 'keep' ? 1 : 0, 900);
    if (stage === 'keep') { const id = setTimeout(() => setStage('done'), 15_000); return () => clearTimeout(id); }
  }, [stage, n, deep, inMs, outMs, p]);
  useEffect(() => { if (stage !== 'hold' && stage !== 'keep') return; setSec(0); const id = setInterval(() => setSec((v) => v + 1), 1000); return () => clearInterval(id); }, [stage]);
  const round = useAnimatedStyle(() => ({ transform: [{ scale: 0.45 + 0.55 * p.value }] })), begin = () => { setN(1); setStage('in'); };
  const word = stage === 'in' ? t.in : stage === 'out' ? t.out : stage === 'hold' ? t.hold : stage === 'keep' ? t.keep : stage === 'done' ? t.ready : '', under = stage === 'hold' || stage === 'keep' ? t.sec(sec) : deep && (stage === 'in' || stage === 'out') ? t.of(n) : '';
  return (
    <View style={{ flex: 1, gap: 18 }}>
      {on ? null : <Choice label={t.pick} value={kind} options={[{ id: 'calm', name: t.calm }, { id: 'deep', name: t.deep }]} onChange={(v) => { setKind(v as 'calm'); setStage('rest'); }} />}
      {stage === 'warn' ? <Glass style={{ gap: 12 }}><T look="title">{t.warn}</T><T>{t.warnText}</T><Gel title={t.got} onPress={begin} /><Clear title={t.no} onPress={() => setStage('rest')} /></Glass> : <>
        <View style={{ flex: 1, minHeight: 330, alignItems: 'center', justifyContent: 'center', gap: 22 }}>
          <View style={{ width: SIZE, height: SIZE, borderRadius: SIZE / 2, borderWidth: 1, borderColor: c.line, alignItems: 'center', justifyContent: 'center' }}><Animated.View style={[{ width: SIZE, height: SIZE, borderRadius: SIZE / 2, backgroundColor: c.dark ? '#26364a' : '#cfe0ee' }, round]} /></View>
          <View accessibilityLiveRegion="polite" style={{ minHeight: 60, alignItems: 'center' }}>{word ? <T look="bold" style={{ fontSize: 20, lineHeight: 27, textAlign: 'center' }}>{word}</T> : <T color={c.soft} style={{ textAlign: 'center' }}>{deep ? t.deepText : t.calmText}</T>}{under ? <T color={c.soft}>{under}</T> : null}</View>
        </View>
        {stage === 'hold' ? <Gel title={t.breathe} onPress={() => setStage('keep')} /> : null}
        {on ? <Clear title={t.stop} onPress={() => setStage('rest')} /> : <Gel title={stage === 'done' ? t.again : t.start} onPress={() => (deep && stage !== 'done' ? setStage('warn') : begin())} />}
      </>}
    </View>
  );
}
