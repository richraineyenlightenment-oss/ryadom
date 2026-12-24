// Изнанка: путь вещи, а не показной успех. Как она появлялась, чем сделана, из чего выросла и что выросло из неё.
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { View } from 'react-native';
import { useFile } from '@/core/data/files';
import { useRow, useRows } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import { useTheme } from '@/core/design/theme';
import { words } from '@/core/i18n';
import { Slot } from '@/core/slots';
import { Clear, Cut, Glass, Line, Screen, T, useThingFiles, useWidth, useWorld, type Thing, type ThingFile } from '@/core/ui';

const useT = words({
  uk: { title: 'Виворіт', how: 'Як зʼявилась', tools: 'Чим зроблено', from: 'Виросло з', grown: 'З цього виросло', step: (n: number) => `Крок ${n}`, none: 'Автор поки не розповів, як це зроблено.', mine: 'Ти поки не розповів, як це зроблено. Кілька слів уже допоможуть комусь почати.', add: 'Розповісти' },
  ru: { title: 'Изнанка', how: 'Как появилась', tools: 'Чем сделано', from: 'Выросло из', grown: 'Из этого выросло', step: (n: number) => `Шаг ${n}`, none: 'Автор пока не рассказал, как это сделано.', mine: 'Ты пока не рассказал, как это сделано. Пара слов уже поможет кому-то начать.', add: 'Рассказать' },
});
export function Inside({ thing }: { thing: Thing }) {
  const t = useT(), me = useMe() === thing.author_id, files = useThingFiles(thing.id), steps = files.filter((f) => f.kind === 'image').slice().reverse(), from = useRow('things', { id: thing.from_thing_id ?? undefined }).data, grown = useRows('things', { where: { from_thing_id: thing.id, state: 'live' } }).data ?? [], bare = !thing.how && !thing.tools && steps.length < 2 && !from && !grown.length, open = (id: string) => router.push(`/thing/${id}`);
  return (
    <Screen>
      <Cut big>{t.title}</Cut><T look="title">{thing.title}</T>
      {thing.how ? <View style={{ gap: 4 }}><T look="small">{t.how}</T><T look="face" size={thing.how.length > 120 ? 20 : 25}>{thing.how}</T></View> : null}
      {steps.length > 1 ? steps.map((f, i) => <Step key={f.id} file={f} n={i} name={f.label || t.step(i + 1)} author={thing.author_id} />) : null}
      {thing.tools ? <View style={{ gap: 4 }}><T look="small">{t.tools}</T><T look="lead">{thing.tools}</T></View> : null}
      <Slot name="thing.back" props={{ thing, files }} />
      {bare ? <Glass style={{ gap: 12 }}><T>{me ? t.mine : t.none}</T>{me ? <Clear title={t.add} icon="edit" onPress={() => router.push(`/make?id=${thing.id}`)} /> : null}</Glass> : null}
      {from || grown.length ? <Glass>{from ? <Line title={from.title} text={t.from} onPress={() => open(from.id)} /> : null}{grown.map((x) => <Line key={x.id} title={x.title} text={t.grown} onPress={() => open(x.id)} />)}</Glass> : null}
    </Screen>
  );
}
/** Шаги идут от первого к последнему, ступеньками. */
function Step({ file, n, name, author }: { file: ThingFile; n: number; name: string; author: string }) {
  const src = useFile('things', file.path), c = useTheme(), world = useWorld(author), w = useWidth() * 0.66, ratio = file.width && file.height ? file.width / file.height : 0.8;
  return <View style={{ alignSelf: n % 2 ? 'flex-end' : 'flex-start', width: w, gap: 6 }}><View style={{ backgroundColor: world.a, borderWidth: 2, borderColor: c.ink }}><Image source={src} accessibilityLabel={name} contentFit="contain" transition={150} style={{ width: '100%', aspectRatio: Math.max(0.6, Math.min(1.6, ratio)) }} /></View><T look="bold">{`${n + 1}. ${name}`}</T></View>;
}
