import { Image } from 'expo-image';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { View } from 'react-native';
import { db } from '@/core/data/client';
import { files as store, useFile } from '@/core/data/files';
import { useAct, useProfile, useRow, useRows } from '@/core/data/query';
import type { NewRow, Row } from '@/core/db/types';
import { useTheme } from '@/core/design/theme';
import { words } from '@/core/i18n';
import { Slot } from '@/core/slots';
import { BubbleThing, Buddy, Choice, Clear, FeedThing, Field, Gel, Glass, Icon, IconButton, Loading, Press, Screen, T, TapeThing, Toggle, say, type ThingFile } from '@/core/ui';
import { pickSound, soundFile, type PickedSound } from '@/features/music';
import { LabelPicker, saveLabels, type Label } from '@/features/safety';
import { photoMeta, pickPhotos, uploadPhoto, type Photo } from './photo';
import { useTopics } from './use';

const useT = words({
  uk: {
    what: 'Що кладеш?', workText: 'Фото, малюнок, шитво, текст', soundText: 'Біт, голос, шум двору', ideaText: 'Поділитися або віддати тому, хто зробить', meetText: 'Покликати зробити щось разом', extra: 'Ще: питання, позначка, як зроблено', other: 'Інше', title: 'Покласти', edit: 'Поправити', kind: 'Що це', work: 'Річ', sound: 'Звук', idea: 'Ідея', meet: 'Зустріч',
    photos: 'Додати фото', audio: 'Обрати звук', own: 'Це моє, разом із семплами', ownText: 'Чужу музику сюди не кладемо', step: 'Підпис до фото', stepHint: 'Наприклад: ескіз, примірка, зараз', drop: 'Прибрати', look: 'Як показати', print: 'Відбиток', leaf: 'Аркуш', raw: 'Цілком',
    name: 'Назва', craft: 'Одним словом', craftHint: 'Біт, шиття, фото', body: 'Кілька слів', bodyIdea: 'Ідея', bodyMeet: 'Де, коли і що робимо', topics: 'Про що це', topicsHint: 'За темами річ знаходять свої', want: 'Чого хочеш', show: 'Просто показати', ask: 'Почути думку', together: 'Зробити разом', give: 'Віддати', question: 'Про що спитати', questionHint: 'На точне питання відповідають частіше',
    how: 'Як зʼявилась', tools: 'Чим зроблено', toolsHint: 'Що зробив сам, а що інструмент. ШІ теж називаємо', publish: 'Випустити', save: 'Зберегти', draft: 'Лишити в чернетках', needTitle: 'Дай речі назву', needBody: 'Додай фото або кілька слів', needAudio: 'Обери звук', needOwn: 'Познач, що звук твій', out: 'Річ вийшла', kept: 'Лежить у чернетках', saved: 'Збережено', from: (n: string) => `Росте з ідеї «${n}»`, del: 'Прибрати річ', delSure: 'Точно прибрати назавжди',
  },
  ru: {
    what: 'Что кладёшь?', workText: 'Фото, рисунок, шитьё, текст', soundText: 'Бит, голос, шум двора', ideaText: 'Поделиться или отдать тому, кто сделает', meetText: 'Позвать сделать что-то вместе', extra: 'Ещё: вопрос, пометка, как сделано', other: 'Другое', title: 'Положить', edit: 'Поправить', kind: 'Что это', work: 'Вещь', sound: 'Звук', idea: 'Идея', meet: 'Встреча',
    photos: 'Добавить фото', audio: 'Выбрать звук', own: 'Это моё, вместе с семплами', ownText: 'Чужую музыку сюда не кладём', step: 'Подпись к фото', stepHint: 'Например: эскиз, примерка, сейчас', drop: 'Убрать', look: 'Как показать', print: 'Отпечаток', leaf: 'Лист', raw: 'Целиком',
    name: 'Название', craft: 'Одним словом', craftHint: 'Бит, шитьё, фото', body: 'Пара слов', bodyIdea: 'Идея', bodyMeet: 'Где, когда и что делаем', topics: 'Про что это', topicsHint: 'По темам вещь находят свои', want: 'Чего хочешь', show: 'Просто показать', ask: 'Услышать мнение', together: 'Сделать вместе', give: 'Отдать', question: 'О чём спросить', questionHint: 'На точный вопрос отвечают чаще',
    how: 'Как появилась', tools: 'Чем сделано', toolsHint: 'Что сделано руками, а что инструментом. ИИ тоже называем', publish: 'Выпустить', save: 'Сохранить', draft: 'Оставить в черновиках', needTitle: 'Дай вещи название', needBody: 'Добавь фото или пару слов', needAudio: 'Выбери звук', needOwn: 'Отметь, что звук твой', out: 'Вещь вышла', kept: 'Лежит в черновиках', saved: 'Сохранено', from: (n: string) => `Растёт из идеи «${n}»`, del: 'Убрать вещь', delSure: 'Точно убрать навсегда',
  },
});
type Show = 'print' | 'leaf' | 'raw' | 'cut';
interface Shot { key: string; label: string; photo?: Photo; row?: ThingFile }
const MAX = 8;

