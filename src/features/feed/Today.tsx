import { router } from 'expo-router';
import { useCallback, useMemo, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { FadeInDown, runOnJS } from 'react-native-reanimated';
import { LIMITS } from '@/core/config';
import { useRows } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import { useTheme } from '@/core/design/theme';
import { SIZE } from '@/core/design/tokens';
import { words } from '@/core/i18n';
import { Slot } from '@/core/slots';
import { Clear, Cut, Empty, Failed, Glass, IconButton, Loading, Poster, T, useDock, useInsets } from '@/core/ui';
import { Leak, useLeak } from '@/features/worlds/fx/Leak';
import { Deck, type Box, type Item } from './Deck';
import { Tile } from './Tile';
import { useToday } from './use';

export { Tile } from './Tile';
const useT = words({
  uk: { title: 'Сьогодні', news: 'Що нового', tune: 'Як підібрано день', end: 'На сьогодні все', endText: 'Завтра прийдуть інші речі. Оновлювати не потрібно.', none: 'Нових речей поки немає', noneText: 'Ти бачиш усе, що люди встигли покласти. Можна додати своє.', put: 'Покласти річ' },
  ru: { title: 'Сегодня', news: 'Что нового', tune: 'Как подобран день', end: 'На сегодня всё', endText: 'Завтра придут другие вещи. Обновлять не нужно.', none: 'Новых вещей пока нет', noneText: 'Ты видишь всё, что люди успели положить. Можно добавить своё.', put: 'Положить вещь' },
});
const GROW = [[1.2, 1, 1.1, 0.95], [1, 1.15, 0.95, 1.15]];

type Node = ComponentRef<typeof View>;

/** Без аккаунта день не подбирается: просто свежие вещи, по одной от человека. */
function useItems() {
  const me = useMe(), day = useToday(), open = useRows('things', { where: { state: 'live' }, order: [['live_at', 'desc']], limit: 60 }, { enabled: !me }), ids = day.data?.map((p) => p.thing);
  const picked = useRows('things', { where: { id: ids ? { in: ids } : undefined, state: 'live' } }, { enabled: !!me });
  const items = useMemo<Item[]>(() => {
    if (!me) return (open.data ?? []).filter((x, i, all) => all.findIndex((y) => y.author_id === x.author_id) === i).slice(0, LIMITS.today).map((thing) => ({ thing }));
    return (day.data ?? []).flatMap((pick) => { const thing = picked.data?.find((x) => x.id === pick.thing); return thing ? [{ thing, pick }] : []; });
  }, [me, open.data, day.data, picked.data]);
  const q = me ? [day, picked] : [open];
  return { items, wait: q.some((x) => x.isPending), lost: q.some((x) => x.isError && !x.data), again: () => q.forEach((x) => x.refetch()) };
}

/** Сетка и лента: одно место на двух расстояниях. Издалека видно всё, вблизи одну вещь. */
export function Today() {
  const t = useT(), c = useTheme(), ins = useInsets(), dock = useDock((s) => s.height), me = useMe(), { items, wait, lost, again } = useItems(), [size, setSize] = useState({ w: 0, h: 0 }), [deck, setDeck] = useState<{ start: number; box: Box } | null>(null);
  const root = useRef<Node>(null), tiles = useRef<(Node | null)[]>([]), scroll = useRef<ComponentRef<typeof ScrollView>>(null), at = useRef(0);
  const place = (v: Node | null) => new Promise<Box | null>((ok) => { if (!v) ok(null); else v.measureInWindow((x, y, w, h) => ok({ x, y, w, h })); });
  const measure = useCallback(async (i: number): Promise<Box | null> => { const [a, b] = await Promise.all([place(root.current), place(tiles.current[i])]); return a && b ? { ...b, x: b.x - a.x, y: b.y - a.y } : null; }, []);
  const dive = useCallback(async (i: number) => { const box = await measure(i); if (box) setDeck((d) => d ?? { start: i, box }); }, [measure]);
  // Плитка могла уехать за край, пока листали ленту: сначала показываем её, потом садимся.
  const find = useCallback(async (i: number) => {
    const b = await measure(i); if (!b || (b.y > 40 && b.y + b.h < size.h - SIZE.tabs)) return b;
    scroll.current?.scrollTo({ y: Math.max(0, at.current + b.y - (size.h - b.h) / 2), animated: false }); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return measure(i);
  }, [measure, size.h]);
  const under = useCallback(async (x: number, y: number) => { for (let i = 0; i < items.length; i++) { const b = await measure(i); if (b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return dive(i); } }, [items.length, measure, dive]);
  const pinch = Gesture.Pinch().enabled(!deck).onEnd((e) => { if (e.scale > 1.14) runOnJS(under)(e.focalX, e.focalY); });
  const rows = Math.max(1, Math.ceil(items.length / 2)), column = Math.max(rows * 142, Math.min(rows * 230, size.h - ins.top - ins.bottom - SIZE.tabs - 100)) - (rows - 1) * 8;

  const leak = useLeak(items.map((x) => x.thing.author_id), !deck);

  return (
    <View ref={root} collapsable={false} onLayout={(e) => { const { width: w, height: h } = e.nativeEvent.layout; setSize({ w, h }); }} style={{ flex: 1, backgroundColor: c.back }}>
      <Poster name="calm" />
      <GestureDetector gesture={pinch} touchAction="pan-y">
        <ScrollView ref={scroll} style={{ marginBottom: ins.bottom + SIZE.under }} aria-hidden={!!deck} importantForAccessibility={deck ? 'no-hide-descendants' : 'auto'} accessibilityElementsHidden={!!deck} onScroll={(e) => { at.current = e.nativeEvent.contentOffset.y; }} scrollEventThrottle={32} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: ins.top + 14, paddingHorizontal: 12, gap: 12, paddingBottom: SIZE.tabs - SIZE.under + dock + 24 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 60 }}><View style={{ flex: 1 }}><Cut big>{t.title}</Cut></View>{me ? <View><IconButton name="bell" label={t.news} onPress={() => router.push('/news')} /><View pointerEvents="none" style={{ position: 'absolute', right: 2, top: 2 }}><Slot name="tab.mark" props={{ tab: 'me' }} /></View></View> : null}</View>
          {lost ? <Failed onPress={again} /> : wait || !size.h ? <Loading /> : !items.length ? <Empty title={t.none} text={t.noneText} action={t.put} onPress={() => router.push('/make')} /> : (
            <>
              <View style={{ flexDirection: 'row', gap: 8 }}>{[0, 1].map((n) => {
                const own = items.map((x, i) => ({ ...x, i })).filter((x) => x.i % 2 === n), sum = own.reduce((s, _, k) => s + GROW[n][k % 4], 0);
                return <View key={n} style={{ flex: 1, gap: 8 }}>{own.map((x, k) => <Animated.View key={x.thing.id} entering={c.calm ? undefined : FadeInDown.delay(x.i * 55).springify().damping(16)}><View ref={(v) => { tiles.current[x.i] = v; }} collapsable={false}><Tile thing={x.thing} height={Math.round((column * GROW[n][k % 4]) / sum)} onPress={() => void dive(x.i)} />{leak === x.i ? <Leak author={x.thing.author_id} n={x.i} /> : null}</View></Animated.View>)}</View>;
              })}</View>
              <Glass style={{ gap: 10 }}><T look="title">{t.end}</T><T look="soft">{t.endText}</T>{me ? <Clear title={t.tune} onPress={() => router.push('/day')} /> : null}</Glass>
            </>
          )}
        </ScrollView>
      </GestureDetector>
      {deck && size.h && items.length ? <Deck items={items} start={Math.min(deck.start, items.length - 1)} box={deck.box} size={size} find={find} onClose={() => setDeck(null)} /> : null}
    </View>
  );
}
