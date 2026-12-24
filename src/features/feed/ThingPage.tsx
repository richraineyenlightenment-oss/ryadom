import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { db } from '@/core/data/client';
import { useAct, useRow } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import { useInfect } from '@/core/design/theme';
import { words } from '@/core/i18n';
import { Slot, slotFilled } from '@/core/slots';
import { Buddy, Empty, Glass, IconButton, Loading, Press, Screen, T, ThingArt, useThingFiles, useWidth, useWorld } from '@/core/ui';

const useT = words({ uk: { gone: 'Цієї речі тут немає', goneText: 'Автор її прибрав, або вона ще не вийшла.', save: 'Зберегти собі', more: 'Ще', made: 'Як зʼявилась', tools: 'Чим зроблено' }, ru: { gone: 'Этой вещи здесь нет', goneText: 'Автор её убрал, или она ещё не вышла.', save: 'Сохранить себе', more: 'Ещё', made: 'Как появилась', tools: 'Чем сделано' } });

export function ThingPage() {
  const { id } = useLocalSearchParams<{ id: string }>(), t = useT(), me = useMe(), width = useWidth(), [menu, setMenu] = useState(false);
  const q = useRow('things', { id }), thing = q.data, files = useThingFiles(id), author = useRow('profiles', { id: thing?.author_id }).data, world = useWorld(thing?.author_id);
  const saved = useRow('saves', { owner_id: me ?? undefined, thing_id: id }).data;
  const keep = useAct(async () => { if (saved) await db.remove('saves', { owner_id: me!, thing_id: id }); else await db.insert('saves', { owner_id: me!, thing_id: id }); });
  useInfect(thing ? world : null, 0.5);
  if (q.isPending) return <Screen back><Loading /></Screen>;
  if (!thing) return <Screen back><Empty title={t.gone} text={t.goneText} /></Screen>;
  const body = { thing, files, large: true };
  return (
    <Screen back title={thing.title} poster={thing.poster} right={me ? <IconButton name="more" label={t.more} onPress={() => setMenu(!menu)} /> : null}>
      {menu ? <Glass><Slot name="thing.menu" props={{ thing, close: () => setMenu(false) }} /></Glass> : null}
      <View style={{ minHeight: 320, alignItems: 'center', justifyContent: 'center', paddingVertical: 12 }}>{slotFilled('thing.body', body) ? <Slot name="thing.body" props={body} only /> : <ThingArt thing={thing} files={files} width={width * 0.78} max={400} />}</View>
      <Glass style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Press label={author?.name} onPress={() => author && router.push(`/world/${author.handle}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}><Buddy color={world.edge} /><View><T look="bold">{author?.name}</T><T look="small">{thing.craft}</T></View></Press>
          <View style={{ flex: 1 }} />{me ? <IconButton name="save" label={t.save} on={!!saved} onPress={() => keep.run()} /> : null}
        </View>
        <T look="face">{thing.body || thing.title}</T>
        <Slot name="thing.actions" props={{ thing }} />
        {thing.how ? <View><T look="bold">{t.made}</T><T look="soft">{thing.how}</T></View> : null}
        {thing.tools ? <View><T look="bold">{t.tools}</T><T look="soft">{thing.tools}</T></View> : null}
      </Glass>
      <Slot name="thing.sections" props={{ thing, files }} />
    </Screen>
  );
}
