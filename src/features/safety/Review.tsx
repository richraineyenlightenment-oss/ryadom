import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, View } from 'react-native';
import { Image } from 'expo-image';
import { db } from '@/core/data/client';
import { useFile } from '@/core/data/files';
import { useAct, useRow, useRows } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import type { Row } from '@/core/db/types';
import { useTheme } from '@/core/design/theme';
import { ago, useLang, words } from '@/core/i18n';
import { Slot, slotFilled } from '@/core/slots';
import { Choice, Clear, Empty, Field, Gel, Glass, Rule, Screen, T, ThingArt, useThingFiles, useWidth } from '@/core/ui';
import { REASONS, covered, day, useKinds, useReasons, type Action, type Kind } from './model';
import { useIsModerator, useQueue } from './settings';

const useT = words({
  uk: {
    title: 'Черга', people: 'Нові люди', reports: 'Скарги', appeals: 'Оскарження', log: 'Журнал', no: 'Це для Микити й Матвія', quiet: 'Нікого', quietPeople: 'Усі речі на вхід уже отримали відповідь.', quietReports: 'Скарг немає.', quietAppeals: 'Ніхто не оскаржує рішень.', quietLog: 'Рішень ще не було.',
    how: 'Як зʼявилась', tools: 'Чим зроблено', noTools: 'Не написано, чим зроблено. Можна спитати.', ask: 'Подивись, як це зроблено, і напиши людині щось своє. Чи це добре, не оцінюємо.', words: 'Твої слова', wordsHint: 'Людина прочитає їх разом із відповіддю', welcome: 'Впустити', tell: 'Запитати ще', welcomed: 'Впустили', told: 'Запитання надіслано', lost: 'Людина подала заявку, але речі не видно',
    now: 'Зараз', today: 'Сьогодні', soon: 'Скоро', hidden: 'Уже приховано', filter: 'Помітив фільтр слів', from: 'Зі скарги', show: 'Показати', cover: 'Прикрито: може бути важко дивитися', open: 'Відкрити', before: 'Перед цим у розмові', other: 'Інша людина', rule: 'За яким правилом', what: 'Що робимо', decide: 'Вирішити', decided: 'Записано в журнал', why: 'Що саме не так', whyHint: 'Це побачить автор', whyKeep: 'Можна без пояснення', mine: 'Цю скаргу подав ти, тож вирішує другий із вас.',
    keep: 'Залишити', warn: 'Попередити', hide: 'Прибрати', pause: 'Пауза 7 днів', close: 'Закрити акаунт', child: 'Не зберігай, не пересилай і не показуй одне одному. Прибери, закрий акаунт і повідом на StopCrime.', stop: 'Відкрити StopCrime', harm: 'Не карай. Напиши людині й підкажи Lifeline Ukraine, 7333.',
    did: 'Рішення', theirs: 'Чому не згодні', yes: 'Повернути', nope: 'Рішення лишається', answer: 'Відповідь людині', yours: 'Вирішував ти, тож дивиться другий із вас.', answered: 'Відповідь надіслано', overturned: 'скасовано', by: 'вирішив(ла)', appealed: 'оскаржено',
  },
  ru: {
    title: 'Очередь', people: 'Новые люди', reports: 'Жалобы', appeals: 'Обжалования', log: 'Журнал', no: 'Это для Микиты и Матвея', quiet: 'Никого', quietPeople: 'Все вещи на вход уже получили ответ.', quietReports: 'Жалоб нет.', quietAppeals: 'Никто не обжалует решений.', quietLog: 'Решений ещё не было.',
    how: 'Как появилась', tools: 'Чем сделано', noTools: 'Не написано, чем сделано. Можно спросить.', ask: 'Посмотри, как это сделано, и напиши человеку что-то своё. Хорошо ли это, не оцениваем.', words: 'Твои слова', wordsHint: 'Человек прочитает их вместе с ответом', welcome: 'Впустить', tell: 'Спросить ещё', welcomed: 'Впустили', told: 'Вопрос отправлен', lost: 'Человек подал заявку, но вещи не видно',
    now: 'Сейчас', today: 'Сегодня', soon: 'Скоро', hidden: 'Уже скрыто', filter: 'Заметил фильтр слов', from: 'Из жалобы', show: 'Показать', cover: 'Прикрыто: может быть тяжело смотреть', open: 'Открыть', before: 'Перед этим в разговоре', other: 'Другой человек', rule: 'По какому правилу', what: 'Что делаем', decide: 'Решить', decided: 'Записано в журнал', why: 'Что именно не так', whyHint: 'Это увидит автор', whyKeep: 'Можно без пояснения', mine: 'Эту жалобу подал ты, поэтому решает второй из вас.',
    keep: 'Оставить', warn: 'Предупредить', hide: 'Убрать', pause: 'Пауза 7 дней', close: 'Закрыть аккаунт', child: 'Не сохраняй, не пересылай и не показывай друг другу. Убери, закрой аккаунт и сообщи на StopCrime.', stop: 'Открыть StopCrime', harm: 'Не наказывай. Напиши человеку и подскажи Lifeline Ukraine, 7333.',
    did: 'Решение', theirs: 'Почему не согласны', yes: 'Вернуть', nope: 'Решение остаётся', answer: 'Ответ человеку', yours: 'Решал ты, поэтому смотрит второй из вас.', answered: 'Ответ отправлен', overturned: 'отменено', by: 'решил(а)', appealed: 'обжаловано',
  },
});
type Tab = 'people' | 'reports' | 'appeals' | 'log';
export function Review() {
  const t = useT(), mod = useIsModerator(), q = useQueue(mod), [tab, setTab] = useState<Tab | null>(null);
  // Открываем там, где есть дело: срочная жалоба важнее новых людей.
  const first: Tab = q.reports.some((r) => r.urgency === 1) ? 'reports' : q.people.length ? 'people' : q.reports.length ? 'reports' : q.appeals.length ? 'appeals' : 'people', at = tab ?? first;
  if (!mod) return <Screen title={t.title} back><Empty title={t.no} /></Screen>;
  const count = (n: number) => (n ? ` · ${n}` : '');
  return (
    <Screen title={t.title} back>
      <Choice label={t.title} value={at} onChange={setTab} options={[{ id: 'people', name: t.people + count(q.people.length) }, { id: 'reports', name: t.reports + count(q.reports.length) }, { id: 'appeals', name: t.appeals + count(q.appeals.length) }, { id: 'log', name: t.log }]} />
      {at === 'people' ? (q.people.length ? q.people.map((p) => <Newcomer key={p.id} person={p} />) : <Empty title={t.quiet} text={t.quietPeople} />) : null}
      {at === 'reports' ? (q.reports.length ? q.reports.map((r) => <Complaint key={r.id} report={r} />) : <Empty title={t.quiet} text={t.quietReports} />) : null}
      {at === 'appeals' ? (q.appeals.length ? q.appeals.map((d) => <Appeal key={d.id} d={d} />) : <Empty title={t.quiet} text={t.quietAppeals} />) : null}
      {at === 'log' ? <Journal /> : null}
    </Screen>
  );
}

