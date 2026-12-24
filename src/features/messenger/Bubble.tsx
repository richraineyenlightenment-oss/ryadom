import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import { memo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRow } from '@/core/data/query';
import { useTheme } from '@/core/design/theme';
import { alpha, inkOn } from '@/core/design/worlds';
import { errorText, useLang } from '@/core/i18n';
import { Buddy, Icon, Press, T, ThingArt, useWidth, useWorld } from '@/core/ui';
import { SongLink, songUrl } from '@/features/music';
import { useTalkFile, useTarget, type Target } from './data';
import { Crop, PlayButton, Track } from './parts';
import { attached, clock, placeOf, weight, type Message, type Place } from './types';
import { useT } from './words';

export interface BubbleProps {
  m: Message; mine: boolean; rows: Message[] | undefined; waiting?: { error?: string; tries: number }; /** Имя над сообщением, в круге. */ who?: string | null; quote?: { name: string; text: string } | null; ticks?: number[];
  onMenu: (m: Message) => void; onLook: (t: Target, p: Place | null) => void; onRetry: (m: Message) => void; onForget: (m: Message) => void;
}
export const Bubble = memo(function Bubble({ m, mine, rows, waiting, who, quote, ticks, onMenu, onLook, onRetry, onForget }: BubbleProps) {
  const t = useTheme(), tr = useT(), lang = useLang((s) => s.lang), wide = useWidth(), max = Math.round((wide - 24) * 0.82), f = attached(m), place = placeOf(m), world = useWorld(who ? m.author_id : null);
  const bg = mine ? t.gel : t.field, ink = mine ? inkOn(bg) : t.ink, soft = alpha(ink, 0.72), time = new Date(m.created_at).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' });
  if (m.gone_at) return <View style={{ alignSelf: mine ? 'flex-end' : 'flex-start', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, backgroundColor: alpha(t.field, 0.75) }}><T look="soft">{tr.gone}</T></View>;
  // Внутри есть свои кнопки: сам пузырь тогда не кнопка, меню для программы чтения висит на времени.
  const song = m.body ? songUrl(m.body) : null, inner = !!place || !!song || ['image', 'voice', 'audio', 'thing'].includes(m.kind), bare = m.kind === 'image' && !m.body && !place && !quote;
  return (
    <View style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: max, gap: 3, alignItems: mine ? 'flex-end' : 'flex-start' }}>
      {who ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginLeft: 6 }}><Buddy color={world.edge} size={22} /><T look="small" color={t.on} style={{ fontFamily: 'ui_bold', backgroundColor: t.chip, paddingHorizontal: 7, paddingVertical: 1 }}>{who}</T></View> : null}
      <Press onPress={() => (waiting ? undefined : onMenu(m))} onLongPress={() => (waiting ? undefined : onMenu(m))} accessibilityHint={waiting ? undefined : tr.more} {...(inner ? { accessible: false, accessibilityRole: 'none' as const } : {})} style={{ borderRadius: Math.min(22, t.radius), overflow: 'hidden', padding: bare ? 0 : 12, paddingHorizontal: bare ? 0 : 14, gap: 7, backgroundColor: bare ? 'transparent' : bg, opacity: waiting && !waiting.error ? 0.72 : 1, boxShadow: '0 8px 16px -9px #000000aa' }}>
        {mine && !bare ? <LinearGradient colors={['#ffffff66', '#ffffff00']} style={[StyleSheet.absoluteFill, { height: 16 }]} /> : null}
        {quote ? <View style={{ borderLeftWidth: 3, borderLeftColor: soft, paddingLeft: 9 }}><T look="small" color={ink} style={{ fontFamily: 'ui_bold' }} numberOfLines={1}>{quote.name}</T><T look="small" color={soft} numberOfLines={1}>{quote.text}</T></View> : null}
        {place ? <Spot place={place} rows={rows} ink={ink} onLook={onLook} /> : null}
        {m.kind === 'thing' && m.ref_id ? <ThingCard id={m.ref_id} ink={ink} /> : null}
        {f && m.kind === 'image' ? <Photo m={m} max={Math.min(max, 280)} onLook={onLook} onHold={() => (waiting ? undefined : onMenu(m))} ink={ink} /> : null}
        {f && (m.kind === 'voice' || m.kind === 'audio') ? <View style={{ borderRadius: 16, backgroundColor: mine ? alpha(t.field, 0.9) : undefined, padding: mine ? 6 : 0, gap: 4 }}>{m.kind === 'audio' ? <T look="bold" numberOfLines={1} style={{ maxWidth: 240 }}>{f.name}</T> : null}<Track k={m.id} src={{ from: 'talks', path: f.path }} seconds={f.seconds} ticks={ticks} /></View> : null}
        {f && m.kind === 'file' ? <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}><Icon name="file" color={ink} /><View style={{ flexShrink: 1 }}><T look="bold" color={ink} numberOfLines={2}>{f.name}</T><T look="small" color={soft}>{[f.type?.startsWith('video/') ? tr.videoFile : null, f.bytes ? weight(f.bytes) : null].filter(Boolean).join(' · ')}</T></View></View> : null}
        {m.body && m.body.trim() !== song ? <Words text={m.body} color={ink} /> : null}
        {song ? <SongLink url={song} /> : null}
        {bare ? null : <T look="small" color={soft} {...(inner && !waiting ? { onPress: () => onMenu(m), accessibilityRole: 'button' as const, accessibilityLabel: `${tr.more}. ${time}` } : {})} style={{ alignSelf: 'flex-end', fontSize: 12, lineHeight: 14 }}>{m.edited_at ? `${tr.edited} · ${time}` : time}</T>}
      </Press>
      {waiting ? waiting.error
        ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}><T look="small" color={t.danger} style={{ backgroundColor: t.field, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, overflow: 'hidden' }} accessibilityLiveRegion="polite">{`${tr.failed}. ${errorText({ code: waiting.error })}`}</T><Small title={tr.retry} onPress={() => onRetry(m)} /><Small title={tr.throwOut} onPress={() => onForget(m)} /></View>
        : <T look="small" color={t.ink} style={{ backgroundColor: alpha(t.field, 0.85), paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, overflow: 'hidden' }}>{waiting.tries ? tr.waits : tr.going}</T> : null}
    </View>
  );
});
function Small({ title, onPress }: { title: string; onPress: () => void }) { const t = useTheme(); return <Press onPress={onPress} label={title} style={{ minHeight: 46, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 23, backgroundColor: t.field }}><T look="bold" size={15}>{title}</T></Press>; }

