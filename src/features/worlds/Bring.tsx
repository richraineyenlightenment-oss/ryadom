// Вход через свою вещь: что принёс, сама вещь, рассказ, мир из неё, отправить живому человеку.
// Аккаунт нужен только в конце: сначала человек показывает, что он делает, а потом оставляет почту.
import { Image } from 'expo-image';
import { launchCameraAsync, requestCameraPermissionsAsync } from 'expo-image-picker';
import { Redirect, router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useAct, useProfile, useRow, useRows } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import type { Row } from '@/core/db/types';
import { InWorld, useInfect, useTheme } from '@/core/design/theme';
import { SHADOW } from '@/core/design/tokens';
import { FACES, inkOn, type World } from '@/core/design/worlds';
import { words } from '@/core/i18n';
import { Choice, Clear, Field, Gel, Glass, Icon, IconButton, Loading, Motif, Press, Screen, T, ThingArt, say, useWidth, type IconName } from '@/core/ui';
import { pickPhotos, type Photo } from '@/features/feed/photo';
import { useTopics } from '@/features/feed/use';
import { pickSound } from '@/features/music';
import { Consent, LabelPicker, useConsent } from '@/features/safety';
import { clearDraft, holdDrawing, holdPhoto, holdSound, lackOf, look, reopen, send, useDraft, useKept, type Draft, type Kind, type Step } from './draft';
import { Mail } from './Mail';
import { Sketch, type SketchRef } from './Sketch';
import { suits } from './suits';

