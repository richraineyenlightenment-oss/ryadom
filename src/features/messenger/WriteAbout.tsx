import { router } from 'expo-router';
import { useProfile } from '@/core/data/query';
import type { Row } from '@/core/db/types';
import { Clear } from '@/core/ui';
import { useT } from './words';

/** Кнопка под чужой вещью: разговор начинается с неё. Там, где главная кнопка вещи уже ведёт в разговор, второй не нужно. */
export function WriteAbout({ thing }: { thing: Row<'things'> }) {
  const tr = useT(), me = useProfile(); if (!me || me.id === thing.author_id || me.status !== 'member') return null;
  if (thing.kind === 'meet' || thing.want === 'show' || thing.want === 'together') return null;
  return <Clear icon="edit" title={tr.write} onPress={() => router.push(`/talk/new?thing=${thing.id}`)} />;
}
