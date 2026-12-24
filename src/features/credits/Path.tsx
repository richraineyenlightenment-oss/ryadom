// Изнанка: путь вещи от начала к итогу. Простой список; жест и вид придут с новым дизайном.
import { useEvent } from 'expo';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { VideoView, useVideoPlayer, type VideoSource } from 'expo-video';
import { useEffect, useRef, useState } from 'react';
import { Linking, View } from 'react-native';
import { db } from '@/core/data/client';
import { files, useFile } from '@/core/data/files';
import { useAct, useProfile, useRow } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import { uuid } from '@/core/db/local';
import { DbError, type NewRow } from '@/core/db/types';
import { SHADOW } from '@/core/design/tokens';
import type { Slots } from '@/core/slots';
import { Clear, Empty, Failed, Field, Gel, Glass, IconButton, Loading, Screen, T, Toggle, useWidth, type Thing } from '@/core/ui';
import { pickPhotos, uploadPhoto, type Photo } from '@/features/feed';
import { PlayButton, beforeMusic, pauseMusic, pickSound, playFile, useIsOn, type PickedSound } from '@/features/music';
import { Veil } from '@/features/safety';
import { go } from './Credits';
import { dropStep, usePerson, useSteps, useTeam, type Step } from './data';
import { STEPS_MAX } from './local';
import { pickVideo, type PickedVideo } from './video';
import { useT } from './words';

/** Кнопка под вещью. Чужим видна, только если внутри что-то есть. */
export function PathButton({ thing }: Slots['thing.actions']) {
  const t = useT(), steps = useSteps(thing.id).data ?? [], { inside } = useTeam(thing), some = steps.length > 0 || !!thing.how;
  if (!some && !inside) return null;
  return <Clear title={some ? t.pathOpen : t.pathMake} icon="grid" onPress={() => go(`/path/${thing.id}`)} />;
}