export const useBringWords = words({
  uk: {
    kind: 'Принеси одну свою річ', rule: 'Криве й недороблене підходить. Чуже ні.', photo: 'Фото', photoText: 'Того, що зроблено руками', draw: 'Малюнок', drawText: 'Просто зараз, пальцем', sound: 'Звук', soundText: 'Біт, голос, шум', words: 'Слова', wordsText: 'Рядок, вірш, сцена',
    step: (n: number, of: number) => `Крок ${n} з ${of}`, next: 'Далі', prev: 'Назад', close: 'Закрити, чернетка залишиться', kept: 'Чернетка залишилась. Кнопка «+» поверне на цей же крок',
    show: 'Покажи її', pick: 'Обрати фото', shot: 'Зняти зараз', more: 'Ще фото', drop: 'Прибрати', paint: 'Малюй', listen: 'Дай послухати', file: 'Обрати звук', otherFile: 'Інший звук', own: 'Тут має бути тільки твоє, разом із семплами.', write: 'Напиши її', writeHint: 'Пиши як є', yours: 'Твоя річ', lost: 'Телефон прибрав файл. Принеси річ ще раз.',
    lack_photo: 'Поки немає фото', lack_draw: 'Пара ліній, і можна далі', lack_sound: 'Поки немає звуку', lack_words: 'Ще трохи слів', lack_person: 'Лишилось імʼя', lack_title: 'Лишилось назвати річ', lack_how: 'Лишилось кілька слів про те, як це зроблено', lack_tools: 'Лишилось чесно сказати про ШІ',
    story: 'Розкажи про неї', person: 'Як тебе звати', title: 'Імʼя речі', how: 'Як це зроблено?', howHint: 'З чого, скільки разів переробляв чи переробляла, що не виходило', ai: 'Хто робив', noAi: 'Без ШІ', withAi: 'Допомагав ШІ', tools: 'Що зробив ШІ, а що руки?', craft_photo: '', craft_draw: 'малюнок', craft_sound: 'звук', craft_words: 'текст', aiPrefix: 'ШІ допомагав: ', topics: 'Про що це', topicsHint: 'За темами річ знаходять свої', warn: 'Чи треба попередити?',
    suit: 'Твій світ із неї', suitText: 'Фарби взяті з твоєї речі. Торкнися, і весь екран одягнеться. Потім можна змінити.', suitSame: 'Можна лишити світ як є або вдягнути новий.', cut: 'Вирізки', wheel: 'Калейдоскоп', print: 'Друк', mix: 'Перемішати', mine: 'Це моє', reading: 'Дивлюся на твою річ',
    send: 'Лишилось віддати', sendText: 'Річ подивиться жива людина й відповість словами. Не програма і не оцінка.', mail: 'Куди відповісти? Пошту ніхто, крім нас, не побачить.', go: 'Віддати', member: 'Ти вже всередині. Річ ляже в чернетки, звідти її можна випустити.', put: 'Покласти в чернетки',
    again: 'Розкажи трохи більше', asked: 'Нам відповіли так', otherThing: 'Принести іншу річ', by: (n: string) => `Відповідає ${n}`,
  },
  ru: {
    kind: 'Принеси одну свою вещь', rule: 'Кривое и недоделанное подходит. Чужое нет.', photo: 'Фото', photoText: 'Того, что сделано руками', draw: 'Рисунок', drawText: 'Прямо сейчас, пальцем', sound: 'Звук', soundText: 'Бит, голос, шум', words: 'Слова', wordsText: 'Строчка, стих, сцена',
    step: (n: number, of: number) => `Шаг ${n} из ${of}`, next: 'Дальше', prev: 'Назад', close: 'Закрыть, черновик останется', kept: 'Черновик остался. Кнопка «+» вернёт на этот же шаг',
    show: 'Покажи её', pick: 'Выбрать фото', shot: 'Снять сейчас', more: 'Ещё фото', drop: 'Убрать', paint: 'Рисуй', listen: 'Дай послушать', file: 'Выбрать звук', otherFile: 'Другой звук', own: 'Здесь должно быть только твоё, вместе с семплами.', write: 'Напиши её', writeHint: 'Пиши как есть', yours: 'Твоя вещь', lost: 'Телефон убрал файл. Принеси вещь ещё раз.',
    lack_photo: 'Пока нет фото', lack_draw: 'Пара линий, и можно дальше', lack_sound: 'Пока нет звука', lack_words: 'Ещё немного слов', lack_person: 'Осталось имя', lack_title: 'Осталось назвать вещь', lack_how: 'Осталась пара слов о том, как это сделано', lack_tools: 'Осталось честно сказать про ИИ',
    story: 'Расскажи о ней', person: 'Как тебя зовут', title: 'Имя вещи', how: 'Как это сделано?', howHint: 'Из чего, сколько раз переделывал или переделывала, что не получалось', ai: 'Кто делал', noAi: 'Без ИИ', withAi: 'Помогал ИИ', tools: 'Что сделал ИИ, а что руки?', craft_photo: '', craft_draw: 'рисунок', craft_sound: 'звук', craft_words: 'текст', aiPrefix: 'ИИ помогал: ', topics: 'Про что это', topicsHint: 'По темам вещь находят свои', warn: 'Нужно ли предупредить?',
    suit: 'Твой мир из неё', suitText: 'Краски взяты из твоей вещи. Нажми, и весь экран оденется. Потом можно поменять.', suitSame: 'Можно оставить мир как есть или надеть новый.', cut: 'Вырезки', wheel: 'Калейдоскоп', print: 'Печать', mix: 'Перемешать', mine: 'Это моё', reading: 'Смотрю на твою вещь',
    send: 'Осталось отдать', sendText: 'Вещь посмотрит живой человек и ответит словами. Не программа и не оценка.', mail: 'Куда ответить? Почту никто, кроме нас, не увидит.', go: 'Отдать', member: 'Ты уже внутри. Вещь ляжет в черновики, оттуда её можно выпустить.', put: 'Положить в черновики',
    again: 'Расскажи чуть больше', asked: 'Вот что ответили', otherThing: 'Принести другую вещь', by: (n: string) => `Отвечает ${n}`,
  },
});
const STEPS: Step[] = ['kind', 'thing', 'story', 'suit', 'send'];
const ICON: Record<Kind, IconName> = { photo: 'image', draw: 'edit', sound: 'note', words: 'text' };

