// Встречи вживую. Адрес видит только круг.
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { db } from '@/core/data/client';
import { useAct, useRows } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import type { Row } from '@/core/db/types';
import { useTheme } from '@/core/design/theme';
import { useLang, words } from '@/core/i18n';
import { SIZE } from '@/core/design/tokens';
import { Clear, Field, Gel, Glass, IconButton, Press, Rule, T } from '@/core/ui';
import { Crew, report, useYou } from './parts';
import { useCrew, useIsModerator } from './data';

const useT = words({
  uk: { title: 'Зустрітися наживо', none: 'Поки нічого. Поклич сам: дах, майстерня, лавка у дворі.', call: 'Покликати', go: 'Йду', stay: 'Не йду', cancel: 'Скасувати зустріч', sure: 'Точно скасувати?', flag: 'Поскаржитися на зустріч', what: 'Що робимо', whatSample: 'Знімаємо на даху', place: 'Де', placeHint: 'Уперше краще в людному місці', note: 'Що взяти з собою', day: 'День', hour: 'Початок', send: 'Покликати коло', back: 'Передумав', only: 'Адресу бачить тільки коло', late: 'Цей час уже минув' },
  ru: { title: 'Встретиться вживую', none: 'Пока ничего. Позови сам: крыша, мастерская, лавка во дворе.', call: 'Позвать', go: 'Иду', stay: 'Не иду', cancel: 'Отменить встречу', sure: 'Точно отменить?', flag: 'Пожаловаться на встречу', what: 'Что делаем', whatSample: 'Снимаем на крыше', place: 'Где', placeHint: 'В первый раз лучше в людном месте', note: 'Что взять с собой', day: 'День', hour: 'Начало', send: 'Позвать круг', back: 'Отмена', only: 'Адрес видит только круг', late: 'Это время уже прошло' },
});
const local = (lang: string) => (lang === 'ru' ? 'ru-RU' : 'uk-UA');