export function PathPage() {
  const { id } = useLocalSearchParams<{ id: string }>(), t = useT(), q = useRow('things', { id }), steps = useSteps(q.data?.id);
  if (q.isError || steps.isError) return <Screen back title={t.path}><Failed onPress={() => { void q.refetch(); void steps.refetch(); }} /></Screen>;
  if (q.isPending) return <Screen back title={t.path}><Loading /></Screen>;
  if (!q.data) return <Screen back title={t.path}><Empty title={t.gone} /></Screen>;
  return <Inside key={id} thing={q.data} steps={steps.data} />;
}
function Inside({ thing, steps }: { thing: Thing; steps: Step[] | undefined }) {
  const t = useT(), me = useMe(), my = useProfile(), { inside } = useTeam(thing), mine = me === thing.author_id, list = steps ?? [], can = inside && my?.status === 'member';
  const order = useAct((from: number, to: number) => { const ids = list.map((s) => s.id); ids.splice(to, 0, ...ids.splice(from, 1)); return db.rpc('order_steps', { thing: thing.id, steps: ids }); });
  // Видео на экране одно: открыл второе, первое закрылось.
  const [video, setVideo] = useState<string | null>(null);
  if (!steps) return <Screen back title={t.path}><Loading /></Screen>;
  return (
    <Screen back title={t.path}>
      <Glass><T look="title">{thing.title}</T><T look="soft">{t.pathText}</T></Glass>
      {!list.length && !thing.how ? <Empty title={t.pathNone} text={can ? t.pathNoneText : t.pathGuest} /> : null}
      <Veil thing={thing}><View style={{ gap: 12, width: '100%' }}>
        {list.map((s, i) => <Card key={s.id} step={s} n={i + 1} thing={thing} playing={video === s.id} onVideo={(on) => setVideo(on ? s.id : null)}
          up={mine && i > 0 ? () => order.run(i, i - 1) : undefined} down={mine && i < list.length - 1 ? () => order.run(i, i + 1) : undefined} busy={order.busy} />)}
      </View></Veil>
      {thing.how || thing.tools ? <Glass style={{ gap: 10 }}>{thing.how ? <View><T look="bold">{t.how}</T><T>{thing.how}</T></View> : null}{thing.tools ? <View><T look="bold">{t.tools}</T><T>{thing.tools}</T></View> : null}</Glass> : null}
      {!can ? null : list.length >= STEPS_MAX ? <Glass><T look="soft">{t.full}</T></Glass> : <Add thing={thing.id} next={(list.at(-1)?.sort ?? 0) + 1} />}
    </Screen>
  );
}
// Стрелок вверх и вниз в наборе нет: поворачиваем «назад» и «дальше».
const UPRIGHT = { transform: [{ rotate: '90deg' }] };
function Card({ step: s, n, thing, up, down, busy, playing, onVideo }: { step: Step; n: number; thing: Thing; up?: () => void; down?: () => void; busy: boolean; playing: boolean; onVideo: (on: boolean) => void }) {
  const t = useT(), me = useMe(), by = usePerson(s.by_id), own = me === s.by_id, [text, setText] = useState<string | null>(null), [sure, setSure] = useState(false);
  const save = useAct(() => db.update('thing_steps', { id: s.id }, { body: text!.trim() }), () => setText(null)), drop = useAct(() => dropStep(s)), title = t.step(n);
  return (
    <Glass style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}><T look="bold">{title}</T>{s.by_id !== thing.author_id && by ? <T look="small">{by.name}</T> : null}</View>
        {up ? <View style={UPRIGHT}><IconButton name="back" label={`${t.up}: ${title}`} size={46} disabled={busy} onPress={up} /></View> : null}{down ? <View style={UPRIGHT}><IconButton name="next" label={`${t.down}: ${title}`} size={46} disabled={busy} onPress={down} /></View> : null}
        {own ? <IconButton name={text === null ? 'edit' : 'close'} label={`${text === null ? t.edit : t.cancel}: ${title}`} size={46} onPress={() => setText(text === null ? s.body : null)} /> : null}
        {own || me === thing.author_id ? <IconButton name={sure ? 'check' : 'trash'} label={`${sure ? t.trashSure : t.trash}: ${title}`} size={46} disabled={drop.busy} onPress={() => (sure ? drop.run() : setSure(true))} /> : null}
        {me && !own ? <IconButton name="flag" label={`${t.report}: ${title}`} size={46} onPress={() => go(`/report?kind=step&id=${s.id}`)} /> : null}
      </View>
      {sure ? <T look="small">{t.trashSure}</T> : null}
      {s.kind === 'image' ? <Picture step={s} /> : s.kind === 'audio' ? <Sound step={s} thing={thing} by={by?.name ?? ''} /> : s.kind === 'video' ? (playing ? <Video step={s} /> : <Clear title={t.watch} label={`${t.watch}: ${title}`} icon="play" onPress={() => onVideo(true)} />) : null}
      {text === null ? (s.body ? <T>{s.body}</T> : null) : <><Field label={t.caption} value={text} maxLength={600} multiline onChangeText={setText} /><Clear title={t.save} icon="check" busy={save.busy} disabled={text.trim() === s.body || (s.kind === 'text' && !text.trim())} onPress={() => save.run()} /></>}
    </Glass>
  );
}
function Picture({ step: s }: { step: Step }) {
  const t = useT(), src = useFile('things', s.path), width = useWidth() - 56, [ratio, setRatio] = useState(s.width && s.height ? s.width / s.height : 1), w = Math.min(width, 460 * ratio);
  return <View style={{ alignSelf: 'center', boxShadow: SHADOW.small }}><Image source={src} accessibilityLabel={s.body || t.image} contentFit="contain" transition={150} onLoad={(e) => { if (e.source.width && e.source.height) setRatio(e.source.width / e.source.height); }} style={{ width: w, height: w / ratio }} /></View>;
}
function Sound({ step: s, thing, by }: { step: Step; thing: Thing; by: string }) {
  const state = useIsOn({ key: s.path! }), long = s.seconds ? `${Math.floor(s.seconds / 60)}:${String(Math.floor(s.seconds % 60)).padStart(2, '0')}` : '';
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><PlayButton state={state} size={56} label={s.body || thing.title} onPress={() => playFile({ bucket: 'things', path: s.path!, title: s.body || thing.title, by, seconds: s.seconds })} /><T look="small">{long}</T></View>;
}
/** Появляется только после нажатия «Смотреть», поэтому само ничего не играет. */
function Video({ step: s }: { step: Step }) {
  const src = useFile('things', s.path);
  return src ? <Playing key={s.id} source={typeof src === 'number' ? src : { uri: src.uri }} step={s} /> : <Loading />;
}
function Playing({ source, step: s }: { source: VideoSource; step: Step }) {
  const t = useT(), p = useVideoPlayer(source), { status } = useEvent(p, 'statusChange', { status: p.status }), { isPlaying } = useEvent(p, 'playingChange', { isPlaying: p.playing }), width = useWidth() - 56, ratio = s.width && s.height ? s.width / s.height : 16 / 9, w = Math.min(width, 480 * ratio);
  const open = useAct(async () => { await Linking.openURL(await files.url('things', s.path!)); });
  // Не в настройке плеера: в браузере там ещё нет самого видео на экране.
  useEffect(() => { p.play(); }, [p]);
  // Звучит что-то одно: видео останавливает музыку, музыка останавливает видео.
  useEffect(() => { if (isPlaying) pauseMusic(); }, [isPlaying]);
  useEffect(() => beforeMusic(() => { try { p.pause(); } catch { /* экран уже закрыт */ } }), [p]);
  if (status === 'error') return <View style={{ gap: 8 }}><T>{t.badVideo}</T><Clear title={t.file} icon="file" busy={open.busy} onPress={() => open.run()} /></View>;
  return <VideoView player={p} nativeControls playsInline contentFit="contain" accessibilityLabel={s.body || t.video} style={{ width: w, height: w / ratio, alignSelf: 'center', backgroundColor: '#000000' }} />;
}