/** Новый человек. Сначала вещь и рассказ, потом слова: кнопка просыпается, когда есть что сказать. */
function Newcomer({ person }: { person: Row<'profiles'> }) {
  const t = useT(), thing = useRows('things', { where: { author_id: person.id, state: 'entry' }, order: [['created_at', 'desc']], limit: 1 }).data?.[0], [text, setText] = useState(''), [yes, setYes] = useState(true);
  const answer = useAct(async (ok: boolean) => { setYes(ok); await db.rpc('review_entry', { person: person.id, yes: ok, words: text.trim() }); });
  return (
    <Glass style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}><T look="lead" style={{ flex: 1 }}>{person.name}</T>{thing ? <T look="small">{ago(thing.created_at)}</T> : null}</View>
      {thing ? <Entry thing={thing} /> : <T look="soft">{t.lost}</T>}
      <Rule /><T look="soft">{t.ask}</T>
      <Field label={t.words} hint={t.wordsHint} value={text} onChangeText={setText} multiline maxLength={1000} />
      <Gel title={t.welcome} busy={answer.busy && yes} disabled={!text.trim() || answer.busy} onPress={() => answer.run(true)} />
      <Clear title={t.tell} busy={answer.busy && !yes} disabled={!text.trim() || answer.busy} onPress={() => answer.run(false)} />
    </Glass>
  );
}
function Entry({ thing }: { thing: Row<'things'> }) {
  const t = useT(), files = useThingFiles(thing.id), width = useWidth() - 56, body = { thing, files, large: true };
  return (
    <>
      <View style={{ alignItems: 'center', paddingVertical: 8 }}>{slotFilled('thing.body', body) ? <Slot name="thing.body" props={body} only /> : <ThingArt thing={thing} files={files} width={width * 0.8} max={320} />}</View>
      <View><T look="title">{thing.title}</T><T look="soft">{[thing.craft, thing.body].filter(Boolean).join('. ')}</T></View>
      <View><T look="bold">{t.how}</T><T>{thing.how}</T></View>
      <View><T look="bold">{t.tools}</T><T look={thing.tools ? 'body' : 'soft'}>{thing.tools || t.noTools}</T></View>
    </>
  );
}

