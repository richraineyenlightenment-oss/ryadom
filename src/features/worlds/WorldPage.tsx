// Мир автора. Открывается и без аккаунта, по ссылке. Чужой дизайн здесь звучит полностью: человек пришёл сам.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { useRow, useRows } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import { useTheme } from '@/core/design/theme';
import { FACES } from '@/core/design/worlds';
import { words } from '@/core/i18n';
import { Slot, slotFilled } from '@/core/slots';
import { Buddy, Clear, Empty, Failed, Glass, IconButton, Loading, Motif, Screen, T, useWorld } from '@/core/ui';
import { TakeMark, Tile } from '@/features/feed';
import { Dress } from './Dress';
import { Traces } from './Traces';

const useT = words({
  uk: { can: 'Вміє', near: 'Близько', gone: 'Цього світу тут немає', more: 'Ще', edit: 'Переодягнути мій світ', one: 'Поки одна річ. Вона розкривається вглиб: придивись до країв екрана.', none: 'Речей поки немає', noneText: 'Світ зʼявиться з першою.' },
  ru: { can: 'Умеет', near: 'Близко', gone: 'Этого мира здесь нет', more: 'Ещё', edit: 'Переодеть мой мир', one: 'Пока одна вещь. Она раскрывается вглубь: присмотрись к краям экрана.', none: 'Вещей пока нет', noneText: 'Мир появится с первой.' },
});
export function WorldPage() {
  const { handle } = useLocalSearchParams<{ handle: string }>(), t = useT(), c = useTheme(), me = useMe(), q = useRow('profiles', { handle }), p = q.data, world = useWorld(p?.id), [menu, setMenu] = useState(false), mine = !!p && p.id === me;
  const things = useRows('things', { where: { author_id: p?.id, state: 'live' }, order: [['live_at', 'desc']] });
  if (q.isPending) return <Screen back><Loading /></Screen>;
  if (!p) return <Screen back>{q.isError ? <Failed onPress={() => q.refetch()} /> : <Empty title={t.gone} />}</Screen>;
  const list = things.data ?? [], close = () => setMenu(false), can = !!me && !mine && slotFilled('world.menu', { profile: p, close });
  return (
    <Screen back right={can ? <IconButton name="more" label={t.more} on={menu} onPress={() => setMenu(!menu)} /> : null}>
      {p.status === 'member' || mine ? <Dress world={world} /> : null}
      {menu ? <Glass style={{ gap: 8 }}><Slot name="world.menu" props={{ profile: p, close }} /></Glass> : null}
      <Name text={p.name} color={world.a} face={world.font} calm={c.calm} />
      <Glass style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><Buddy color={world.edge} size={72} /><View style={{ flex: 1 }}><T look="face" size={24 * c.face.size}>{world.name || p.name}</T><T look="soft">{[p.focus, p.city].filter(Boolean).join(', ')}</T></View><Motif world={world} size={34} color={c.dark ? world.a : undefined} /></View>
        {p.can || p.near ? <View style={{ flexDirection: 'row', gap: 12 }}>{([['can', p.can], ['near', p.near]] as const).map(([k, v]) => v ? <View key={k} style={{ flex: 1 }}><T look="small">{t[k]}</T><T>{v}</T></View> : null)}</View> : null}
        {mine ? <Clear title={t.edit} icon="edit" onPress={() => router.push('/settings/world')} /> : p.status === 'member' ? <TakeMark author={p.id} /> : null}
        {mine ? null : <Slot name="world.actions" props={{ profile: p }} />}
      </Glass>
      {list.length ? <View style={{ flexDirection: 'row', gap: 8 }}>{[0, 1].map((n) => <View key={n} style={{ flex: 1, gap: 8 }}>{list.filter((_, i) => i % 2 === n).map((x, i) => <Animated.View key={x.id} entering={c.calm ? undefined : FadeInDown.delay(160 + (i * 2 + n) * 60).springify().damping(16)}><Tile thing={x} height={(i + n) % 2 ? 186 : 212} /></Animated.View>)}</View>)}</View>
        : things.isPending ? <Loading /> : <Empty title={t.none} text={t.noneText} />}
      {list.length === 1 ? <Glass style={{ paddingVertical: 12 }}><T look="soft">{t.one}</T></Glass> : null}
      <Slot name="world.sections" props={{ profile: p }} />
      <Traces person={p.id} />
    </Screen>
  );
}
/** Имя во весь экран, буквами этого мира. Буквы встают по одной. */
function Name({ text, face, color, calm }: { text: string; face: keyof typeof FACES; color: string; calm: boolean }) {
  const c = useTheme(), f = FACES[face], size = Math.min(76, 330 / Math.max(4, text.length)) * (0.55 + f.size * 0.6);
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={text} style={{ flexDirection: 'row', flexWrap: 'wrap', paddingTop: 6, paddingHorizontal: 4 }}>
      {[...text].map((ch, i) => <Animated.View key={i} entering={calm ? undefined : FadeInUp.delay(120 + i * 60).springify().damping(9)}><View style={{ backgroundColor: i % 2 ? c.chip : color, paddingHorizontal: ch === ' ' ? 8 : 5, marginRight: 2, transform: [{ rotate: `${[-3, 2, -1.5, 3][i % 4]}deg` }, { translateY: [0, 4, -2, 3][i % 4] }] }}><T style={{ fontFamily: f.family, fontSize: size, lineHeight: size * 1.24 }} color={i % 2 ? c.on : c.onGel}>{ch}</T></View></Animated.View>)}
    </View>
  );
}
