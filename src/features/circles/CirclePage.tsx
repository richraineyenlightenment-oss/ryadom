import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { LIMITS } from '@/core/config';
import { db } from '@/core/data/client';
import { useAct, useProfile, useRow, useRows } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import type { Row } from '@/core/db/types';
import { useInfect, useTheme } from '@/core/design/theme';
import { ago, words } from '@/core/i18n';
import { Clear, Empty, Failed, Gel, Glass, IconButton, Line, Loading, Motif, Press, Rule, Screen, T, ThingArt, Toggle, say, useWidth } from '@/core/ui';
import type { Piece } from './blend';
import { Beside } from './Beside';
import { useBlend, useCrew, useIsModerator, useMembers, useNaming, useShelf, type Circle, type Person } from './data';
import { Meets } from './Meets';
import { CircleForm, Faces, go, report, useYou } from './parts';

const useT = words({
  uk: {
    circle: 'Коло', gone: 'Цього кола вже немає', near: 'До кіл', me: 'Мені теж близько', locked: 'Увійти можна, коли приймуть твою першу річ.', full: 'Тут уже пʼятдесят людей, і всі знають одне одного. Скоро поруч відкриється друге коло.', welcome: 'Ти в колі. Постав на полицю щось своє',
    shelf: 'Полиця', empty: 'Полиця порожня. Перша річ задасть тон.', put: 'Поставити своє', ready: 'Готово', nothing: 'У тебе ще немає показаних речей.', make: 'Покласти річ', on: 'На полиці', off: 'Не на полиці', talk: 'Розмова', silent: 'Поки тихо', talkIn: 'Розмова відкривається тим, хто в колі.',
    look: 'З чого складено цей вигляд', lookText: 'Коло не має свого дизайну. Люди віддають йому шматки своїх світів по черзі, і щодня черга зсувається.', color: 'Колір', font: 'Літери', tex: 'Фактура', motif: 'Знак', shape: 'Форма', move: 'Рух',
    menu: 'Меню кола', flag: 'Поскаржитися на коло', leave: 'Вийти з кола', leaveSure: 'Вийти? Твої речі підуть з полиці', edit: 'Змінити назву', drop: 'Прибрати коло', dropSure: 'Прибрати назавжди, разом з розмовою?', close: 'Закрити',
  },
  ru: {
    circle: 'Круг', gone: 'Этого круга уже нет', near: 'К кругам', me: 'Мне тоже близко', locked: 'Войти можно, когда примут твою первую вещь.', full: 'Здесь уже пятьдесят человек, и все знают друг друга. Скоро рядом откроется второй круг.', welcome: 'Ты в круге. Поставь на полку что-нибудь своё',
    shelf: 'Полка', empty: 'Полка пустая. Первая вещь задаст тон.', put: 'Поставить своё', ready: 'Готово', nothing: 'У тебя ещё нет показанных вещей.', make: 'Положить вещь', on: 'На полке', off: 'Не на полке', talk: 'Разговор', silent: 'Пока тихо', talkIn: 'Разговор открывается тем, кто в круге.',
    look: 'Из чего сложен этот вид', lookText: 'У круга нет своего дизайна. Люди отдают ему куски своих миров по очереди, и каждый день очередь сдвигается.', color: 'Цвет', font: 'Буквы', tex: 'Фактура', motif: 'Знак', shape: 'Форма', move: 'Движение',
    menu: 'Меню круга', flag: 'Пожаловаться на круг', leave: 'Выйти из круга', leaveSure: 'Выйти? Твои вещи уйдут с полки', edit: 'Изменить название', drop: 'Убрать круг', dropSure: 'Убрать навсегда, вместе с разговором?', close: 'Закрыть',
  },
});

export function CirclePage() {
  const t = useT(), { id } = useLocalSearchParams<{ id: string }>(), circle = useRow('circles', { id }), { world } = useBlend(circle.data?.id);
  useInfect(world, 1, !!circle.data);
  if (circle.isError) return <Screen back title={t.circle}><Failed onPress={() => circle.refetch()} /></Screen>;
  if (circle.isPending) return <Screen back><Loading /></Screen>;
  if (!circle.data) return <Screen back title={t.circle}><Empty title={t.gone} action={t.near} onPress={() => router.replace('/near?part=circles' as never)} /></Screen>;
  return <Inside circle={circle.data} />;
}

function Inside({ circle }: { circle: Circle }) {
  const t = useT(), me = useMe(), member = useProfile()?.status === 'member', { name, line } = useNaming(), ids = useMembers(circle.id), { people, worlds } = useCrew(ids), inside = !!me && ids.includes(me), [menu, setMenu] = useState(false);
  const join = useAct(() => db.rpc('join_circle', { circle: circle.id }), () => say(t.welcome));
  return (
    <Screen back title={name(circle)} poster={circle.topic_id} right={<IconButton name={menu ? 'close' : 'more'} label={menu ? t.close : t.menu} onPress={() => setMenu(!menu)} />}>
      {menu ? <Menu circle={circle} inside={inside} close={() => setMenu(false)} /> : null}
      <Glass style={{ gap: 12 }}>
        <T look="lead">{line(circle)}</T><Faces people={people} worlds={worlds} me={me} />
        {inside ? null : !member ? <T look="bold">{t.locked}</T> : ids.length >= LIMITS.circle ? <T look="bold">{t.full}</T> : <Gel title={t.me} onPress={() => join.run()} busy={join.busy} />}
      </Glass>
      <Shelf circle={circle.id} inside={inside} people={people} />
      {inside ? <><Talk circle={circle} people={people} /><Beside circle={circle.id} /><Meets circle={circle.id} /></> : <Glass><T look="soft">{t.talkIn}</T></Glass>}
      <Made circle={circle.id} people={people} />
    </Screen>
  );
}