export function Bring() {
  const t = useBringWords(), me = useMe(), my = useProfile(), { d, set } = useDraft(), first = !my || my.status !== 'member';
  const things = useRows('things', { where: { author_id: me ?? undefined }, order: [['created_at', 'desc']] }), old = things.data?.find((x) => x.state === 'draft');
  const asked = useRows('notices', { where: { owner_id: me ?? undefined, kind: 'tell_more' }, order: [['created_at', 'desc']], limit: 1 }).data?.[0];
  // Вещь вернулась с вопросом: открываем рассказ о ней, а не пустой экран.
  const back = my?.status === 'newcomer' && !!asked && !!old && !d.kind && !d.thing;
  useEffect(() => { if (back && old && my) void reopen(old, my.name, (x) => (x.startsWith(t.aiPrefix) ? x.slice(t.aiPrefix.length) : x && x !== t.noAi ? x : null)); }, [back, old, my, t]);
  useInfect(d.suit && (d.step === 'suit' || d.step === 'send') ? d.suit : null, 1);
  if (me && (!my || things.isPending)) return <Screen back><Loading /></Screen>;
  if (my?.status === 'applied') return <Redirect href="/wait" />;
  if (my?.status === 'member' && !d.kind) return <Redirect href="/make" />;
  if (back) return <Screen back><Loading /></Screen>;
  const n = STEPS.indexOf(d.step), Body = { kind: KindStep, thing: ThingStep, story: StoryStep, suit: SuitStep, send: SendStep }[d.step];
  const p: StepProps = { d, set, first, old: old && old.id === d.thing ? old : null, asked: d.thing && asked ? asked : null, my, go: (step) => set({ step }), prev: () => (n ? set({ step: STEPS[n - 1] }) : leave()) };
  const leave = () => { if (d.kind) say(t.kept); if (router.canGoBack()) router.back(); else router.replace(me ? '/' : '/enter'); };
  return <Body key={d.step} {...p} top={<Top n={n} onPrev={p.prev} onClose={leave} />} />;
}
interface StepProps { d: Draft; set(p: Partial<Draft>): void; first: boolean; old: Row<'things'> | null; asked: Row<'notices'> | null; my: Row<'profiles'> | null; go(step: Step): void; prev(): void }
type Inner = StepProps & { top: React.ReactNode };

function Top({ n, onPrev, onClose }: { n: number; onPrev: () => void; onClose: () => void }) {
  const t = useBringWords(), c = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <IconButton name="back" label={t.prev} onPress={onPrev} />
      <View accessible accessibilityRole="progressbar" accessibilityLabel={t.step(n + 1, STEPS.length)} style={{ flex: 1, flexDirection: 'row', gap: 5 }}>{STEPS.map((s, i) => <View key={s} style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: i <= n ? c.gel : '#ffffff8c', boxShadow: '0 1px 2px #00000055, inset 0 1px 1px #ffffff90' }} />)}</View>
      <IconButton name="close" label={t.close} onPress={onClose} />
    </View>
  );
}
/** Общий вид шага: заголовок буквами, содержимое, внизу чего не хватает и одна кнопка. */
function Frame({ top, title, lack, action, onNext, busy, side, scroll = true, children }: { top: React.ReactNode; title: string; lack?: string | null; action?: string; onNext?: () => void; busy?: boolean; side?: React.ReactNode; scroll?: boolean; children: React.ReactNode }) {
  const t = useBringWords(), c = useTheme();
  const foot = onNext ? <View style={{ gap: 8 }}>{lack ? <Glass flat style={{ alignSelf: 'center', paddingHorizontal: 14, paddingVertical: 6 }}><T look="small" accessibilityLiveRegion="polite">{lack}</T></Glass> : null}<View style={{ flexDirection: 'row', gap: 8 }}>{side ? <View style={{ flex: 1 }}>{side}</View> : null}<View style={{ flex: 1.4 }}><Gel title={action ?? t.next} disabled={!!lack} busy={busy} onPress={onNext} /></View></View></View> : undefined;
  return (
    <Screen scroll={scroll} footer={foot}>
      {top}
      <Animated.View entering={c.calm ? undefined : FadeInDown.springify().damping(17)}><View style={{ alignSelf: 'flex-start', maxWidth: '100%', backgroundColor: c.chip, paddingHorizontal: 14, paddingTop: 6, paddingBottom: 9, transform: [{ rotate: '-1.6deg' }] }}><T look="face" color={c.on} size={31 * c.face.size}>{title}</T></View></Animated.View>
      <Animated.View entering={c.calm ? undefined : FadeInDown.delay(70).springify().damping(17)} style={[{ gap: 12 }, scroll ? null : { flex: 1 }]}>{children}</Animated.View>
    </Screen>
  );
}
const lackWords = (d: Draft, first: boolean, t: ReturnType<typeof useBringWords>) => { const x = lackOf(d, first); return x ? t[`lack_${x}`] : null; };