export function Make() {
  const { id, kind } = useLocalSearchParams<{ id?: string; kind?: Row<'things'>['kind'] }>(), t = useT(), my = useProfile(), q = useRow('things', { id: id || undefined, author_id: my?.id }), rows = useRows('thing_files', { where: { thing_id: id || undefined }, order: [['sort', 'asc']] }), topics = useRows('thing_topics', { where: { thing_id: id || undefined } }), labels = useRows('thing_labels', { where: { thing_id: id || undefined } });
  if (!my || (id && (q.isPending || rows.isPending || topics.isPending || labels.isPending))) return <Screen back title={t.title}><Loading /></Screen>;
  if (my.status !== 'member') return <Redirect href="/bring" />;
  if (!id && !kind) return <Kinds />;
  return <Form key={id ?? kind} old={q.data ?? null} files={rows.data ?? []} on={(topics.data ?? []).map((x) => x.topic_id)} warn={(labels.data ?? []).map((x) => x.label as Label)} kind={kind} />;
}

function Form({ old, files, on, warn, kind: first }: { old: Row<'things'> | null; files: ThingFile[]; on: string[]; warn: Label[]; kind?: Row<'things'>['kind'] }) {
  const t = useT(), topics = useTopics(), from = useRow('things', { id: old?.from_thing_id ?? undefined }).data, live = old?.state === 'live';
  const [v, setV] = useState({ kind: old?.kind ?? first ?? 'work', want: old?.want ?? (first === 'meet' ? 'together' : 'show'), title: old?.title ?? '', craft: old?.craft ?? '', body: old?.body ?? '', question: old?.question ?? '', how: old?.how ?? '', tools: old?.tools ?? '' }), set = (p: Partial<typeof v>) => setV((x) => ({ ...x, ...p }));
  const [tags, setTags] = useState(on), [labels, setLabels] = useState(warn), [shots, setShots] = useState<Shot[]>(files.filter((f) => f.kind === 'image').map((row) => ({ key: row.id, label: row.label, row }))), [tracks, setTracks] = useState(files.filter((f) => f.kind === 'audio')), [fresh, setFresh] = useState<PickedSound | null>(null), audio = tracks.length > 0 || !!fresh;
  const [look, setLook] = useState<Show | null>((files.find((f) => f.kind === 'image')?.meta as { look?: Show } | undefined)?.look ?? null), [own, setOwn] = useState(audio), [more, setMore] = useState(!!(old?.how || old?.tools || old?.question || warn.length || (old && old.want !== 'show'))), [sure, setSure] = useState(false), saved = useRef(old?.id ?? null), done = useRef(new Set<string>());
  const ratio = shots[0]?.photo ? shots[0].photo.width / shots[0].photo.height : shots[0]?.row?.width && shots[0].row.height ? shots[0].row.width / shots[0].row.height : 1, show: Show = look ?? (ratio > 0.8 && ratio < 1.25 ? 'print' : 'raw');
  const lack = !v.title.trim() ? t.needTitle : v.kind === 'sound' && !audio ? t.needAudio : v.kind === 'sound' && !own ? t.needOwn : !shots.length && !audio && !v.body.trim() ? t.needBody : null;

  // Поля других направлений пишут своё сами, когда у вещи уже есть id.
  const extra = useRef(new Map<string, (thing: string) => Promise<void>>()), later = useCallback((key: string, fn: ((thing: string) => Promise<void>) | null) => { if (fn) extra.current.set(key, fn); else extra.current.delete(key); }, []);
  /** Если связь пропала посередине, повтор продолжит с того же места: вещь и дошедшие файлы не двоятся. */
  const persist = async () => {
    const row = { ...v, title: v.title.trim(), craft: v.craft.trim(), body: v.body.trim(), question: v.want === 'show' ? '' : v.question.trim(), how: v.how.trim(), tools: v.tools.trim(), poster: v.kind === 'idea' && v.want === 'give' ? 'idea' : (tags[0] ?? 'calm') } satisfies Partial<NewRow<'things'>>;
    // У вещи с готовым плакатом он свой, его не меняем.
    const keepPoster = old?.poster && !topics.list.some((x) => x.id === old.poster) && !['calm', 'idea'].includes(old.poster);
    if (saved.current) await db.update('things', { id: saved.current }, { ...row, poster: keepPoster ? old!.poster : row.poster }); else saved.current = (await db.insert('things', row)).id;
    const thing_id = saved.current;
    await saveLabels(thing_id, labels); // раньше файлов и выпуска: без пометки вещь не покажется ни на миг
    const had = (await db.list('thing_topics', { where: { thing_id } })).map((x) => x.topic_id);
    for (const topic_id of had) if (!tags.includes(topic_id)) await db.remove('thing_topics', { thing_id, topic_id });
    for (const topic_id of tags) if (!had.includes(topic_id)) await db.insert('thing_topics', { thing_id, topic_id });
    for (const f of files) if (f.kind === 'image' ? !shots.some((s) => s.row?.id === f.id) : f.kind === 'audio' && !tracks.some((x) => x.id === f.id)) { await db.remove('thing_files', { id: f.id }); for (const p of [f.path, f.thumb_path]) if (p) await store.drop('things', p); }
    for (const [sort, s] of shots.entries()) {
      const meta = { look: show }, label = s.label.trim();
      if (s.row) await db.update('thing_files', { id: s.row.id }, { sort, label, meta: { ...(s.row.meta as object), ...(look ? meta : {}) } });
      else if (!done.current.has(s.key)) { await db.insert('thing_files', { thing_id, sort, label, meta: { ...meta, ...(await photoMeta(s.photo!)) }, ...(await uploadPhoto(s.photo!)) }); done.current.add(s.key); }
    }
    if (fresh && !done.current.has(fresh.file.uri)) { await soundFile(thing_id, fresh, (fresh.file.name ?? '').replace(/\.[^.]+$/, '').slice(0, 60)); done.current.add(fresh.file.uri); }
    for (const fn of extra.current.values()) await fn(thing_id);
    return thing_id;
  };
  const go = useAct(async (out: boolean) => { const id = await persist(); if (out && !live) await db.rpc('publish', { thing: id }); return { id, out }; }, ({ id, out }) => { say(live ? t.saved : out ? t.out : t.kept); if (out || live) { if (live && router.canGoBack()) router.back(); else router.replace(`/thing/${id}`); } else router.replace('/me'); });
  const del = useAct(async () => { for (const f of files) for (const p of [f.path, f.thumb_path]) if (p) await store.drop('things', p); await db.remove('things', { id: old!.id }); }, () => router.replace('/me'));
  const add = useAct(async () => { const list = await pickPhotos(MAX - shots.length); setShots((s) => [...s, ...list.map((photo) => ({ key: photo.uri, label: '', photo }))]); });
  const sound = useAct(async () => { const x = await pickSound(); if (x) { setFresh(x); setOwn(false); } });
  const wants = [{ id: 'show', name: t.show }, { id: 'look', name: t.ask }, { id: 'together', name: t.together }, { id: 'give', name: t.give }] as const;

  return (
    <Screen back title={old ? t.edit : t.title} footer={
      <View style={{ gap: 8 }}>{lack ? <Glass flat style={{ alignSelf: 'center', paddingHorizontal: 14, paddingVertical: 6 }}><T look="small">{lack}</T></Glass> : null}
        <View style={{ flexDirection: 'row', gap: 8 }}><View style={{ flex: 1 }}><Gel title={live ? t.save : t.publish} busy={go.busy} disabled={!!lack} onPress={() => go.run(true)} /></View>{live ? null : <View style={{ flex: 1 }}><Clear title={t.draft} disabled={!v.title.trim() || go.busy} onPress={() => go.run(false)} /></View>}</View></View>
    }>
      {from ? <Glass><T look="bold">{t.from(from.title)}</T></Glass> : null}
      <Glass style={{ gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><KindArt kind={v.kind} size={44} /><T look="title" style={{ flex: 1 }}>{t[v.kind as Kind]}</T>{old ? null : <Clear title={t.other} onPress={() => router.replace('/make')} />}</View>
        {v.kind === 'sound' ? <>
          {[...tracks.map((x) => ({ key: x.id, name: x.label || t.sound, drop: () => setTracks((all) => all.filter((y) => y.id !== x.id)) })), ...(fresh ? [{ key: 'fresh', name: fresh.file.name ?? t.sound, drop: () => setFresh(null) }] : [])].map((x) => <View key={x.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><T look="bold" numberOfLines={1} style={{ flex: 1 }}>{x.name}</T><IconButton name="trash" label={t.drop} onPress={x.drop} /></View>)}
          {fresh ? null : <Clear title={t.audio} icon="file" busy={sound.busy} onPress={() => sound.run()} />}{audio ? <Toggle title={t.own} text={t.ownText} value={own} onChange={setOwn} /> : null}
        </> : null}
        {shots.map((s, i) => <View key={s.key} style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}><Thumb shot={s} /><View style={{ flex: 1 }}><Field label={t.step} placeholder={t.stepHint} maxLength={60} value={s.label} onChangeText={(label) => setShots((all) => all.map((x, n) => (n === i ? { ...x, label } : x)))} /></View><IconButton name="trash" label={t.drop} onPress={() => setShots((all) => all.filter((_, n) => n !== i))} /></View>)}
        {shots.length < MAX ? <Clear title={t.photos} icon="image" busy={add.busy} onPress={() => add.run()} /> : null}
        {shots.length && show !== 'cut' ? <View style={{ gap: 6 }}><T look="bold" size={15}>{t.look}</T><Choice label={t.look} value={show} options={(['print', 'leaf', 'raw'] as const).map((id) => ({ id, name: t[id] }))} onChange={setLook} /></View> : null}
        <Field label={t.name} value={v.title} maxLength={80} onChangeText={(title) => set({ title })} />
        <Field label={v.kind === 'idea' ? t.bodyIdea : v.kind === 'meet' ? t.bodyMeet : t.body} value={v.body} maxLength={6000} multiline onChangeText={(body) => set({ body })} />
        <Field label={t.craft} placeholder={t.craftHint} value={v.craft} maxLength={40} onChangeText={(craft) => set({ craft })} />
      </Glass>
      <Glass style={{ gap: 10 }}><T look="title">{t.topics}</T><T look="soft">{t.topicsHint}</T><Tags value={tags} options={topics.list} onChange={setTags} /></Glass>
      {more || v.kind === 'idea' ? <Glass style={{ gap: 12 }}><T look="title">{t.want}</T><Choice label={t.want} value={v.want} options={[...wants]} onChange={(want) => set({ want })} />{v.want === 'look' || v.want === 'together' ? <Field label={t.question} hint={t.questionHint} value={v.question} maxLength={200} onChangeText={(question) => set({ question })} /> : null}</Glass> : null}
      <Slot name="make.fields" props={{ thing: old, kind: v.kind, more, save: later }} />
      {more ? <Glass><LabelPicker value={labels} onChange={setLabels} /></Glass> : null}
      {more ? <Glass style={{ gap: 12 }}><Field label={t.how} value={v.how} maxLength={2000} multiline onChangeText={(how) => set({ how })} /><Field label={t.tools} hint={t.toolsHint} value={v.tools} maxLength={400} multiline onChangeText={(tools) => set({ tools })} /></Glass> : <Clear title={t.extra} onPress={() => setMore(true)} />}
      {old ? <Clear danger icon="trash" title={sure ? t.delSure : t.del} busy={del.busy} onPress={() => (sure ? del.run() : setSure(true))} /> : null}
    </Screen>
  );
}
type Kind = 'work' | 'sound' | 'idea' | 'meet';
/** Первый шаг: один простой вопрос. Поля появляются только после ответа. */
function Kinds() {
  const t = useT(), c = useTheme();
  return (
    <Screen back title={t.title}>
      <T look="title" color={c.ink}>{t.what}</T>
      {(['work', 'sound', 'idea', 'meet'] as const).map((k) => <Press key={k} label={`${t[k]}. ${t[`${k}Text`]}`} onPress={() => router.replace(`/make?kind=${k}`)}><Glass style={{ flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 104 }}><KindArt kind={k} size={68} /><View style={{ flex: 1 }}><T look="title">{t[k]}</T><T look="soft">{t[`${k}Text`]}</T></View><Icon name="next" color={c.soft} /></Glass></Press>)}
    </Screen>
  );
}
function KindArt({ kind, size }: { kind: string; size: number }) {
  const Art = { sound: TapeThing, idea: BubbleThing, work: FeedThing }[kind];
  return <View style={{ width: size, height: size }}>{Art ? <Art size={size} /> : <><View style={{ position: 'absolute', right: 0, top: 0 }}><Buddy color="#9a62ff" size={size * 0.68} /></View><View style={{ position: 'absolute', left: 0, bottom: 0 }}><Buddy color="#1f8dff" size={size * 0.8} /></View></>}</View>;
}
/** Несколько тем сразу. */
function Tags({ value, options, onChange }: { value: string[]; options: { id: string; name: string }[]; onChange: (v: string[]) => void }) {
  const c = useTheme();
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{options.map((o) => { const on = value.includes(o.id); return <Press key={o.id} accessibilityRole="checkbox" aria-checked={on} label={o.name} onPress={() => onChange(on ? value.filter((x) => x !== o.id) : [...value, o.id])} style={{ minHeight: 46, justifyContent: 'center', paddingHorizontal: 16, borderRadius: Math.min(23, c.radius), backgroundColor: on ? c.chip : c.field, borderWidth: 1, borderColor: on ? c.chip : c.line }}><T look="bold" size={15} color={on ? c.on : c.ink}>{o.name}</T></Press>; })}</View>;
}
function Thumb({ shot }: { shot: Shot }) { const own = useFile('things', shot.row?.thumb_path ?? shot.row?.path); return <Image source={shot.photo ? { uri: shot.photo.uri } : own} contentFit="cover" accessible={false} style={{ width: 64, height: 64, borderRadius: 10 }} />; }