function Shelf({ circle, inside, people }: { circle: string; inside: boolean; people: Person[] }) {
  const t = useT(), me = useMe(), list = useShelf(circle), [putting, setPutting] = useState(false), width = (useWidth() - 24 - 12) / 2;
  const own = useRows('things', { where: { author_id: me ?? undefined, state: 'live' }, order: [['live_at', 'desc']] }, { enabled: putting }).data, on = new Set(list.map((x) => x.id));
  const flip = useAct(async (thing: string) => { if (on.has(thing)) await db.remove('circle_things', { circle_id: circle, thing_id: thing }); else await db.insert('circle_things', { circle_id: circle, thing_id: thing }); });
  // Две колонки, вещи по очереди: новая слева сверху.
  const cols: Row<'things'>[][] = [[], []]; list.forEach((x, i) => cols[i % 2].push(x));
  return (
    <>
      <Glass style={{ gap: 12 }}>
        <T look="title">{t.shelf}</T>{list.length ? null : <T look="soft">{t.empty}</T>}
        {putting ? <>
          {!own ? <Loading /> : own.length ? own.map((x) => <Toggle key={x.id} title={x.title} text={on.has(x.id) ? t.on : t.off} value={on.has(x.id)} onChange={() => flip.run(x.id)} />) : <T look="soft">{t.nothing}</T>}
          <Clear title={t.make} icon="plus" onPress={() => router.push('/make')} /><Clear title={t.ready} icon="check" onPress={() => setPutting(false)} />
        </> : inside ? <Clear title={t.put} icon="plus" onPress={() => setPutting(true)} /> : null}
      </Glass>
      {list.length ? <View style={{ flexDirection: 'row', gap: 12 }}>{cols.map((col, n) => (
        <View key={n} style={{ width, gap: 18, paddingTop: n ? 22 : 0 }}>{col.map((x) => { const by = people.find((p) => p.id === x.author_id)?.name; return (
          <Press key={x.id} label={`${x.title}${by ? `. ${by}` : ''}`} onPress={() => go(`/thing/${x.id}`)} style={{ alignItems: 'center', gap: 8 }}>
            <ThingArt thing={x} width={width - 12} max={width * 1.25} />
            <Glass style={{ paddingVertical: 6, paddingHorizontal: 12, maxWidth: width }}><T look="bold" size={15} numberOfLines={1}>{x.title}</T>{by ? <T look="small" numberOfLines={1}>{by}</T> : null}</Glass>
          </Press>); })}</View>))}</View> : null}
    </>
  );
}

function Talk({ circle, people }: { circle: Circle; people: Person[] }) {
  const t = useT(), you = useYou(), me = useMe(), last = useRows('messages', { where: { talk_id: circle.talk_id, gone_at: null }, order: [['created_at', 'desc']], limit: 5 }, { live: true }).data?.find((m) => m.author_id === me || people.some((p) => p.id === m.author_id));
  const by = last && (last.author_id === me ? you.you : people.find((p) => p.id === last.author_id)?.name);
  return <Glass><Line title={t.talk} text={last ? [`${by}: ${last.body || '…'}`, ago(last.created_at)].join(', ') : t.silent} onPress={() => go(`/talk/${circle.talk_id}`)} /></Glass>;
}

function Made({ circle, people }: { circle: string; people: Person[] }) {
  const t = useT(), { from, world } = useBlend(circle), { ink } = useTheme(), by = Object.entries(from) as [Piece, string][];
  if (!by.length) return null;
  return (
    <Glass style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Motif world={world} size={30} color={ink} /><View style={{ flex: 1 }}><T look="title">{t.look}</T></View></View>
      <T look="soft">{t.lookText}</T>
      {by.map(([piece, id], i) => { const p = people.find((x) => x.id === id); return p ? <View key={piece} style={{ gap: 10 }}>{i ? <Rule /> : null}<Press label={`${t[piece]}. ${p.name}`} onPress={() => go(`/world/${p.handle}`)} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 46, gap: 12 }}><T look="soft" style={{ width: 92 }}>{t[piece]}</T><T look="lead" style={{ flex: 1 }}>{p.name}</T></Press></View> : null; })}
    </Glass>
  );
}

function Menu({ circle, inside, close }: { circle: Circle; inside: boolean; close: () => void }) {
  const t = useT(), mod = useIsModerator(), [sure, setSure] = useState<'leave' | 'drop' | null>(null), [edit, setEdit] = useState(false);
  const leave = useAct(() => db.rpc('leave_circle', { circle: circle.id }), close), drop = useAct(() => db.remove('circles', { id: circle.id }), () => router.replace('/near?part=circles' as never));
  if (edit) return <Glass><CircleForm circle={circle} done={close} /></Glass>;
  return (
    <Glass style={{ gap: 10 }}>
      <Clear title={t.flag} icon="flag" onPress={() => report('circle', circle.id)} />
      {inside ? <Clear title={sure === 'leave' ? t.leaveSure : t.leave} danger={sure === 'leave'} onPress={() => (sure === 'leave' ? leave.run() : setSure('leave'))} busy={leave.busy} /> : null}
      {mod ? <><Clear title={t.edit} icon="edit" onPress={() => setEdit(true)} /><Clear danger icon="trash" title={sure === 'drop' ? t.dropSure : t.drop} onPress={() => (sure === 'drop' ? drop.run() : setSure('drop'))} busy={drop.busy} /></> : null}
    </Glass>
  );
}
