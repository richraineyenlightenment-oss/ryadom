// Чужая песня карточкой: обложка, отрывок и кнопка в сервис. Целиком чужую музыку не играем, на это нужны лицензии.
import { Image } from 'expo-image';
import { openURL } from 'expo-linking';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { db } from '@/core/data/client';
import { useAct } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import type { Row } from '@/core/db/types';
import { useTheme } from '@/core/design/theme';
import { SHADOW } from '@/core/design/tokens';
import { Clear, Field, Gel, Glass, Icon, IconButton, Line, T, say } from '@/core/ui';
import { lookup, search, type Found } from './apple';
import { SERVICES, songRef, type SongRef } from './links';
import { play, toggle } from './player';
import { PlayButton } from './sound';
import { useIsOn } from './tracks';
import { useT } from './words';

export function Cover({ uri, size }: { uri?: string | null; size: number }) {
  const t = useTheme();
  return <View style={{ width: size, height: size, borderRadius: size * 0.1, overflow: 'hidden', backgroundColor: t.chip, alignItems: 'center', justifyContent: 'center', boxShadow: SHADOW.small }}>{uri ? <Image source={{ uri }} style={{ width: size, height: size }} contentFit="cover" transition={150} accessible={false} /> : <Icon name="note" size={size * 0.5} color={t.on} />}</View>;
}
/** Кнопка в сервис. У Apple она обязана стоять рядом с отрывком. */
export function OpenIn({ url }: { url: string }) { const tr = useT(), ref = songRef(url); return ref ? <Clear title={tr.listen(SERVICES[ref.service])} icon="note" onPress={() => void openURL(ref.url)} /> : null; }

interface Card { from: SongRef; title: string; artist: string; cover: string; why?: string; onDrop?: () => void; busy?: boolean }
function SongCard({ from: r, title, artist, cover, why, onDrop, busy }: Card) {
  const tr = useT(), state = useIsOn({ key: r.url }), apple = r.apple;
  const go = () => (state !== 'off' ? toggle() : play([{ key: r.url, title, by: artist, song: { url: r.url, id: apple!.id, country: apple!.country, cover } }]));
  return (
    <Glass style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Cover uri={cover} size={64} />
        <View style={{ flex: 1 }}><T look="lead" numberOfLines={2}>{title || tr.song}</T><T look="soft" numberOfLines={1}>{artist || SERVICES[r.service]}</T></View>
        {apple ? <PlayButton state={state} size={50} label={title} onPress={go} /> : null}
        {onDrop ? <IconButton name="trash" label={tr.remove} size={46} disabled={busy} onPress={onDrop} /> : null}
      </View>
      {why ? <T look="hand">{why}</T> : null}
      <OpenIn url={r.url} />
      {apple ? <T look="small">{tr.excerpt}</T> : null}
    </Glass>
  );
}
/** Песня с полки человека. */
export function Song({ song }: { song: Row<'songs'> }) {
  const mine = useMe() === song.owner_id, drop = useAct(() => db.remove('songs', { id: song.id })), ref = useMemo(() => songRef(song.url), [song.url]);
  return ref ? <SongCard from={ref} title={song.title} artist={song.artist} cover={song.cover} why={song.why} busy={drop.busy} onDrop={mine ? () => drop.run() : undefined} /> : null;
}
/** Ссылка из сообщения или текста карточкой. Не песня: ничего не рисует. */
export function SongLink({ url }: { url: string }) {
  const ref = useMemo(() => songRef(url), [url]), found = useFound(ref);
  return ref ? <SongCard from={ref} title={found?.title ?? ''} artist={found?.artist ?? ''} cover={found?.cover ?? ''} /> : null;
}
const useFound = (ref: SongRef | null) => useQuery({ queryKey: ['file', 'apple', ref?.apple?.id, ref?.apple?.country], queryFn: () => lookup(ref!.apple!.id, ref!.apple!.country), enabled: !!ref?.apple, staleTime: Infinity, retry: 1 }).data;

/** Добавить песню на свою полку: по названию (каталог Apple) или по ссылке из любого сервиса. */
export function AddSong({ onClose }: { onClose: () => void }) {
  const tr = useT(), [text, setText] = useState(''), [list, setList] = useState<Found[] | null>(null), [ref, setRef] = useState<SongRef | null>(null), [title, setTitle] = useState(''), [artist, setArtist] = useState(''), [cover, setCover] = useState(''), [why, setWhy] = useState('');
  const take = (r: SongRef, f?: Found | null) => { setRef(r); setTitle(f?.title ?? ''); setArtist(f?.artist ?? ''); setCover(f?.cover ?? ''); };
  const find = useAct(async () => {
    const r = songRef(text);
    if (r) return take(r, r.apple ? await lookup(r.apple.id, r.apple.country).catch(() => null) : null);
    if (/https?:/i.test(text)) return setList([]);
    try { setList(await search(text.trim())); } catch { say(tr.noSearch); }
  });
  const save = useAct(async () => {
    const me = ref && (await db.one('songs', { url: ref.url, owner_id: owner! })); if (me) { say(tr.had); return; }
    await db.insert('songs', { service: ref!.service, url: ref!.url, title: title.trim(), artist: artist.trim(), cover, why: why.trim() });
  }, onClose);
  const owner = useMe();
  if (ref) return (
    <Glass style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Cover uri={cover} size={56} /><T look="soft" style={{ flex: 1 }}>{SERVICES[ref.service]}</T></View>
      <Field label={tr.songTitle} value={title} onChangeText={setTitle} maxLength={160} /><Field label={tr.artist} value={artist} onChangeText={setArtist} maxLength={160} /><Field label={tr.why} placeholder={tr.whyHint} value={why} onChangeText={setWhy} maxLength={200} />
      <Gel title={tr.keep} disabled={!title.trim()} busy={save.busy} onPress={() => save.run()} /><Clear title={tr.cancel} onPress={onClose} />
    </Glass>
  );
  return (
    <Glass style={{ gap: 12 }}>
      <Field label={tr.find} hint={tr.findHint} value={text} onChangeText={setText} onSubmitEditing={() => text.trim() && find.run()} returnKeyType="search" autoCapitalize="none" autoCorrect={false} />
      {list?.map((f) => <Line key={f.id} title={f.title} text={f.artist} left={<Cover uri={f.cover} size={46} />} onPress={() => take(songRef(`https://music.apple.com/${f.country}/song/${f.id}`)!, f)} />)}
      {list && !list.length ? <T look="soft">{tr.nothing}</T> : null}
      <Gel title={tr.search} disabled={!text.trim()} busy={find.busy} onPress={() => find.run()} /><Clear title={tr.cancel} onPress={onClose} />
    </Glass>
  );
}
