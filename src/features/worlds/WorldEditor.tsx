// Переодеть свой мир. Весь экран сразу надевает мир целиком, а что из него увидят другие, выбирает автор. До «Сохранить» ничего не меняется.
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { db } from '@/core/data/client';
import { files } from '@/core/data/files';
import { useAct, useProfile, useRow, useRows } from '@/core/data/query';
import { useTheme } from '@/core/design/theme';
import { FACES, MOTIFS, toWorld, type Effect, type Face, type MotifName, type World } from '@/core/design/worlds';
import { words } from '@/core/i18n';
import { Choice, Clear, Field, Gel, Glass, Loading, Motif, Press, Screen, T, ThingArt, say, type Thing } from '@/core/ui';
import { Dress } from './Dress';
import { lookAt } from './draft';
import { Reach } from './Reach';
import { Suit } from './Suit';
import { hue, readWave, readWords, suits, type Read } from './suits';

const FX = ['cut', 'wheel', 'print', 'glitch', 'trip', 'lamp', 'forest', 'clay', 'stamp'] as const satisfies readonly Effect[];
const useT = words({
  uk: { title: 'Твій світ', from: 'Зібрати з речі', fromText: 'Обери річ, і фарби візьмуться з неї.', mix: 'Перемішати', name: 'Імʼя світу', a: 'Головна фарба', b: 'Друга фарба', color: (n: number) => `Фарба ${n}`, fx: 'Що робить екран', font: 'Літери', shape: 'Кути', word: 'Світ', sharp: 'Гострі', soft: 'Мʼякі', round: 'Круглі', sign: 'Знак', signN: (n: number) => `Знак ${n}`, save: 'Зберегти', saved: 'Світ переодягнено', undo: 'Повернути як було', same: 'Тут змінюється характер. Скільки його видно в інших, обираєш вище.', cut: 'Вирізки', wheel: 'Калейдоскоп', print: 'Друк', glitch: 'Збій', trip: 'Двері', lamp: 'Підʼїзд', forest: 'Ліс', clay: 'Глина', stamp: 'Відбиток' },
  ru: { title: 'Твой мир', from: 'Собрать из вещи', fromText: 'Выбери вещь, и краски возьмутся из неё.', mix: 'Перемешать', name: 'Имя мира', a: 'Главная краска', b: 'Вторая краска', color: (n: number) => `Краска ${n}`, fx: 'Что делает экран', font: 'Буквы', shape: 'Углы', word: 'Мир', sharp: 'Острые', soft: 'Мягкие', round: 'Круглые', sign: 'Знак', signN: (n: number) => `Знак ${n}`, save: 'Сохранить', saved: 'Мир переодет', undo: 'Вернуть как было', same: 'Здесь меняется характер. Сколько его видно у других, выбираешь выше.', cut: 'Вырезки', wheel: 'Калейдоскоп', print: 'Печать', glitch: 'Сбой', trip: 'Двери', lamp: 'Подъезд', forest: 'Лес', clay: 'Глина', stamp: 'Отпечаток' },
});
const WHEEL = [...Array.from({ length: 12 }, (_, i) => hue(i * 30, 0.86, 0.54)), '#17130f', '#e8e2d6'];

