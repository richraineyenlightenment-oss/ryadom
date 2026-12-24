// «25 минут рядом»: каждый молча делает своё, в конце показывает, что вышло, или просто уходит.
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { LIMITS } from '@/core/config';
import { db } from '@/core/data/client';
import { files, useFile, type Picked } from '@/core/data/files';
import { useAct, useProfile } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import type { Row } from '@/core/db/types';
import { useTheme } from '@/core/design/theme';
import { PLAIN } from '@/core/design/worlds';
import { ago, plural, words } from '@/core/i18n';
import { Buddy, Clear, Field, Gel, Glass, IconButton, Press, Rule, T } from '@/core/ui';
import { useCrew, useNow, useSittings } from './data';
import { go, report, useYou } from './parts';

const useT = words({
  uk: {
    title: 'Сісти поруч і робити своє', text: `${LIMITS.waveMinutes} хвилин разом з іншими. Мовчки, без камери й звітів.`, join: (n: number) => `Уже йде, лишилось ${plural(n, 'хвилина', 'хвилини', 'хвилин')}. Можна підсісти.`, what: 'Що робитимеш', hint: 'Одним словом, можна пропустити', sample: 'малюю', sit: 'Сісти',
    here: 'Ти поруч', left: (n: number) => (n < 1 ? 'Остання хвилина' : `Ще ${plural(n, 'хвилина', 'хвилини', 'хвилин')}`), quiet: 'Ніхто не пише й нічого не чекає. Встати можна будь-коли.', up: 'Встати',
    done: 'Час вийшов. Що вийшло?', doneText: 'Покажи хоч дрібницю: рядок, шов, один звук. Або просто йди, це теж нормально.', made: 'Кількома словами', photo: 'Додати фото', other: 'Інше фото', show: 'Показати', skip: 'Просто посидів поруч',
    results: 'Що вийшло за день', flag: (n: string) => `Поскаржитися: ${n}`, take: 'Прибрати моє', locked: 'Сісти можна, коли приймуть твою першу річ.',
  },
  ru: {
    title: 'Сесть рядом и делать своё', text: `${LIMITS.waveMinutes} минут вместе с другими. Молча, без камеры и отчётов.`, join: (n: number) => `Уже идёт, осталось ${plural(n, 'минута', 'минуты', 'минут')}. Можно подсесть.`, what: 'Что будешь делать', hint: 'Одним словом, можно пропустить', sample: 'рисую', sit: 'Сесть',
    here: 'Ты рядом', left: (n: number) => (n < 1 ? 'Последняя минута' : `Ещё ${plural(n, 'минута', 'минуты', 'минут')}`), quiet: 'Никто не пишет и ничего не ждёт. Встать можно в любой момент.', up: 'Встать',
    done: 'Время вышло. Что получилось?', doneText: 'Покажи хоть мелочь: строчку, шов, один звук. Или просто иди, это тоже нормально.', made: 'В двух словах', photo: 'Добавить фото', other: 'Другое фото', show: 'Показать', skip: 'Просто посидеть рядом',
    results: 'Что вышло за день', flag: (n: string) => `Пожаловаться: ${n}`, take: 'Убрать моё', locked: 'Сесть можно, когда примут твою первую вещь.',
  },
});
const LATE = 5 * 60_000;

