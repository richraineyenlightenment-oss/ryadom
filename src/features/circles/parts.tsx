import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useAct } from '@/core/data/query';
import { db } from '@/core/data/client';
import { PLAIN, type World } from '@/core/design/worlds';
import { pickLang, useLang, words } from '@/core/i18n';
import { Buddy, Choice, Clear, Field, Gel, Press, T } from '@/core/ui';
import { useNaming, type Circle, type Person } from './data';

export const go = (to: string) => router.push(to as Href);
export const report = (kind: 'circle' | 'meet' | 'beside', id: string, wave?: string) => go(`/report?kind=${kind}&id=${id}${wave ? `&wave=${wave}` : ''}`);
const edge = (worlds: Record<string, World>, id: string) => (worlds[id] ?? PLAIN).edge;

/** Несколько человечков внахлёст. */
export function Crew({ people, worlds, size = 34, max = 3 }: { people: Person[]; worlds: Record<string, World>; size?: number; max?: number }) {
  return <View style={{ flexDirection: 'row', width: size + (max - 1) * size * 0.55 }} accessible={false}>{people.slice(0, max).map((p, i) => <View key={p.id} style={{ marginLeft: i ? -size * 0.45 : 0 }}><Buddy color={edge(worlds, p.id)} size={size} /></View>)}</View>;
}
/** Все люди по именам: в круге знают друг друга. */
export function Faces({ people, worlds, me }: { people: Person[]; worlds: Record<string, World>; me: string | null }) {
  const t = useYou();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
      {people.map((p) => <Press key={p.id} label={p.name} onPress={() => (p.id === me ? router.push('/me') : go(`/world/${p.handle}`))} style={{ width: 72, alignItems: 'center', gap: 2, paddingVertical: 4 }}><Buddy color={edge(worlds, p.id)} size={56} /><T look="bold" size={14} numberOfLines={1}>{p.id === me ? t.you : p.name}</T></Press>)}
    </ScrollView>
  );
}
export const useYou = words({ uk: { you: 'Ти' }, ru: { you: 'Ты' } });

const useT = words({
  uk: { topic: 'На чому сходяться', name: 'Назва', nameHint: 'Порожня: коло називається як тема', line: 'Одне речення про коло', open: 'Відкрити коло', save: 'Зберегти', cancel: 'Скасувати' },
  ru: { topic: 'На чём сходятся', name: 'Название', nameHint: 'Пустое: круг называется как тема', line: 'Одно предложение о круге', open: 'Открыть круг', save: 'Сохранить', cancel: 'Отмена' },
});
/** Новый круг или правка имени. Только для ведущих. */
export function CircleForm({ circle, done }: { circle?: Circle; done: () => void }) {
  const t = useT(), lang = useLang((s) => s.lang), { topics } = useNaming();
  const [topic, setTopic] = useState(circle?.topic_id ?? ''), [name, setName] = useState(circle?.name ?? ''), [line, setLine] = useState(circle?.line ?? '');
  const act = useAct(async () => {
    if (circle) { await db.update('circles', { id: circle.id }, { name: name.trim(), line: line.trim() }); return null; }
    return db.rpc('open_circle', { topic, name, line });
  }, (id) => { done(); if (id) go(`/circle/${id}`); });
  return (
    <View style={{ gap: 14 }}>
      {circle ? null : <View style={{ gap: 6 }}><T look="bold" size={15}>{t.topic}</T><Choice label={t.topic} value={topic} onChange={setTopic} options={topics.map((x) => ({ id: x.id, name: pickLang(x, lang) }))} /></View>}
      <Field label={t.name} hint={t.nameHint} value={name} onChangeText={setName} maxLength={40} />
      <Field label={t.line} value={line} onChangeText={setLine} maxLength={140} />
      <Gel title={circle ? t.save : t.open} onPress={() => act.run()} busy={act.busy} disabled={!topic} />
      <Clear title={t.cancel} onPress={done} />
    </View>
  );
}
