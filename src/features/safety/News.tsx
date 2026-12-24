import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { db } from '@/core/data/client';
import { useAct, useRow, useRows } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import type { ReportReason, Row } from '@/core/db/types';
import { ago, useLang, words, type Lang } from '@/core/i18n';
import { Clear, Empty, Failed, Field, Gel, Glass, Icon, Line, Loading, Rule, Screen, T } from '@/core/ui';
import { day, useKinds, useReasons, type Kind } from './model';

type Notice = Row<'notices'>;
interface Said { title: string; text?: string; to?: string | null }
interface Ctx { name: string; thing: string; lang: Lang; data: Record<string, any> }
type Say = (n: Notice, c: Ctx) => Said;
const extra = new Map<string, Say>();
/** Слова для своего повода: noticeText('circle_meet', (n, { data, lang }) => ({ title: …, to: `/circle/${data.circle}` })). */
export const noticeText = (kind: string, say: Say) => { extra.set(kind, say); };

const useT = words({
  uk: {
    title: 'Що нового', empty: 'Поки тихо', emptyText: 'Тут зʼявляться відгуки, сліди та листи від нас.', someone: 'Хтось', yours: 'твоя річ', new: 'нове',
    reply: (n: string, x: string) => `${n} відгукується: «${x}»`, mark: (n: string) => `${n} бере твій слід`, talk: (n: string) => `${n} хоче поговорити`, grown: (n: string) => `${n}: з твоєї речі виросла нова`, welcome: 'Тебе впустили', tell_more: 'Розкажи трохи більше',
    held: (x: string) => `Приховали, поки дивимось: ${x}`, heldText: 'Надійшла термінова скарга. Людина подивиться протягом 24 годин і напише.', kept: (x: string) => `Перевірили й повернули: ${x}`, keptText: 'Усе гаразд, річ знову видно.', warned: (x: string) => `Попередження: ${x}`, removed: (x: string) => `Прибрали: ${x}`, paused: (d: string) => `Пауза до ${d}`, closed: 'Акаунт закрито',
    rule: 'Правило', human: 'Рішення ухвалила людина.', appeal: 'Оскаржити', why: 'Чому ти не згоден чи не згодна', send: 'Надіслати', sent: 'Надіслано. Перегляне інша людина, відповімо за 7 днів.', appealYes: 'Ти маєш рацію, рішення скасовано', appealNo: 'Переглянули ще раз, рішення лишається',
    done: 'Дякуємо, подивилися', doneRemoved: 'Це прибрали.', doneActed: 'Ми вжили заходів.', doneKept: 'Порушення не знайшли, тож лишили як є.', urgent: 'Термінова скарга', circle_meet: (x: string) => `Нова зустріч: ${x}`, circle_full: 'Коло набрало 50 людей', places: 'Що тут можна', row: 'Що нового', review: 'Черга', reviewText: (n: number) => (n ? `Чекає: ${n}` : 'Нікого немає'),
  },
  ru: {
    title: 'Что нового', empty: 'Пока тихо', emptyText: 'Здесь появятся отклики, следы и письма от нас.', someone: 'Кто-то', yours: 'твоя вещь', new: 'новое',
    reply: (n: string, x: string) => `${n} откликается: «${x}»`, mark: (n: string) => `${n} берёт твой след`, talk: (n: string) => `${n} хочет поговорить`, grown: (n: string) => `${n}: из твоей вещи выросла новая`, welcome: 'Тебя впустили', tell_more: 'Расскажи чуть больше',
    held: (x: string) => `Скрыли, пока смотрим: ${x}`, heldText: 'Пришла срочная жалоба. Человек посмотрит в течение 24 часов и напишет.', kept: (x: string) => `Проверили и вернули: ${x}`, keptText: 'Всё в порядке, вещь снова видно.', warned: (x: string) => `Предупреждение: ${x}`, removed: (x: string) => `Убрали: ${x}`, paused: (d: string) => `Пауза до ${d}`, closed: 'Аккаунт закрыт',
    rule: 'Правило', human: 'Решение принял человек.', appeal: 'Обжаловать', why: 'Почему ты не согласен или не согласна', send: 'Отправить', sent: 'Отправлено. Посмотрит другой человек, ответим за 7 дней.', appealYes: 'Ты прав(а), решение отменено', appealNo: 'Посмотрели ещё раз, решение остаётся',
    done: 'Спасибо, посмотрели', doneRemoved: 'Это убрали.', doneActed: 'Мы приняли меры.', doneKept: 'Нарушения не нашли, поэтому оставили как есть.', urgent: 'Срочная жалоба', circle_meet: (x: string) => `Новая встреча: ${x}`, circle_full: 'Круг набрал 50 человек', places: 'Что здесь можно', row: 'Что нового', review: 'Очередь', reviewText: (n: number) => (n ? `Ждёт: ${n}` : 'Никого нет'),
  },
});
const APPEALS = ['warned', 'removed', 'paused', 'closed'];