// ---------- Что принёс ----------
function KindStep({ d, set, go, top }: Inner) {
  const t = useBringWords();
  const choose = (kind: Kind) => { if (kind !== d.kind || d.same) set({ kind, photos: [], sound: null, look: null, suit: null, done: [], same: false }); go('thing'); };
  return (
    <Frame top={top} title={t.kind}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {(['photo', 'draw', 'sound', 'words'] as const).map((k, i) => (
          <View key={k} style={{ width: '47%', flexGrow: 1 }}>
            <Press label={`${t[k]}. ${t[`${k}Text`]}`} onPress={() => choose(k)} style={{ transform: [{ rotate: `${[-1.2, 0.9, 1.1, -0.8][i]}deg` }] }}>
              <Glass style={{ minHeight: 158, justifyContent: 'space-between', gap: 14 }}><View style={{ width: 58, height: 58, borderRadius: [8, 29, 18, 2][i], alignItems: 'center', justifyContent: 'center', backgroundColor: ['#ffd23f', '#ff8fc7', '#7fd3ff', '#c9ff1f'][i], boxShadow: 'inset 0 10px 12px #ffffff80, inset 0 -2px 5px #00000030, 0 6px 12px -6px #00000080' }}><Icon name={ICON[k]} size={30} color="#17130f" /></View><View><T look="title">{t[k]}</T><T look="soft">{t[`${k}Text`]}</T></View></Glass>
            </Press>
          </View>
        ))}
      </View>
      <Glass flat style={{ alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 9 }}><T look="bold" style={{ textAlign: 'center' }}>{t.rule}</T></Glass>
    </Frame>
  );
}

// ---------- Сама вещь ----------
function ThingStep(p: Inner) { return p.d.kind === 'draw' ? <DrawThing {...p} /> : p.d.kind === 'sound' ? <SoundThing {...p} /> : p.d.kind === 'words' ? <WordsThing {...p} /> : <PhotoThing {...p} />; }
/** Вещь поменялась, значит краски и отправленные файлы надо собрать заново. */
const fresh = { look: null, suit: null, done: [], same: false } satisfies Partial<Draft>;
export function KeptImage({ name, width, ratio = 1, label }: { name: string; width: number; ratio?: number; label: string }) { const uri = useKept(name), t = useBringWords(); return uri === null ? <Glass style={{ width }}><T>{t.lost}</T></Glass> : <Image source={uri ? { uri } : null} accessibilityLabel={label} contentFit="cover" style={{ width, height: width / ratio, borderRadius: 4, backgroundColor: '#ffffff' }} />; }

