import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, RefreshControl, ScrollView, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';
import { useMe } from '@/core/data/who';
import { useTheme } from '@/core/design/theme';
import { SIZE } from '@/core/design/tokens';
import { useLang, words } from '@/core/i18n';
import { WAYS } from '@/core/places';
import { Clear, Cut, Empty, Failed, Glass, IconButton, Loading, Poster, T, flowFrom, useDock, useInsets } from '@/core/ui';
import { useLeak } from '@/features/worlds/fx/Leak';
import { Deck, type Box } from './Deck';
import { Grid, type GridRef } from './Grid';
import { seen, useStream } from './stream';

export { Tile } from './Tile';
const useT = words({
  uk: { enter: 'До входу', early: 'Тут поки лише перші речі', earlyText: 'Місце щойно відкрилось. Усе, що ти бачиш, люди зробили самі.', bare: 'Тут поки порожньо', bareText: 'Місце щойно відкрилось, перші речі ще в дорозі. Твоя може бути серед них.', login: 'Увійти', title: 'Стрічка', back: 'Назад', tune: 'Як підібрано', again: 'Показати свіже', was: 'Нове закінчилось', wasText: 'Далі те, що вже було. Нові речі стануть нагорі, коли відкриєш стрічку знову.', over: 'Це всі речі', overText: 'Ти бачиш усе, що люди встигли покласти.', none: 'Нових речей поки немає', noneText: 'Ти бачиш усе, що люди встигли покласти. Можна додати своє.', put: 'Покласти річ' },
  ru: { enter: 'Ко входу', early: 'Здесь пока только первые вещи', earlyText: 'Место только открылось. Всё, что ты видишь, люди сделали сами.', bare: 'Здесь пока пусто', bareText: 'Место только открылось, первые вещи ещё в пути. Твоя может быть среди них.', login: 'Войти', title: 'Лента', back: 'Назад', tune: 'Как подобрано', again: 'Показать свежее', was: 'Новое закончилось', wasText: 'Дальше то, что уже было. Новые вещи встанут наверх, когда откроешь ленту снова.', over: 'Это все вещи', overText: 'Ты видишь всё, что люди успели положить.', none: 'Новых вещей пока нет', noneText: 'Ты видишь всё, что люди успели положить. Можно добавить своё.', put: 'Положить вещь' },
});

/** Пока вещей мало, человеку без аккаунта честно говорим почему и даём войти. */
function Early({ title, text, login }: { title: string; text: string; login: string }) { return <Glass style={{ gap: 10 }}><T look="title">{title}</T><T look="soft">{text}</T><Clear title={login} onPress={() => router.push('/enter')} /></Glass>; }

type Node = ComponentRef<typeof View>;