interface Snap { title?: string; body?: string; how?: string; path?: string | null; file?: string; files?: { path: string; kind: string }[]; before?: { by: string; body: string }[]; thing?: string; handle?: string }
function Shot({ bucket, path }: { bucket: 'things' | 'talks'; path: string }) { const src = useFile(bucket, path); return <Image source={src} style={{ width: 132, height: 132, borderRadius: 10 }} contentFit="cover" />; }
function Complaint({ report: r }: { report: Row<'reports'> }) {
  const t = useT(), theme = useTheme(), names = useReasons(), kinds = useKinds(), me = useMe(), snap = r.snapshot as Snap, kind = r.kind as Kind;
  const about = useRow('profiles', { id: r.about_id ?? undefined }).data, mine = r.reporter_id === me;
  const [open, setOpen] = useState(!covered(r.reason)), [rule, setRule] = useState(r.reason), [action, setAction] = useState<Action>('keep'), [text, setText] = useState('');
  const person = kind === 'person', actions = (['keep', 'warn', 'hide', 'pause', 'close'] as Action[]).filter((a) => !(a === 'hide' && person) && !(!r.about_id && (a === 'pause' || a === 'close' || a === 'warn')));
  const go = useAct(() => db.rpc('decide', { report: r.id, action, rule, words: text.trim() }));
  const see = kind === 'person' && snap.handle ? `/world/${snap.handle}` : kind === 'thing' ? `/thing/${r.target_id}` : (kind === 'reply' || kind === 'credit') && snap.thing ? `/thing/${snap.thing}` : kind === 'step' && snap.thing ? `/path/${snap.thing}` : null;
  const shots = [...(snap.files ?? []).filter((f) => f.kind === 'image').map((f) => ({ bucket: 'things' as const, path: f.path })), ...(snap.path && snap.file === 'image' ? [{ bucket: 'talks' as const, path: snap.path }] : [])];
  return (
    <Glass style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <View style={{ backgroundColor: r.urgency === 1 ? theme.danger : theme.chip, paddingHorizontal: 9, paddingVertical: 3 }}><T look="bold" size={14} color={r.urgency === 1 ? (theme.dark ? '#000000' : '#ffffff') : theme.on}>{[t.now, t.today, t.soon][r.urgency - 1]}</T></View>
        <T look="small" style={{ flex: 1 }}>{[kinds[kind], about?.name, ago(r.created_at)].filter(Boolean).join(', ')}</T>{r.hidden ? <T look="small">{t.hidden}</T> : null}
      </View>
      <T look="lead">{names[r.reason]}</T>
      {r.reporter_id ? r.words ? <View><T look="small">{t.from}</T><T>{r.words}</T></View> : null : <T look="small">{t.filter}</T>}
      <Rule />
      {open ? (
        <View style={{ gap: 8 }}>
          {snap.before?.length ? <View style={{ gap: 3 }}><T look="small">{t.before}</T>{snap.before.map((b, i) => <T key={i} look="soft">{b.by === r.about_id ? about?.name : t.other}: {b.body}</T>)}</View> : null}
          {snap.title ? <T look="bold">{snap.title}</T> : null}{snap.body ? <T>{snap.body}</T> : null}
          {shots.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{shots.map((s) => <Shot key={s.path} {...s} />)}</View> : null}
          {see ? <Clear title={t.open} onPress={() => router.push(see as '/')} /> : null}
        </View>
      ) : <View style={{ gap: 10 }}><T look="soft">{t.cover}</T><Clear title={t.show} onPress={() => setOpen(true)} /></View>}
      {r.reason === 'child' ? <><T look="bold" color={theme.danger}>{t.child}</T><Clear title={t.stop} onPress={() => Linking.openURL('https://stopcrime.ua/net-crime')} /></> : r.reason === 'harm' ? <T look="bold">{t.harm}</T> : null}
      <Rule />
      {mine ? <T look="soft">{t.mine}</T> : (
        <>
          <T look="bold">{t.what}</T><Choice label={t.what} value={action} onChange={setAction} options={actions.map((id) => ({ id, name: t[id] }))} />
          {action !== 'keep' ? <><T look="bold">{t.rule}</T><Choice label={t.rule} value={rule} onChange={setRule} options={REASONS.map((id) => ({ id, name: names[id] }))} /></> : null}
          <Field label={t.why} hint={action === 'keep' ? t.whyKeep : t.whyHint} value={text} onChangeText={setText} multiline maxLength={1000} />
          <Gel title={t.decide} busy={go.busy} disabled={action !== 'keep' && !text.trim()} onPress={() => go.run()} />
        </>
      )}
    </Glass>
  );
}
function Appeal({ d }: { d: Row<'decisions'> }) {
  const t = useT(), me = useMe(), names = useReasons(), [text, setText] = useState(''), go = useAct((yes: boolean) => db.rpc('review_appeal', { decision: d.id, yes, words: text.trim() }));
  return (
    <Glass style={{ gap: 12 }}>
      <T look="lead">{[d.about_name, d.title].filter(Boolean).join(', ')}</T>
      <View><T look="small">{t.did}</T><T>{t[d.action as Action]}. {names[d.rule]}</T><T look="soft">{d.words}</T></View>
      <View><T look="small">{t.theirs}</T><T>{d.appeal_words}</T></View><Rule />
      {d.moderator_id === me ? <T look="soft">{t.yours}</T> : <><Field label={t.answer} value={text} onChangeText={setText} multiline maxLength={1000} /><Gel title={t.yes} busy={go.busy} disabled={!text.trim()} onPress={() => go.run(true)} /><Clear title={t.nope} disabled={!text.trim() || go.busy} onPress={() => go.run(false)} /></>}
    </Glass>
  );
}
function Journal() {
  const t = useT(), names = useReasons(), kinds = useKinds(), { lang } = useLang(), list = useRows('decisions', { order: [['created_at', 'desc']], limit: 100 }).data ?? [], ids = [...new Set(list.map((d) => d.moderator_id))];
  const mods = useRows('profiles', { where: { id: { in: ids } } }, { enabled: ids.length > 0 }).data ?? [];
  const back = useAct((id: string) => db.rpc('give_back', { decision: id }));
  if (!list.length) return <Empty title={t.quiet} text={t.quietLog} />;
  return (
    <Glass style={{ gap: 12 }}>
      {list.map((d, i) => <View key={d.id} style={{ gap: 2 }}>{i ? <Rule /> : null}
        <T look="bold">{t[d.action as Action]}: {[d.title || kinds[d.kind as Kind], d.about_name].filter(Boolean).join(', ')}</T>
        <T look="small">{[day(d.created_at, lang), names[d.rule], `${t.by} ${mods.find((m) => m.id === d.moderator_id)?.name ?? '?'}`, d.appeal_done_at ? (d.appeal_yes ? t.overturned : t.nope.toLowerCase()) : d.appeal_at ? t.appealed : ''].filter(Boolean).join(', ')}</T>{d.words ? <T look="soft">{d.words}</T> : null}
        {!d.about_id && d.action === 'hide' && !d.appeal_done_at ? <Clear title={t.yes} label={`${t.yes}: ${d.title}`} disabled={back.busy} onPress={() => back.run(d.id)} /> : null}
      </View>)}
    </Glass>
  );
}
