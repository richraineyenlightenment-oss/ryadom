import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder } from 'expo-audio';
import { useRef, useState } from 'react';
import { Platform, ScrollView, TextInput, View } from 'react-native';
import { errorText } from '@/core/i18n';
import { useTheme } from '@/core/design/theme';
import { FONT } from '@/core/design/tokens';
import { mix } from '@/core/design/worlds';
import { Glass, Icon, IconButton, Press, T, say } from '@/core/ui';
import { hush } from './hush';
import { Row, Sheet, useTick } from './parts';
import { pickFiles, pickPhotos } from './pick';
import type { Draft } from './pipe';
import { clock } from './types';
import { useT } from './words';

/** Поле и кнопка. На компьютере Enter отправляет, Shift+Enter переносит строку. */
export function Line({ value, onChange, placeholder, onSend, onCancel, focus, left, right, max = 8000 }: { value?: string; onChange?: (v: string) => void; placeholder: string; onSend: (text: string) => Promise<boolean>; onCancel?: () => void; focus?: boolean; left?: React.ReactNode; /** Что стоит на месте отправки, пока пусто. */ right?: React.ReactNode; max?: number }) {
  const t = useTheme(), tr = useT(), [own, setOwn] = useState(''), text = value ?? own, set = onChange ?? setOwn, busy = useRef(false), full = !!text.trim();
  const go = async () => { if (busy.current || !text.trim()) return; busy.current = true; const was = text; set(''); try { if (!(await onSend(was))) set(was); } finally { busy.current = false; } };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
      {left}{onCancel ? <IconButton name="close" label={tr.cancel} onPress={onCancel} /> : null}
      <TextInput accessibilityLabel={placeholder} value={text} onChangeText={set} placeholder={placeholder} placeholderTextColor={mix(t.soft, t.field, 0.2)} multiline autoFocus={focus} maxLength={max} submitBehavior="newline"
        onKeyPress={Platform.OS === 'web' ? (e) => { const k = e.nativeEvent as unknown as KeyboardEvent; if (k.key === 'Enter' && !k.shiftKey && !k.isComposing) { e.preventDefault(); void go(); } } : undefined}
        {...(Platform.OS === 'web' ? { rows: Math.min(5, text.split('\n').length) } : {})}
        style={{ flex: 1, minHeight: 48, maxHeight: 140, fontFamily: FONT.ui, fontSize: 17, color: t.ink, backgroundColor: t.field, borderRadius: Math.min(24, t.radius), borderWidth: 1, borderColor: t.line, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12 }} />
      {full || !right ? <Press onPress={go} disabled={!full} label={tr.send} style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: t.gel, opacity: full ? 1 : 0.55, boxShadow: 'inset 0 -2px 5px #ffffffb0, 0 6px 14px -6px #000000aa' }}><Icon name="send" color={t.onGel} /></Press> : right}
    </View>
  );
}

interface Props { value: string; onChange: (v: string) => void; onSend: (d: Omit<Draft, 'talk'>) => Promise<boolean>; note?: { title: string; text: string; onClose: () => void } | null; quick?: boolean; files?: boolean; editing?: boolean }
export function Composer({ value, onChange, onSend, note, quick, files = true, editing }: Props) {
  const tr = useT(), t = useTheme(), [menu, setMenu] = useState(false), rec = useAudioRecorder(RecordingPresets.HIGH_QUALITY), [on, setOn] = useState(false), sec = useTick(on), began = useRef(0);
  const pick = async (from: typeof pickPhotos) => { setMenu(false); try { for (const f of await from()) await onSend(f); } catch (e) { say(errorText(e)); } };
  const start = async () => {
    try {
      if (!(await requestRecordingPermissionsAsync()).granted) return say(tr.noMic);
      hush.music(); await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true }); await rec.prepareToRecordAsync(); rec.record(); began.current = Date.now(); setOn(true);
    } catch { say(tr.noMic); }
  };
  const stop = async (send: boolean) => {
    const seconds = (Date.now() - began.current) / 1000; setOn(false); try { await rec.stop(); } catch { return; } void setAudioModeAsync({ allowsRecording: false });
    if (send && rec.uri && seconds > 0.6) await onSend({ kind: 'voice', file: { uri: rec.uri, seconds: Math.round(seconds * 10) / 10, ...(Platform.OS === 'web' ? { name: 'voice.webm', type: 'audio/webm' } : { name: 'voice.m4a', type: 'audio/mp4' }) } });
  };
  if (on) return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <IconButton name="trash" label={tr.cancel} onPress={() => stop(false)} />
      <Glass style={{ flex: 1, paddingVertical: 13, flexDirection: 'row', gap: 10, alignItems: 'center' }}><View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: t.danger }} /><T look="bold" accessibilityLiveRegion="polite">{tr.recording}</T><T look="soft">{clock(sec)}</T></Glass>
      <Press onPress={() => stop(true)} label={tr.send} style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: t.gel }}><Icon name="send" color={t.onGel} /></Press>
    </View>
  );
  return (
    <View style={{ gap: 8 }}>
      {note ? <Glass style={{ paddingVertical: 8, paddingRight: 6, flexDirection: 'row', alignItems: 'center', gap: 8 }}><View style={{ flex: 1 }}><T look="bold">{note.title}</T><T look="soft" numberOfLines={1}>{note.text}</T></View><IconButton name="close" size={44} label={tr.cancel} onPress={note.onClose} /></Glass> : null}
      {quick && !value && !note ? <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8 }}>{[tr.q1, tr.q2, tr.q3].map((q) => <Press key={q} label={q} onPress={() => void onSend({ body: q })} style={{ minHeight: 46, justifyContent: 'center', paddingHorizontal: 16, borderRadius: Math.min(23, t.radius), backgroundColor: t.field, borderWidth: 1, borderColor: t.line }}><T size={15}>{q}</T></Press>)}</ScrollView> : null}
      <Line value={value} onChange={onChange} placeholder={tr.message} onSend={(body) => onSend({ body })} left={files && !editing ? <IconButton name="file" label={tr.attach} onPress={() => setMenu(true)} /> : null} right={files && !editing ? <IconButton name="voice" label={tr.voice} onPress={start} /> : null} />
      {menu ? <Sheet label={tr.attach} onClose={() => setMenu(false)}><Row icon="image" title={tr.photo} onPress={() => pick(pickPhotos)} /><Row icon="file" title={tr.file} onPress={() => pick(pickFiles)} /><T look="small">{tr.original}</T></Sheet> : null}
    </View>
  );
}