/** Сетка и лента: одно место на двух расстояниях. Издалека видно всё, вблизи одну вещь. */
export function Today() {
  const t = useT(), lang = useLang((s) => s.lang), c = useTheme(), ins = useInsets(), dock = useDock((s) => s.height), me = useMe(), { items, more, again, wait, busy, over, lost } = useStream(), [size, setSize] = useState({ w: 0, h: 0 }), [deck, setDeck] = useState<{ start: number; box: Box } | null>(null);
  const root = useRef<Node>(null), grid = useRef<GridRef>(null), scroll = useRef<ComponentRef<typeof ScrollView>>(null), at = useRef(0), tall = useRef(0);
  const place = (v: Node | null) => new Promise<Box | null>((ok) => { if (!v) ok(null); else v.measureInWindow((x, y, w, h) => ok({ x, y, w, h })); });
  const measure = useCallback(async (i: number): Promise<Box | null> => { const [a, b] = await Promise.all([place(root.current), place(grid.current?.tile(i) ?? null)]); return a && b ? { ...b, x: b.x - a.x, y: b.y - a.y } : null; }, []);
  const dive = useCallback(async (i: number) => { const box = await measure(i); if (box) setDeck((d) => d ?? { start: i, box }); }, [measure]);
  // Плитка могла уехать за край, пока листали ленту: сначала показываем её, потом садимся.
  const find = useCallback(async (i: number) => {
    // Порция этой вещи далеко и пуста: подъезжаем к ней и ждём, пока наполнится.
    if (!grid.current?.tile(i)) { scroll.current?.scrollTo({ y: Math.max(0, (grid.current?.top(i) ?? 0) - 60), animated: false }); for (let k = 0; k < 30 && !grid.current?.tile(i); k++) await new Promise((r) => requestAnimationFrame(r)); }
    const b = await measure(i); if (!b || (b.y > 40 && b.y + b.h < size.h - SIZE.tabs)) return b;
    scroll.current?.scrollTo({ y: Math.max(0, at.current + b.y - (size.h - b.h) / 2), animated: false }); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return measure(i);
  }, [measure, size.h]);
  const under = useCallback(async (x: number, y: number) => { for (let i = 0; i < items.length; i++) { const b = await measure(i); if (b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return dive(i); } }, [items.length, measure, dive]);
  const pinch = Gesture.Pinch().enabled(!deck).onEnd((e) => { if (e.scale > 1.14) runOnJS(under)(e.focalX, e.focalY); });
  // Четыре ряда порции занимают экран, но не мельче и не крупнее разумного.
  const row = Math.max(142, Math.min(230, (size.h - ins.top - ins.bottom - SIZE.tabs - 100) / 4));
  const look = useCallback(() => { const i = grid.current?.look(at.current, size.h - SIZE.tabs) ?? -1; if (!deck) seen(items[i]); if (tall.current && at.current + size.h * 2.5 > tall.current) more(); }, [deck, items, more, size.h]);
  useEffect(() => { const w = setTimeout(look, 400); return () => clearTimeout(w); }, [look]);
  const top = () => { scroll.current?.scrollTo({ y: 0, animated: false }); again(); };

  const leak = useLeak(items.slice(0, 8).map((x) => x.thing.author_id), !deck);

  return (
    <View ref={root} collapsable={false} onLayout={(e) => { const { width: w, height: h } = e.nativeEvent.layout; setSize({ w, h }); }} style={{ flex: 1, backgroundColor: c.back }}>
      <Poster name="calm" />
      <GestureDetector gesture={pinch} touchAction="pan-y">
        <ScrollView ref={scroll} style={{ marginBottom: ins.bottom + SIZE.under }} aria-hidden={!!deck} importantForAccessibility={deck ? 'no-hide-descendants' : 'auto'} accessibilityElementsHidden={!!deck} onScroll={(e) => { at.current = e.nativeEvent.contentOffset.y; look(); }} onContentSizeChange={(_, h) => { tall.current = h; }} refreshControl={Platform.OS === 'web' ? undefined : <RefreshControl refreshing={false} onRefresh={top} />} scrollEventThrottle={64} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: ins.top + 14, paddingHorizontal: 12, gap: 12, paddingBottom: SIZE.tabs - SIZE.under + dock + 24 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 60, gap: 8 }}><IconButton name="back" label={me ? `${t.back}. ${WAYS[0][lang]}` : t.enter} onPress={() => (me ? flowFrom(c.ink, () => router.navigate('/to/see')) : router.canGoBack() ? router.back() : router.replace('/enter'))} /><View style={{ flex: 1 }}><Cut big>{t.title}</Cut></View>{me ? <><IconButton name="repeat" label={t.again} onPress={top} /><IconButton name="edit" label={t.tune} onPress={() => router.push('/day')} /></> : null}</View>
          {lost ? <Failed onPress={again} /> : wait || !size.h ? <Loading /> : !items.length ? !me ? <Early title={t.bare} text={t.bareText} login={t.login} /> : <Empty title={t.none} text={t.noneText} action={t.put} onPress={() => router.push('/make')} /> : (
            <>
              <Grid ref={grid} items={items} row={row} leak={leak} onOpen={(i) => void dive(i)} line={<Glass style={{ gap: 6 }}><T look="title">{t.was}</T><T look="soft">{t.wasText}</T></Glass>} />
              {over ? !me ? <Early title={t.early} text={t.earlyText} login={t.login} /> : <Glass style={{ gap: 10 }}><T look="title">{t.over}</T><T look="soft">{t.overText}</T><Clear title={t.put} onPress={() => router.push('/make')} /></Glass> : busy ? <Loading /> : null}
            </>
          )}
        </ScrollView>
      </GestureDetector>
      {deck && size.h && items.length ? <Deck items={items} start={Math.min(deck.start, items.length - 1)} box={deck.box} size={size} find={find} more={more} onClose={() => setDeck(null)} /> : null}
    </View>
  );
}