/** circle: null — общая поляна в «Рядом». children встают между местом, куда садятся, и тем, что вышло. */
export function Beside({ circle, children }: { circle: string | null; children?: ReactNode }) {
  const t = useT(), you = useYou(), me = useMe(), member = useProfile()?.status === 'member', now = useNow(), all = useSittings(circle, now), [doing, setDoing] = useState('');
  const going = all.filter((s) => Date.parse(s.wave.ends_at) > now), mine = going.find((s) => s.people.some((p) => p.profile_id === me)), open = mine ?? going.find((s) => Date.parse(s.wave.ends_at) > now + LATE);
  const ended = all.filter((s) => Date.parse(s.wave.ends_at) <= now), owe = ended.flatMap((s) => s.people).find((p) => p.profile_id === me && !p.made && !p.photo);
  const results = ended.flatMap((s) => s.people.map((p) => ({ p, at: s.wave.ends_at }))).filter(({ p }) => p.made || p.photo);
  const { people, worlds } = useCrew([...new Set([...(open?.people ?? []), ...results.map((r) => r.p)].map((p) => p.profile_id))]);
  const who = (id: string) => people.find((p) => p.id === id), left = open ? Math.floor((Date.parse(open.wave.ends_at) - now) / 60_000) : 0;
  const sit = useAct(() => db.rpc('sit_down', { circle, doing }), () => setDoing('')), up = useAct((wave: string) => db.remove('wave_people', { wave_id: wave, profile_id: me! }));

  return (
    <>
      {open ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 10, rowGap: 6, paddingVertical: 10 }}>
          {open.people.map((p, i) => { const h = who(p.profile_id); return h ? (
            <Press key={p.profile_id} label={`${h.name}. ${p.doing}`} onPress={() => go(p.profile_id === me ? '/me' : `/world/${h.handle}`)} style={{ width: 98, alignItems: 'center', gap: 3, marginTop: i % 3 === 1 ? 26 : i % 3 === 2 ? 8 : 0 }}>
              <Label text={p.doing || (p.profile_id === me ? you.you : h.name)} /><Buddy color={(worlds[h.id] ?? PLAIN).edge} size={74} />
            </Press>) : null; })}
        </View>
      ) : null}
      {owe ? <Show key={owe.wave_id} row={owe} /> : null}
      <Glass style={{ gap: 12 }}>
        {mine ? <><T look="title">{t.here}</T><T look="lead" accessibilityLiveRegion="polite">{t.left(left)}</T><T look="soft">{t.quiet}</T>
          {/* Место под голос: сюда встанет комната, когда подключим LiveKit. Пока сидим молча и ничего не обещаем. */}
          <Clear title={t.up} onPress={() => up.run(mine.wave.id)} busy={up.busy} /></>
          : <><T look="title">{t.title}</T><T look="soft">{open ? t.join(left) : t.text}</T>
            {member ? <><Field label={t.what} hint={t.hint} placeholder={t.sample} value={doing} onChangeText={setDoing} maxLength={60} /><Gel title={t.sit} onPress={() => sit.run()} busy={sit.busy} /></> : <T look="bold">{t.locked}</T>}</>}
      </Glass>
      {children}
      {results.length ? (
        <Glass style={{ gap: 12 }}><T look="title">{t.results}</T>
          {results.map(({ p, at }, i) => { const h = who(p.profile_id); return h ? <View key={p.wave_id + p.profile_id} style={{ gap: 12 }}>{i ? <Rule /> : null}<Made row={p} name={p.profile_id === me ? you.you : h.name} at={at} color={(worlds[h.id] ?? PLAIN).edge} own={p.profile_id === me} /></View> : null; })}
        </Glass>
      ) : null}
    </>
  );
}
function Label({ text }: { text: string }) { const t = useTheme(); return <View style={{ backgroundColor: t.chip, borderRadius: Math.min(12, t.radius), paddingHorizontal: 9, paddingVertical: 3, maxWidth: 98 }}><T look="hand" color={t.on} size={14} numberOfLines={2} style={{ textAlign: 'center' }}>{text}</T></View>; }

function Made({ row, name, at, color, own }: { row: Row<'wave_people'>; name: string; at: string; color: string; own: boolean }) {
  const t = useT(), src = useFile('things', row.photo), take = useAct(async () => { await db.remove('wave_people', { wave_id: row.wave_id, profile_id: row.profile_id }); if (row.photo) await files.drop('things', row.photo); });
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Buddy color={color} size={38} /><View style={{ flex: 1 }}><T look="lead">{name}</T><T look="small">{[row.doing, ago(at)].filter(Boolean).join(', ')}</T></View>
        {own ? <IconButton name="trash" label={t.take} onPress={() => take.run()} disabled={take.busy} /> : <IconButton name="flag" label={t.flag(name)} onPress={() => report('beside', row.profile_id, row.wave_id)} />}</View>
      {row.made ? <T>{row.made}</T> : null}
      {row.photo ? <Image source={src} accessibilityLabel={row.made || name} contentFit="contain" transition={150} style={{ width: '100%', height: 220 }} /> : null}
    </View>
  );
}
function Show({ row }: { row: Row<'wave_people'> }) {
  const t = useT(), theme = useTheme(), [made, setMade] = useState(''), [photo, setPhoto] = useState<Picked | null>(null), at = { wave_id: row.wave_id, profile_id: row.profile_id };
  const pick = useAct(async () => {
    // Сжатие пересохраняет снимок, сами данные съёмки не читаем.
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85, exif: false }), a = r.assets?.[0];
    if (a) setPhoto({ uri: a.uri, name: a.fileName, type: a.mimeType, bytes: a.fileSize });
  });
  const show = useAct(async () => { await db.update('wave_people', at, { made: made.trim(), photo: photo ? await files.put('things', photo) : null }); }), skip = useAct(() => db.remove('wave_people', at));
  return (
    <Glass style={{ gap: 12 }}>
      <T look="title">{t.done}</T><T look="soft">{t.doneText}</T>
      <Field label={t.made} value={made} onChangeText={setMade} maxLength={200} multiline />
      {photo ? <Image source={{ uri: photo.uri }} contentFit="cover" style={{ width: '100%', height: 200, borderRadius: Math.min(16, theme.radius) }} accessibilityLabel={t.photo} /> : null}
      <Clear title={photo ? t.other : t.photo} icon="image" onPress={() => pick.run()} busy={pick.busy} />
      <Gel title={t.show} onPress={() => show.run()} busy={show.busy} disabled={!made.trim() && !photo} />
      <Clear title={t.skip} onPress={() => skip.run()} busy={skip.busy} />
    </Glass>
  );
}