const canShoot = Platform.OS !== 'web';
async function shoot(): Promise<Photo[]> { if (!(await requestCameraPermissionsAsync()).granted) return []; const r = await launchCameraAsync({ mediaTypes: ['images'], quality: 0.92, exif: false }); return r.canceled ? [] : r.assets.map((a) => ({ uri: a.uri, type: a.mimeType ?? 'image/jpeg', width: a.width, height: a.height })); }
function PhotoThing({ d, set, first, go, top }: Inner) {
  const t = useBringWords(), width = useWidth() - 24, [head, ...rest] = d.photos;
  const add = useAct(async (from: 'album' | 'camera') => { const list: Photo[] = from === 'album' ? await pickPhotos(4 - d.photos.length) : await shoot(); if (list.length) set({ ...fresh, photos: [...d.photos, ...(await Promise.all(list.map(holdPhoto)))] }); });
  const drop = (name: string) => set({ ...fresh, photos: d.photos.filter((x) => x.name !== name) });
  return (
    <Frame top={top} title={t.show} lack={lackWords(d, first, t)} onNext={() => go('story')}>
      {head ? <View style={{ alignItems: 'center' }}><View style={{ padding: 9, paddingBottom: 34, backgroundColor: '#fdfefe', borderRadius: 3, boxShadow: SHADOW.thing, transform: [{ rotate: '-1.5deg' }] }}><KeptImage name={head.name} ratio={Math.max(0.72, Math.min(1.6, head.width / head.height || 1))} width={width * 0.84} label={t.yours} /></View><View style={{ position: 'absolute', right: 0, top: 0 }}><IconButton name="trash" label={t.drop} onPress={() => drop(head.name)} /></View></View> : null}
      {rest.length ? <View style={{ flexDirection: 'row', gap: 10 }}>{rest.map((x) => <View key={x.name}><KeptImage name={x.name} width={96} label={t.yours} /><View style={{ position: 'absolute', right: -8, top: -8 }}><IconButton name="close" size={46} label={t.drop} onPress={() => drop(x.name)} /></View></View>)}</View> : null}
      {d.photos.length < 4 ? <View style={{ flexDirection: 'row', gap: 8 }}><View style={{ flex: 1 }}><Clear title={head ? t.more : t.pick} icon="image" busy={add.busy} onPress={() => add.run('album')} /></View>{canShoot ? <View style={{ flex: 1 }}><Clear title={t.shot} icon="plus" disabled={add.busy} onPress={() => add.run('camera')} /></View> : null}</View> : null}
    </Frame>
  );
}
function DrawThing({ d, set, go, top }: Inner) {
  const t = useBringWords(), sheet = useRef<SketchRef>(null), [ink, setInk] = useState(false), width = useWidth() - 24, had = d.photos[0];
  const next = useAct(async () => { const x = await sheet.current?.save(); if (x) set({ ...fresh, photos: [await holdDrawing(x.base64, x.width, x.height)] }); go('story'); });
  if (had) return <Frame top={top} title={t.paint} onNext={() => go('story')} side={<Clear title={t.drop} onPress={() => set({ ...fresh, photos: [] })} />}><View style={{ alignItems: 'center' }}><KeptImage name={had.name} ratio={had.width / had.height || 1} width={width * 0.8} label={t.yours} /></View></Frame>;
  return <Frame top={top} title={t.paint} scroll={false} lack={ink ? null : t.lack_draw} busy={next.busy} onNext={() => next.run()}><Sketch ref={sheet} onInk={setInk} /></Frame>;
}
function SoundThing({ d, set, first, go, top }: Inner) {
  const t = useBringWords(), c = useTheme(), pick = useAct(async () => { const x = await pickSound(); if (x) set({ ...fresh, sound: await holdSound(x) }); }), s = d.sound, wave = s?.wave ?? null;
  return (
    <Frame top={top} title={t.listen} lack={lackWords(d, first, t)} onNext={() => go('story')}>
      <Glass style={{ gap: 14 }}>
        <View accessible accessibilityLabel={s ? s.file : t.lack_sound} style={{ height: 120, flexDirection: 'row', alignItems: 'center', gap: 3 }}>{Array.from({ length: 44 }, (_, i) => <View key={i} style={{ flex: 1, height: Math.max(4, ((wave?.[i] ?? (s ? 22 : 8)) / 100) * 116), borderRadius: 3, backgroundColor: s ? c.ink : c.line }} />)}</View>
        {s ? <T look="bold" numberOfLines={1}>{s.file}</T> : null}
        <Clear title={s ? t.otherFile : t.file} icon="file" busy={pick.busy} onPress={() => pick.run()} /><T look="soft">{t.own}</T>
      </Glass>
    </Frame>
  );
}
function WordsThing({ d, set, first, go, top }: Inner) {
  const t = useBringWords();
  return <Frame top={top} title={t.write} lack={lackWords(d, first, t)} onNext={() => go('story')}><Glass><Field label={t.words} placeholder={t.writeHint} value={d.words} multiline maxLength={600} onChangeText={(x) => set({ words: x, look: null, suit: null })} style={{ minHeight: 220, fontSize: 21, lineHeight: 29 }} /></Glass></Frame>;
}