export function Meets({ circle }: { circle: string }) {
  const t = useT(), [making, setMaking] = useState(false), since = useMemo(() => new Date(Date.now() - 3 * 3_600_000).toISOString(), []);
  const list = useRows('circle_meets', { where: { circle_id: circle, starts_at: { gte: since } }, order: [['starts_at', 'asc']] }, { live: true }).data ?? [];
  return (
    <Glass style={{ gap: 12 }}>
      <T look="title">{t.title}</T>
      {making ? <Form circle={circle} done={() => setMaking(false)} /> : <>
        {list.length ? list.map((m, i) => <View key={m.id} style={{ gap: 12 }}>{i ? <Rule /> : null}<Meet meet={m} /></View>) : <T look="soft">{t.none}</T>}
        <Clear title={t.call} icon="plus" onPress={() => setMaking(true)} />
      </>}
    </Glass>
  );
}
function Meet({ meet }: { meet: Row<'circle_meets'> }) {
  const t = useT(), you = useYou(), me = useMe(), mod = useIsModerator(), theme = useTheme(), lang = local(useLang((s) => s.lang)), d = new Date(meet.starts_at), [sure, setSure] = useState(false);
  const going = (useRows('meet_people', { where: { meet_id: meet.id }, order: [['created_at', 'asc']] }, { live: true }).data ?? []).map((p) => p.profile_id), { people, worlds } = useCrew(going), mine = going.includes(me ?? ''), own = meet.author_id === me;
  const flip = useAct(async () => { if (mine) await db.remove('meet_people', { meet_id: meet.id, profile_id: me! }); else await db.insert('meet_people', { meet_id: meet.id }); }), cancel = useAct(() => db.remove('circle_meets', { id: meet.id }));
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', gap: 14 }}>
        <View style={{ width: 54, alignItems: 'center' }}><T look="bold" size={14} color={theme.soft}>{d.toLocaleDateString(lang, { weekday: 'short' })}</T><T look="title" size={32}>{String(d.getDate())}</T><T look="small">{d.toLocaleDateString(lang, { month: 'short' })}</T></View>
        <View style={{ flex: 1, gap: 2 }}><T look="lead">{meet.title}</T><T>{`${d.toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' })}, ${meet.place}`}</T>{meet.note ? <T look="soft">{meet.note}</T> : null}</View>
        {own ? null : <IconButton name="flag" label={t.flag} onPress={() => report('meet', meet.id)} />}
      </View>
      {people.length ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Crew people={people} worlds={worlds} max={Math.min(4, people.length)} /><T look="soft" style={{ flex: 1 }}>{people.map((p) => (p.id === me ? you.you : p.name)).join(', ')}</T></View> : null}
      {own ? null : <Clear title={mine ? t.stay : t.go} icon={mine ? 'close' : 'check'} onPress={() => flip.run()} busy={flip.busy} />}
      {own || mod ? <Clear danger title={sure ? t.sure : t.cancel} onPress={() => (sure ? cancel.run() : setSure(true))} busy={cancel.busy} /> : null}
    </View>
  );
}
function Form({ circle, done }: { circle: string; done: () => void }) {
  const t = useT(), lang = local(useLang((s) => s.lang)), [title, setTitle] = useState(''), [place, setPlace] = useState(''), [note, setNote] = useState(''), [day, setDay] = useState('1'), [hour, setHour] = useState('12');
  const days = Array.from({ length: 21 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return { id: String(i), name: d.toLocaleDateString(lang, { weekday: 'short', day: 'numeric', month: 'short' }) }; });
  const at = new Date(); at.setDate(at.getDate() + Number(day)); at.setHours(Number(hour), 0, 0, 0); const late = at.getTime() <= Date.now();
  const send = useAct(() => db.insert('circle_meets', { circle_id: circle, title: title.trim(), place: place.trim(), note: note.trim(), starts_at: at.toISOString() }), done);
  return (
    <View style={{ gap: 14 }}>
      <Field label={t.what} placeholder={t.whatSample} value={title} onChangeText={setTitle} maxLength={60} />
      <Field label={t.place} hint={t.placeHint} value={place} onChangeText={setPlace} maxLength={120} />
      <Field label={t.note} value={note} onChangeText={setNote} maxLength={300} multiline />
      <View style={{ gap: 6 }}><T look="bold" size={15}>{t.day}</T><Strip label={t.day} value={day} onChange={setDay} options={days} /></View>
      <View style={{ gap: 6 }}><T look="bold" size={15}>{t.hour}</T><Strip label={t.hour} value={hour} onChange={setHour} options={Array.from({ length: 13 }, (_, i) => ({ id: String(i + 9), name: `${i + 9}:00` }))} /></View>
      <T look="soft">{late ? t.late : t.only}</T>
      <Gel title={t.send} onPress={() => send.run()} busy={send.busy} disabled={!title.trim() || !place.trim() || late} />
      <Clear title={t.back} onPress={done} />
    </View>
  );
}
/** Choice переносит кнопки на новую строку, а дни и часы удобнее одной лентой. */
function Strip({ value, options, onChange, label }: { value: string; options: { id: string; name: string }[]; onChange: (v: string) => void; label: string }) {
  const t = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="radiogroup" accessibilityLabel={label} contentContainerStyle={{ gap: 6 }}>
      {options.map((o) => { const on = o.id === value; return <Press key={o.id} accessibilityRole="radio" aria-checked={on} label={o.name} onPress={() => onChange(o.id)} style={{ minHeight: SIZE.tap, justifyContent: 'center', paddingHorizontal: 14, borderRadius: Math.min(23, t.radius), backgroundColor: on ? t.chip : t.field, borderWidth: 1, borderColor: on ? t.chip : t.line }}><T look="bold" color={on ? t.on : t.ink} size={15}>{o.name}</T></Press>; })}
    </ScrollView>
  );
}
