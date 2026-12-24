// Приглашение: /invite/<имя в ссылке>. Экран сразу в мире того, кто зовёт. Аккаунт не нужен, пока не захочешь положить своё.
import { router, useLocalSearchParams } from 'expo-router';
import { useRow, useRows } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import { words } from '@/core/i18n';
import { Clear, Empty, Gel, Glass, Loading, Screen, T, useWorld } from '@/core/ui';
import { Tiles } from '@/features/feed';
import { Dress } from './Dress';

const useT = words({
  uk: { call: (n: string) => `${n} кличе тебе`, text: 'Це місце для тих, хто робить сам. Дивитися можна одразу, а входом буде одна твоя річ.', bring: 'Увійти зі своєю річчю', world: 'Роздивитися цей світ', gone: 'Запрошення не знайшлося', goneText: 'Можливо, посилання неповне. Увійти можна й без нього.', home: 'На вхід' },
  ru: { call: (n: string) => `${n} зовёт тебя`, text: 'Это место для тех, кто делает сам. Смотреть можно сразу, а входом будет одна твоя вещь.', bring: 'Войти со своей вещью', world: 'Осмотреть этот мир', gone: 'Приглашение не нашлось', goneText: 'Возможно, ссылка неполная. Войти можно и без него.', home: 'Ко входу' },
});
export function Invite() {
  const { code } = useLocalSearchParams<{ code: string }>(), t = useT(), me = useMe(), q = useRow('profiles', { handle: code, status: 'member' }), p = q.data, world = useWorld(p?.id), things = useRows('things', { where: { author_id: p?.id, state: 'live' }, order: [['live_at', 'desc']], limit: 4 }).data ?? [];
  if (q.isPending) return <Screen><Loading /></Screen>;
  if (!p) return <Screen><Empty title={t.gone} text={t.goneText} action={t.home} onPress={() => router.replace(me ? '/' : '/enter')} /></Screen>;
  return (
    <Screen title={t.call(p.name)} footer={me ? undefined : <Gel title={t.bring} onPress={() => router.push('/bring')} />}>
      <Dress world={world} />
      <Glass style={{ gap: 12 }}><T look="face">{world.name || p.name}</T><T>{t.text}</T><Clear title={t.world} onPress={() => router.push(`/world/${p.handle}`)} /></Glass>
      <Tiles things={things} />
    </Screen>
  );
}