// ---------- Новый шаг ----------

type Draft = { kind: 'text' } | { kind: 'image'; photo: Photo } | { kind: 'audio'; sound: PickedSound } | { kind: 'video'; video: PickedVideo };
type Media = Pick<NewRow<'thing_steps'>, 'path' | 'thumb_path' | 'width' | 'height' | 'seconds' | 'bytes' | 'meta'>;
function Add({ thing, next }: { thing: string; next: number }) {
  const t = useT(), [d, setDraft] = useState<Draft | null>(null), [body, setBody] = useState(''), [own, setOwn] = useState(false), kept = useRef<{ id: string; media?: Media } | null>(null);
  const start = (x: Draft | null) => { setDraft(x); setBody(''); setOwn(false); kept.current = x ? { id: uuid() } : null; };
  const image = useAct(async () => { const [photo] = await pickPhotos(1); if (photo) start({ kind: 'image', photo }); }), video = useAct(async () => { const x = await pickVideo(); if (x) start({ kind: 'video', video: x }); }), audio = useAct(async () => { const sound = await pickSound(); if (sound) start({ kind: 'audio', sound }); });
  // Связь пропала посередине: повтор не грузит файл второй раз и не кладёт шаг дважды.
  const put = useAct(async () => {
    const k = kept.current!; k.media ??= await upload(d!);
    try { await db.insert('thing_steps', { id: k.id, thing_id: thing, kind: d!.kind, body: body.trim(), sort: next, ...k.media }); } catch (e) { if ((e as DbError).code !== 'duplicate') throw e; }
  }, () => start(null));
  // Передумал после неудачной отправки: загруженный файл никому не нужен.
  const cancel = () => { const m = kept.current?.media; for (const p of [m?.path, m?.thumb_path]) if (p) void files.drop('things', p).catch(() => {}); start(null); };
  if (!d) return (
    <Glass style={{ gap: 8 }}>
      <T look="title">{t.add}</T>
      <View style={{ flexDirection: 'row', gap: 8 }}><Clear style={{ flex: 1 }} title={t.image} icon="image" busy={image.busy} onPress={() => image.run()} /><Clear style={{ flex: 1 }} title={t.video} icon="play" busy={video.busy} onPress={() => video.run()} /></View>
      <View style={{ flexDirection: 'row', gap: 8 }}><Clear style={{ flex: 1 }} title={t.audio} icon="note" busy={audio.busy} onPress={() => audio.run()} /><Clear style={{ flex: 1 }} title={t.text} icon="text" onPress={() => start({ kind: 'text' })} /></View>
      <T look="small">{t.limit}</T>
    </Glass>
  );
  return (
    <Glass style={{ gap: 12 }}>
      <T look="title">{t[d.kind]}</T>
      {d.kind === 'image' ? <Image source={{ uri: d.photo.uri }} accessibilityLabel={t.image} contentFit="contain" style={{ width: '100%', height: 220 }} /> : d.kind === 'text' ? null : <T look="bold" numberOfLines={1}>{(d.kind === 'video' ? d.video.name : d.sound.file.name) ?? t[d.kind]}</T>}
      <Field label={t.caption} placeholder={t.captionHint} value={body} maxLength={600} multiline onChangeText={setBody} />
      {d.kind === 'audio' || d.kind === 'video' ? <Toggle title={t.own} text={t.ownText} value={own} onChange={setOwn} /> : null}
      <Gel title={t.put} busy={put.busy} disabled={d.kind === 'text' ? !body.trim() : d.kind !== 'image' && !own} onPress={() => put.run()} /><Clear title={t.cancel} disabled={put.busy} onPress={cancel} />
    </Glass>
  );
}
async function upload(d: Draft): Promise<Media> {
  if (d.kind === 'image') return uploadPhoto(d.photo);
  if (d.kind === 'audio') return { path: await files.put('things', d.sound.file), seconds: d.sound.seconds, bytes: d.sound.file.bytes ?? null, meta: { ...(d.sound.wave ? { wave: d.sound.wave } : {}), own: true } };
  if (d.kind === 'video') { const v = d.video; return { path: await files.put('things', v), width: v.width, height: v.height, seconds: v.seconds, bytes: v.bytes ?? null, meta: { own: true } }; }
  return {};
}