export function News() {
  const t = useT(), me = useMe(), q = useRows('notices', { where: { owner_id: me ?? undefined }, order: [['created_at', 'desc']], limit: 100 }, { live: true }), list = q.data ?? [], fresh = list.filter((n) => !n.seen_at).length;
  // «Новое» отмечаем прочитанным не сразу, чтобы человек успел увидеть, что именно новое.
  const [old, setOld] = useState<Set<string> | null>(null);
  useEffect(() => { if (q.data && !old) setOld(new Set(q.data.filter((n) => n.seen_at).map((n) => n.id))); }, [q.data, old]);
  useEffect(() => { if (!me || !fresh) return; const id = setTimeout(() => { db.update('notices', { owner_id: me, seen_at: null }, { seen_at: new Date().toISOString() }).catch(() => {}); }, 1500); return () => clearTimeout(id); }, [me, fresh]);
  return (
    <Screen title={t.title} back>
      {q.isError ? <Failed onPress={() => q.refetch()} /> : q.isPending ? <Loading /> : !list.length ? <Empty title={t.empty} text={t.emptyText} /> : list.map((n) => <Item key={n.id} n={n} fresh={!!old && !old.has(n.id)} appealed={list.some((x) => x.kind === 'appeal_done' && (x.data as { decision?: string }).decision === (n.data as { decision?: string }).decision)} />)}
    </Screen>
  );
}
function Item({ n, fresh, appealed }: { n: Notice; fresh: boolean; appealed: boolean }) {
  const t = useT(), names = useReasons(), kinds = useKinds(), { lang } = useLang(), data = (n.data ?? {}) as Record<string, any>;
  const from = useRow('profiles', { id: n.from_id ?? undefined }).data, thing = useRow('things', { id: n.thing_id ?? undefined }).data, reply = useRow('replies', { id: n.kind === 'reply' ? data.reply : undefined }).data;
  const name = from?.name ?? t.someone, what = data.title || (data.kind ? kinds[data.kind as Kind] : '') || t.yours, there = n.thing_id ? `/thing/${n.thing_id}` : null, rule = data.rule ? `${t.rule}: ${names[data.rule as ReportReason]}` : '';
  const own = extra.get(n.kind);
  const s: Said = own ? own(n, { name, thing: thing?.title ?? '', lang, data }) : ((): Said => {
    switch (n.kind) {
      case 'reply': return { title: t.reply(name, thing?.title ?? ''), text: reply?.body, to: there };
      case 'mark': return { title: t.mark(name), to: from ? `/world/${from.handle}` : null };
      case 'talk': return { title: t.talk(name), text: thing?.title, to: data.talk ? `/talk/${data.talk}` : null };
      case 'grown': return { title: t.grown(name), text: thing?.title, to: there };
      case 'welcome': return { title: t.welcome, text: data.words, to: '/make' };
      case 'tell_more': return { title: t.tell_more, text: data.words, to: '/wait' };
      case 'held': return { title: t.held(what), text: t.heldText };
      case 'kept': return { title: t.kept(what), text: data.words || t.keptText };
      case 'warned': return { title: t.warned(what), text: `${data.words}\n${rule}. ${t.human}` };
      case 'removed': return { title: t.removed(what), text: `${data.words}\n${rule}. ${t.human}` };
      case 'paused': return { title: t.paused(data.until ? day(data.until, lang) : ''), text: `${data.words}\n${rule}. ${t.human}` };
      case 'closed': return { title: t.closed, text: `${data.words}\n${rule}. ${t.human}` };
      case 'appeal_done': return { title: data.yes ? t.appealYes : t.appealNo, text: data.words };
      case 'report_done': return { title: t.done, text: data.removed ? t.doneRemoved : data.acted ? t.doneActed : t.doneKept };
      case 'urgent': return { title: t.urgent, text: [kinds[data.kind as Kind], names[data.reason as ReportReason]].filter(Boolean).join('. '), to: '/review' };
      case 'circle_meet': return { title: t.circle_meet(data.title ?? ''), to: data.circle ? `/circle/${data.circle}` : null };
      case 'circle_full': return { title: t.circle_full, to: data.circle ? `/circle/${data.circle}` : null };
      default: return { title: from ? name : t.new, text: thing?.title, to: there };
    }
  })();
  return (
    <Glass style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 10 }}><T look="lead" style={{ flex: 1 }}>{s.title}</T><T look="small">{fresh ? `${t.new}, ` : ''}{ago(n.created_at)}</T></View>
      {s.text ? <T>{s.text}</T> : null}
      {APPEALS.includes(n.kind) && data.decision && !appealed ? <AppealForm decision={data.decision} /> : null}
      {s.to ? <Go to={s.to} label={s.title} /> : null}
    </Glass>
  );
}
const useGo = words({ uk: { open: 'Відкрити' }, ru: { open: 'Открыть' } });
function Go({ to, label }: { to: string; label: string }) { const t = useGo(); return <Clear title={t.open} label={`${t.open}: ${label}`} onPress={() => router.push(to as '/')} />; }

