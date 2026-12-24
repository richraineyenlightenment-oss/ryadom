// Карточка под вещью: кто, что говорит, почему здесь и что можно сделать.
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useRow, useRows, useRpc } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import { useTheme } from '@/core/design/theme';
import { Buddy, Clear, Glass, Icon, IconButton, Motif, Press, T, useWorld, say, type Thing } from '@/core/ui';
import { Caught } from '@/features/worlds/fx/Caught';
import { HookButton, StageWord } from './Hook';
import { LessPanel } from './Less';
import type { Pick } from './pick';
import { useFeedWords, useKeep, useMain, useTopics, useWhy } from './use';

export function Author({ thing }: { thing: Thing }) {
  const t = useFeedWords(), me = useMe(), author = useRow('profiles', { id: thing.author_id }).data, world = useWorld(thing.author_id);
  return (
    <Press label={author?.name} onPress={() => author && router.push(`/world/${author.handle}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 46 }}>
      <Buddy color={world.edge} /><View style={{ flexShrink: 1 }}><T look="bold" numberOfLines={1}>{me === thing.author_id ? t.you : author?.name}</T><T look="small" numberOfLines={1}>{[thing.craft, world.name].filter(Boolean).join(', ')}</T></View><Motif world={world} size={22} /><View style={{ marginLeft: 'auto' }}><StageWord thing={thing} /></View>
    </Press>
  );
}
/** «Почему здесь». Нажатие открывает «меньше такого». */
export function WhyLine({ pick, thing, onOpen }: { pick: Pick; thing: Thing; onOpen?: (open: boolean) => void }) {
  const t = useFeedWords(), why = useWhy(), c = useTheme(), [open, setOpen] = useState(false), text = why(pick.why, pick.topic);
  return (
    <View style={{ gap: 10 }}>
      <Press label={`${t.whyHere}: ${text}`} aria-expanded={open} onPress={() => { setOpen(!open); onOpen?.(!open); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 46 }}><View style={{ flex: 1 }}><T look="small">{t.whyHere}</T><T look="bold" size={15} numberOfLines={2}>{text}</T></View><View style={{ transform: [{ rotate: open ? '-90deg' : '90deg' }] }}><Icon name="next" size={18} color={c.soft} /></View></Press>
      {open ? <LessPanel thing={thing} /> : null}
    </View>
  );
}
/** Единомышленники этой вещи: люди, у которых вещи про то же. */
export function KinLine({ thing }: { thing: Thing }) {
  const t = useFeedWords(), c = useTheme(), me = useMe(), topics = useTopics(), on = useRows('thing_topics', { where: { thing_id: thing.id } }).data ?? [], topic = topics.list.find((x) => on.some((o) => o.topic_id === x.id));
  const kin = (useRpc('kin', { topic: topic?.id ?? null }, { enabled: !!me && !!topic, tables: ['things', 'thing_topics', 'blocks', 'feed_less'] }).data ?? []).filter((k) => k.person !== thing.author_id).slice(0, 3);
  const people = useRows('profiles', { where: { id: { in: kin.map((k) => k.person) } } }, { enabled: kin.length > 0 }).data ?? [], names = kin.flatMap((k) => people.find((p) => p.id === k.person)?.name ?? []);
  if (!topic || !names.length) return null;
  const text = names.length > 1 ? `${names.slice(0, -1).join(', ')} ${t.and} ${names.at(-1)}` : names[0];
  return (
    <Press label={`${t.also(topic.name)}: ${text}`} onPress={() => router.push(`/kin/${topic.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 }}>
      <View style={{ flexDirection: 'row' }}>{kin.map((k, i) => <View key={k.person} style={{ marginLeft: i ? -12 : 0 }}><Face id={k.person} size={32} /></View>)}</View>
      <View style={{ flex: 1 }}><T look="small">{t.also(topic.name)}</T><T look="bold" size={15} numberOfLines={1}>{text}</T></View><Icon name="next" size={18} color={c.soft} />
    </Press>
  );
}
export function Face({ id, size }: { id: string; size?: number }) { return <Buddy color={useWorld(id).edge} size={size} />; }

/** Насколько тесно: 0 всё, 1 без «Тоже про», 2 ещё без «Почему здесь» и второй кнопки, 3 ещё и слова в одну строку. Спрятанное есть на экране вещи. */
export type Tight = 0 | 1 | 2 | 3;
export function Plate({ thing, pick, tight = 0, open = false, onOpen, caught = true }: { /** Мир автора уже на экране: буквы названия переодеваются. */ caught?: boolean; thing: Thing; pick?: Pick; tight?: Tight; /** Открыто «меньше такого»: остальное уступает ему место. */ open?: boolean; onOpen?: (open: boolean) => void }) {
  const t = useFeedWords(), me = useMe(), keep = useKeep(thing.id), main = useMain(thing);
  return (
    <Glass style={{ gap: 8, paddingVertical: 12 }}>
      {open ? null : <><Author thing={thing} />
      <Press label={thing.title} onPress={() => router.push(`/thing/${thing.id}`)}><Caught text={thing.title} on={caught} lines={tight > 2 ? 1 : 2} />{thing.body ? <T numberOfLines={tight > 2 ? 1 : 3}>{thing.body}</T> : null}</Press>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1 }}>{me === thing.author_id ? <Clear title={main.title} icon={main.icon} onPress={main.run} /> : <HookButton thing={thing} />}</View>
        {keep.can && me !== thing.author_id ? <IconButton name="save" label={t.save} size={52} on={keep.saved} onPress={() => { if (!keep.saved) say(t.saved); keep.run(); }} /> : null}
      </View>
      {me === thing.author_id || tight > 1 ? null : <Clear title={main.title} icon={main.icon} busy={main.busy} onPress={main.run} />}</>}
      {pick && tight < 2 ? <WhyLine pick={pick} thing={thing} onOpen={onOpen} /> : null}
      {tight < 1 && !open ? <KinLine thing={thing} /> : null}
    </Glass>
  );
}