// ---------- Рассказ ----------
function Art({ d, old, width }: { d: Draft; old: Row<'things'> | null; width: number }) {
  const t = useBringWords(), c = useTheme(), photo = d.photos[0];
  if (d.same && old) return <ThingArt thing={old} width={width} max={width * 1.1} />;
  if (photo) return <View style={{ boxShadow: SHADOW.thing, backgroundColor: '#ffffff', padding: 5, borderRadius: 3 }}><KeptImage name={photo.name} width={Math.min(width, width * (photo.width / photo.height || 1))} ratio={photo.width / photo.height || 1} label={t.yours} /></View>;
  if (d.sound) return <View accessible accessibilityLabel={t.yours} style={{ width, height: width * 0.6, borderRadius: 12, backgroundColor: '#17130f', padding: 12, flexDirection: 'row', alignItems: 'center', gap: 2, boxShadow: SHADOW.thing }}>{(d.sound.wave ?? new Array<number>(44).fill(20)).map((v, i) => <View key={i} style={{ flex: 1, height: `${Math.max(5, v)}%`, borderRadius: 2, backgroundColor: c.gel }} />)}</View>;
  return <View style={{ width, minHeight: width * 0.7, backgroundColor: '#fff48f', padding: 14, borderRadius: 4, boxShadow: SHADOW.thing }}><T look="hand" color="#1b3d8f" numberOfLines={8}>{d.words}</T></View>;
}
function StoryStep({ d, set, first, old, asked, go, top }: Inner) {
  const t = useBringWords(), topics = useTopics(), c = useTheme(), width = useWidth(), by = useRow('profiles', { id: asked?.from_id ?? undefined }).data, said = (asked?.data as { words?: string } | null)?.words;
  return (
    <Frame top={top} title={said ? t.again : t.story} lack={lackWords(d, first, t)} onNext={() => go(first ? 'suit' : 'send')}>
      {said ? <Glass style={{ gap: 4 }}><T look="small">{by ? t.by(by.name) : t.asked}</T><T look="lead">{said}</T></Glass> : null}
      <View style={{ alignItems: 'center' }}><Art d={d} old={old} width={width * 0.42} /></View>
      {d.same ? <Clear title={t.otherThing} onPress={() => go('kind')} /> : null}
      <Glass style={{ gap: 14 }}>
        {first ? <Field label={t.person} value={d.person} maxLength={40} autoComplete="name" onChangeText={(person) => set({ person })} /> : null}
        <Field label={t.title} value={d.title} maxLength={80} onChangeText={(title) => set({ title })} />
        <Field label={t.how} placeholder={t.howHint} value={d.how} multiline maxLength={2000} onChangeText={(how) => set({ how })} />
        <Choice label={t.ai} value={d.ai ? 'yes' : 'no'} options={[{ id: 'no', name: t.noAi }, { id: 'yes', name: t.withAi }]} onChange={(x) => set({ ai: x === 'yes' })} />
        {d.ai ? <Field label={t.tools} value={d.tools} multiline maxLength={300} onChangeText={(tools) => set({ tools })} /> : null}
      </Glass>
      <Glass style={{ gap: 10 }}><T look="title">{t.topics}</T><T look="soft">{t.topicsHint}</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{topics.list.map((o) => { const on = d.topics.includes(o.id); return <Press key={o.id} accessibilityRole="checkbox" aria-checked={on} label={o.name} onPress={() => set({ topics: on ? d.topics.filter((x) => x !== o.id) : [...d.topics, o.id] })} style={{ minHeight: 46, justifyContent: 'center', paddingHorizontal: 16, borderRadius: Math.min(23, c.radius), backgroundColor: on ? c.chip : c.field, borderWidth: 1, borderColor: on ? c.chip : c.line }}><T look="bold" size={15} color={on ? c.on : c.ink}>{o.name}</T></Press>; })}</View></Glass>
      <Glass><LabelPicker value={d.labels} onChange={(labels) => set({ labels })} /></Glass>
    </Frame>
  );
}