export function WorldEditor() {
  const my = useProfile(), row = useRow('worlds', { id: my?.id }).data, t = useT();
  return my && row ? <Form key={row.updated_at} id={my.id} was={toWorld(row)} /> : <Screen back title={t.title}><Loading /></Screen>;
}
async function readThing(x: Thing): Promise<Read> {
  const list = await db.list('thing_files', { where: { thing_id: x.id }, order: [['sort', 'asc']] }), pic = list.find((f) => f.kind === 'image'), sound = list.find((f) => f.kind === 'audio');
  try { if (pic) return await lookAt(await files.url('things', pic.thumb_path ?? pic.path)); } catch { /* картинка не прочиталась, краски дадут слова */ }
  return sound ? readWave((sound.meta as { wave?: number[] } | null)?.wave ?? null, sound.seconds ?? 0) : readWords(x.body || x.title);
}
function Form({ id, was }: { id: string; was: World }) {
  const t = useT(), c = useTheme(), [w, setW] = useState(was), set = (p: Partial<World>) => setW((x) => ({ ...x, ...p })), [from, setFrom] = useState<{ thing: Thing; read: Read } | null>(null), [seed, setSeed] = useState(1), [ink, setInk] = useState<'a' | 'b'>('a');
  const things = useRows('things', { where: { author_id: id, state: { in: ['live', 'entry'] } }, order: [['created_at', 'desc']], limit: 12 }).data ?? [], list = from ? suits(from.read, seed, w.name) : [];
  const pick = useAct(async (thing: Thing) => ({ thing, read: await readThing(thing) }), (x) => { setFrom(x); setSeed(1); });
  const save = useAct(async () => { const { by: _, ...next } = w; await db.update('worlds', { id }, { ...next, name: w.name.trim(), updated_at: new Date().toISOString() }); }, () => { say(t.saved); if (router.canGoBack()) router.back(); else router.replace('/me'); });
  const world = useMemo(() => ({ ...w, by: id }), [w, id]), changed = JSON.stringify(w) !== JSON.stringify(was), colors = useMemo(() => [...new Set([...(from?.read.colors ?? []), was.a, was.b, ...WHEEL])], [from, was]);
  const first = things[0]; useEffect(() => { if (first && !from && !pick.busy) pick.run(first); }, [first]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Screen back title={t.title} footer={<View style={{ flexDirection: 'row', gap: 8 }}>{changed ? <View style={{ flex: 1 }}><Clear title={t.undo} onPress={() => setW(was)} /></View> : null}<View style={{ flex: 1.3 }}><Gel title={t.save} disabled={!changed} busy={save.busy} onPress={() => save.run()} /></View></View>}>
      <Dress world={world} />
      {things.length ? <Glass style={{ gap: 10 }}>
        <T look="title">{t.from}</T><T look="soft">{t.fromText}</T>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>{things.map((x) => <Press key={x.id} accessibilityRole="radio" aria-checked={from?.thing.id === x.id} label={x.title} onPress={() => pick.run(x)} style={{ width: 76, height: 76, overflow: 'hidden', borderRadius: 12, backgroundColor: c.field, borderWidth: from?.thing.id === x.id ? 4 : 1, borderColor: from?.thing.id === x.id ? c.ink : c.line, alignItems: 'center', justifyContent: 'center' }}><ThingArt thing={x} width={64} max={64} /></Press>)}</ScrollView>
        {from ? <><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingVertical: 8, paddingHorizontal: 4 }}>{list.map((s) => <Suit key={s.fx} world={s} name={t[s.fx as 'cut']} on={w.fx === s.fx && w.a === s.a && w.b === s.b && w.font === s.font} onPress={() => set({ ...s, name: w.name })}><ThingArt thing={from.thing} width={130} max={150} /></Suit>)}</ScrollView><Clear title={t.mix} onPress={() => setSeed(seed + 1)} /></> : <Loading />}
      </Glass> : null}
      <Reach world={w} onChange={(reach) => set({ reach })} />
      <Glass style={{ gap: 12 }}><Field label={t.name} value={w.name} maxLength={40} onChangeText={(name) => set({ name })} /><T look="bold">{t.fx}</T><Choice label={t.fx} value={w.fx as (typeof FX)[number]} options={FX.map((x) => ({ id: x, name: t[x] }))} onChange={(fx) => set({ fx })} /><T look="soft">{t.same}</T></Glass>
      <Glass style={{ gap: 12 }}>
        <Choice label={t.a} value={ink} options={[{ id: 'a', name: t.a }, { id: 'b', name: t.b }]} onChange={setInk} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{colors.map((x, i) => <Press key={x} accessibilityRole="radio" aria-checked={w[ink] === x} label={t.color(i + 1)} onPress={() => set(ink === 'a' ? { a: x, edge: x === '#e8e2d6' ? w.edge : x } : { b: x })} style={{ width: 46, height: 46, borderRadius: Math.min(23, Math.max(4, w.shape)), backgroundColor: x, borderWidth: w[ink] === x ? 5 : 1, borderColor: w[ink] === x ? c.ink : c.line }} />)}</View>
      </Glass>
      <Glass style={{ gap: 12 }}>
        <T look="bold">{t.font}</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{(Object.keys(FACES) as Face[]).map((x) => <Press key={x} accessibilityRole="radio" aria-checked={w.font === x} label={FACES[x].name} onPress={() => set({ font: x })} style={{ minHeight: 48, paddingHorizontal: 12, justifyContent: 'center', borderRadius: Math.min(16, w.shape), backgroundColor: w.font === x ? c.chip : c.field, borderWidth: 1, borderColor: c.line }}><T style={{ fontFamily: FACES[x].family, fontSize: 25 * FACES[x].size, lineHeight: 32 }} color={w.font === x ? c.on : c.ink}>{t.word}</T></Press>)}</View>
        <T look="bold">{t.shape}</T><Choice label={t.shape} value={w.shape > 26 ? 'round' : w.shape > 8 ? 'soft' : 'sharp'} options={(['sharp', 'soft', 'round'] as const).map((x) => ({ id: x, name: t[x] }))} onChange={(x) => set({ shape: { sharp: 0, soft: 18, round: 34 }[x] })} />
        <T look="bold">{t.sign}</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{(Object.keys(MOTIFS) as MotifName[]).map((x, i) => <Press key={x} accessibilityRole="radio" aria-checked={w.motif === x} label={t.signN(i + 1)} onPress={() => set({ motif: x })} style={{ width: 52, height: 52, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: w.motif === x ? c.chip : c.field, borderWidth: 1, borderColor: c.line }}><Motif world={{ ...w, motif: x }} size={28} color={w.motif === x ? c.on : c.ink} /></Press>)}</View>
      </Glass>
    </Screen>
  );
}