/** Ссылки нажимаются, остальное просто текст. Открываем только http и https. */
function Words({ text, color }: { text: string; color: string }) {
  return <T color={color} selectable style={{ fontSize: 17, lineHeight: 23 }}>{text.split(/(https?:\/\/[^\s<>"]+)/).map((s, i) => (i % 2 ? <T key={i} color={color} accessibilityRole="link" onPress={(e) => { e.stopPropagation?.(); void openBrowserAsync(s); }} style={{ fontSize: 17, lineHeight: 23, textDecorationLine: 'underline' }}>{s}</T> : s))}</T>;
}
function Photo({ m, max, onLook, onHold, ink }: { m: Message; max: number; onHold: () => void; onLook: BubbleProps['onLook']; ink: string }) {
  const f = attached(m)!, src = useTalkFile(f.path), tr = useT(), [ratio, setRatio] = useState(f.width && f.height ? f.width / f.height : 1), [bad, setBad] = useState(false), w = Math.min(max, 340 * ratio);
  // Оригинал с iPhone бывает HEIC: не каждый браузер его покажет, тогда даём файл.
  if (bad) return <View style={{ flexDirection: 'row', gap: 10, padding: 8 }}><Icon name="image" color={ink} /><T look="bold" color={ink} numberOfLines={1}>{f.name}</T></View>;
  return <Press label={`${tr.pImage}. ${f.name}`} onLongPress={onHold} onPress={() => onLook({ id: { message: m.id }, from: 'talks', path: f.path, kind: 'image', title: f.name, width: f.width, height: f.height }, null)}><Image source={src} onLoad={(e) => { if (e.source.width && e.source.height) setRatio(e.source.width / e.source.height); }} onError={() => setBad(true)} contentFit="cover" transition={120} style={{ width: w, height: w / ratio, borderRadius: 16 }} /></Press>;
}
function Spot({ place, rows, ink, onLook }: { place: Place; rows: Message[] | undefined; ink: string; onLook: BubbleProps['onLook'] }) {
  const target = useTarget(place, rows), tr = useT();
  if (!target) return <T look="small" color={ink}>{place.t !== undefined ? tr.second(clock(place.t)) : tr.point}</T>;
  if (place.t !== undefined) return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><PlayButton k={`target-${place.file ?? place.message}`} src={{ from: target.from, path: target.path }} at={place.t} /><Press label={`${tr.second(clock(place.t))}. ${target.title}`} onPress={() => onLook(target, place)} style={{ minHeight: 46, justifyContent: 'center', flexShrink: 1 }}><T look="bold" color={ink}>{tr.second(clock(place.t))}</T><T look="small" color={ink} numberOfLines={1}>{target.title}</T></Press></View>;
  return <Press label={`${tr.point}. ${target.title}`} onPress={() => onLook(target, place)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Crop target={target} x={place.x!} y={place.y!} /><View style={{ flexShrink: 1 }}><T look="bold" color={ink}>{tr.point}</T><T look="small" color={ink} numberOfLines={2}>{target.title}</T></View></Press>;
}
function ThingCard({ id, ink }: { id: string; ink: string }) {
  const { data } = useRow('things', { id }), tr = useT(); if (!data) return <T look="small" color={ink}>{data === null ? tr.noPlace : tr.pThing}</T>;
  return <Press label={`${data.title}. ${data.craft}`} onPress={() => router.push(`/thing/${id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><View style={{ width: 64, height: 64, alignItems: 'center', justifyContent: 'center' }}><ThingArt thing={data} width={60} max={62} /></View><View style={{ flexShrink: 1 }}><T look="bold" color={ink}>{data.title}</T><T look="small" color={ink}>{data.craft}</T></View></Press>;
}
