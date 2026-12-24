import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { TextInput, View } from 'react-native';
import { useAct } from '@/core/data/query';
import { outbox } from '@/core/data/sending';
import { useTheme } from '@/core/design/theme';
import { FONT } from '@/core/design/tokens';
import { Choice, Clear, Gel, IconButton, Rule, T, type Thing, type ThingFile } from '@/core/ui';
import { ImagePick, SoundPick, TextPick } from './Pick';
import { Place } from './Place';
import { canPoint, isImage, isSound, isText, type Tone } from './place';
import { closeEcho, setSpot, useDraft } from './use';
import { useT } from './words';

type Way = 'image' | 'sound' | 'text';
export function Compose({ thing, files }: { thing: Thing; files: ThingFile[] }) {
  const t = useT(), c = useTheme(), { spot, ask } = useDraft(), input = useRef<ComponentRef<typeof TextInput>>(null), [text, setText] = useState(''), [way, setWay] = useState<Way | null>(null);
  const kinds: { id: Tone | 'question'; name: string }[] = [...(thing.question ? [{ id: 'question' as const, name: t.toQuestion }] : []), { id: 'hit', name: t.hit }, ...(thing.hope === 'hit' ? [] : [{ id: 'weak' as const, name: t.weak }])];
  const [chosen, setTone] = useState<Tone | 'question' | null>(kinds.length === 1 || thing.question ? kinds[0].id : null), tone = kinds.some((k) => k.id === chosen) ? chosen : null;
  const ways = ([['text', t.inText, !!thing.body.trim()], ['image', t.onImage, files.some((f) => f.kind === 'image')], ['sound', t.inSound, files.some((f) => f.kind === 'audio')]] as const).filter((w) => w[2]).map(([id, name]) => ({ id, name }));
  const lack = !tone ? t.pickKind : tone === 'weak' && !spot && canPoint(thing.body, files) ? t.pickPlace : null;
  // Место поставили на самой вещи или нажали главную кнопку: сразу к словам.
  useEffect(() => { const id = setTimeout(() => input.current?.focus(), 60); return () => clearTimeout(id); }, [ask]);
  const send = useAct(async () => { await outbox.send('replies', { thing_id: thing.id, body: text.trim(), tone: tone === 'question' ? null : tone, ...(spot ? { anchor: { ...spot } } : {}) }); }, closeEcho);
  const pick = (id: Way) => setWay(way === id ? null : id), put = (s: Parameters<typeof setSpot>[1]) => setSpot(thing.id, s), fits = way === 'image' ? isImage(spot) : way === 'sound' ? isSound(spot) : isText(spot);
  return (
    <View style={{ gap: 12 }}>
      <Rule />
      <T look="bold" size={15}>{t.kind}</T>
      <Choice label={t.kind} value={(tone ?? '') as Tone} options={kinds as { id: Tone; name: string }[]} onChange={setTone} />
      {ways.length ? <View style={{ gap: 6 }}><T look="bold" size={15}>{tone === 'weak' ? t.whereWeak : t.where}</T><Choice label={t.where} value={(way ?? '') as Way} options={ways} onChange={pick} /></View> : null}
      {way === 'image' ? <ImagePick thing={thing} files={files} spot={spot} onSpot={put} /> : way === 'text' ? <TextPick body={thing.body} spot={spot} onSpot={put} /> : way === 'sound' ? <SoundPick thing={thing} files={files} spot={spot} onSpot={put} /> : null}
      {spot && fits && way !== 'sound' ? <Clear title={t.drop} onPress={() => put(null)} /> : spot ? <View style={{ flexDirection: 'row', alignItems: 'center' }}><View style={{ flex: 1 }}><Place thing={thing} files={files} spot={spot} /></View><IconButton name="close" label={t.drop} size={46} onPress={() => put(null)} /></View> : null}
      <TextInput ref={input} accessibilityLabel={t.body} placeholder={t.body} placeholderTextColor={c.soft} value={text} onChangeText={setText} multiline maxLength={1000} style={{ fontFamily: FONT.ui, fontSize: 17, color: c.ink, backgroundColor: c.field, borderRadius: Math.min(16, c.radius), borderWidth: 1, borderColor: c.line, padding: 14, minHeight: 80, textAlignVertical: 'top' }} />
      {text.trim() && lack ? <T look="small">{lack}</T> : tone === 'weak' ? <T look="small">{t.onlyTwo}</T> : null}
      <View style={{ flexDirection: 'row', gap: 8 }}><Clear title={t.cancel} onPress={closeEcho} style={{ flex: 1 }} /><Gel title={t.send} icon="send" disabled={!text.trim() || !!lack} busy={send.busy} onPress={() => send.run()} style={{ flex: 1 }} /></View>
    </View>
  );
}