/** Обжаловать решение. Один раз, до 30 дней. */
export function AppealForm({ decision, main }: { decision: string; main?: boolean }) {
  const t = useT(), [open, setOpen] = useState(false), [text, setText] = useState(''), [sent, setSent] = useState(false), go = useAct(() => db.rpc('appeal', { decision, words: text.trim() }), () => setSent(true));
  if (sent) return <T look="bold">{t.sent}</T>;
  if (!open) return main ? <Gel title={t.appeal} onPress={() => setOpen(true)} /> : <Clear title={t.appeal} onPress={() => setOpen(true)} />;
  return <><Field label={t.why} value={text} onChangeText={setText} multiline maxLength={1000} /><Gel title={t.send} busy={go.busy} disabled={!text.trim()} onPress={() => go.run()} /></>;
}
/** Строка в «Я»: что нового, а у модератора ещё очередь. */
export function NewsRow({ mod, waiting }: { mod: boolean; waiting: number }) {
  const t = useT(), me = useMe(), n = useRows('notices', { where: { owner_id: me ?? undefined, seen_at: null } }, { live: true }).data?.length ?? 0;
  return <Glass><Line title={t.row} text={n ? `${t.new}: ${n}` : undefined} left={<Icon name="bell" />} onPress={() => router.push('/news')} /><Rule /><Line title={t.places} left={<Icon name="grid" />} onPress={() => router.push('/places')} />{mod ? <><Rule /><Line title={t.review} text={t.reviewText(waiting)} left={<Icon name="flag" />} onPress={() => router.push('/review')} /></> : null}</Glass>;
}