// ---------- Мир из вещи ----------
function SuitStep({ d, set, old, go, top }: Inner) {
  const t = useBringWords(), [wait, setWait] = useState(!d.look), list = d.look ? suits(d.look, d.seed, d.title) : [], at = list.findIndex((w) => w.fx === d.suit?.fx);
  // Первый костюм надет сразу: человек видит свой мир, а не выбор из трёх картинок.
  useEffect(() => { let on = true; if (!d.look) void look(d).then((x) => { if (on) { set({ look: x, ...(d.same ? {} : { suit: suits(x, d.seed, d.title)[0] }) }); setWait(false); } }); return () => { on = false; }; }, [d, set]);
  const mixUp = () => { const seed = d.seed + 1; set({ seed, suit: d.look ? suits(d.look, seed, d.title)[Math.max(0, at)] : d.suit }); };
  return (
    <Frame top={top} title={t.suit} action={d.same && !d.suit ? t.next : t.mine} lack={wait ? t.reading : null} onNext={() => go('send')} side={<Clear title={t.mix} disabled={wait} onPress={mixUp} />}>
      {wait ? <Loading /> : <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingVertical: 12, paddingHorizontal: 4 }}>{list.map((w) => <Suit key={w.fx} world={w} name={t[w.fx as 'cut' | 'wheel' | 'print']} on={d.suit?.fx === w.fx} onPress={() => set({ suit: w })}><Art d={d} old={old} width={132} /></Suit>)}</ScrollView>}
      <Glass><T>{d.same ? t.suitSame : t.suitText}</T></Glass>
    </Frame>
  );
}
function Suit({ world: w, name, on, onPress, children }: { world: World; name: string; on: boolean; onPress: () => void; children: React.ReactNode }) {
  const f = FACES[w.font];
  return (
    <InWorld world={w}>
      <Press accessibilityRole="radio" aria-checked={on} label={name} onPress={onPress} style={{ width: 232, height: 330, borderRadius: Math.max(2, w.shape), overflow: 'hidden', backgroundColor: w.b, borderWidth: on ? 6 : 2, borderColor: on ? '#ffffff' : w.edge, boxShadow: SHADOW.thing, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ position: 'absolute', width: 420, height: 150, backgroundColor: w.a, transform: [{ rotate: '-24deg' }] }} />
        {([[-18, 14, 92, -20], [158, -14, 104, 24], [170, 196, 84, 10], [-30, 222, 110, 40]] as const).map(([left, top, size, turn], i) => <View key={i} style={{ position: 'absolute', left, top, transform: [{ rotate: `${turn}deg` }] }}><Motif world={w} size={size} color={i % 2 ? w.b : w.a} /></View>)}
        <View style={{ transform: [{ rotate: '-4deg' }] }}>{children}</View>
        <View style={{ position: 'absolute', left: 10, bottom: 10, backgroundColor: w.a, paddingHorizontal: 12, paddingVertical: 6, borderRadius: w.shape / 2 }}><T style={{ fontFamily: f.family, fontSize: 24 * f.size, lineHeight: 30 }} color={inkOn(w.a)}>{name}</T></View>
        {on ? <View style={{ position: 'absolute', right: 10, top: 10, width: 34, height: 34, borderRadius: 17, backgroundColor: '#ffffff', alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={22} color="#17130f" /></View> : null}
      </Press>
    </InWorld>
  );
}

// ---------- Отдать ----------
function SendStep({ d, old, my, top }: Inner) {
  const t = useBringWords(), me = useMe(), consent = useConsent(), width = useWidth(), member = my?.status === 'member';
  const go = useAct(async () => { const id = await send(my!, { craft: d.kind ? t[`craft_${d.kind}`] : '', noAi: t.noAi, ai: (x) => t.aiPrefix + x }, !member); await clearDraft(); return id; }, (id) => router.replace(member ? `/make?id=${id}` : '/wait'));
  const ready = !!me && !!my && (member || consent === true);
  return (
    <Frame top={top} title={t.send} action={member ? t.put : t.go} busy={go.busy} onNext={ready ? () => go.run() : undefined}>
      <View style={{ alignItems: 'center', paddingVertical: 8 }}><View style={{ transform: [{ rotate: '-2deg' }] }}><Art d={d} old={old} width={width * 0.5} /></View></View>
      <Glass style={{ gap: 6 }}><T look="face">{d.title}</T><T>{member ? t.member : t.sendText}</T></Glass>
      {!me ? <Glass style={{ gap: 14 }}><T look="lead">{t.mail}</T><Mail /></Glass> : !my || (!member && consent === undefined) ? <Loading /> : !member && !consent ? <Consent /> : null}
    </Frame>
  );
}
