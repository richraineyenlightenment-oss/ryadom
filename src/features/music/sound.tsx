// Звук внутри вещи: предмет с кнопкой, дорожка, версии.
import { useState } from 'react';
import { View } from 'react-native';
import { db } from '@/core/data/client';
import { useAct, useRow } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import type { DbError } from '@/core/db/types';
import { useTheme } from '@/core/design/theme';
import { SIZE } from '@/core/design/tokens';
import { errorText } from '@/core/i18n';
import type { Slots } from '@/core/slots';
import { Choice, Clear, Field, Gel, Glass, Icon, IconButton, Press, Rule, T, ThingArt, Toggle, say, useWidth, type Thing, type ThingFile } from '@/core/ui';
import { Dots } from './notes';
import { clock, seek, usePlayer } from './player';
import { chooseVersion, dropVersion, pickSound, playThing, soundFile, useAuthor, useIsOn, useVersion, waveOf, type PickedSound } from './tracks';
import { Wave } from './wave';
import { useT } from './words';

/** Круглая гелевая кнопка «играть». Стоит на месте, меняется только значок. */
export function PlayButton({ state, onPress, size = 64, label, busy }: { state: 'on' | 'paused' | 'off'; onPress: () => void; size?: number; label: string; busy?: boolean }) {
  const t = useTheme(), tr = useT(), on = state === 'on';
  return <Press label={`${on ? tr.pause : tr.play}. ${label}`} disabled={busy} onPress={onPress} style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: t.gel, boxShadow: `inset 0 0 0 1px #00000040, inset 0 ${size * 0.22}px ${size * 0.2}px #ffffff70, inset 0 -2px 5px #ffffffb0, 0 8px 18px -6px #000000b0` }}><Icon name={on ? 'pause' : 'play'} size={size * 0.46} color={t.onGel} /></Press>;
}
/** Дорожка вещи: если играет она, показывает настоящее место, иначе начало. Нажатие включает с этого места. */
export function ThingWave({ thing, file, height, dots }: { thing: Thing; file: ThingFile; height?: number; dots?: boolean }) {
  const tr = useT(), on = useIsOn({ thing: thing.id }) !== 'off', time = usePlayer((s) => (on ? s.time : 0)), real = usePlayer((s) => (on ? s.duration : 0)), long = real || file.seconds || 0, go = useAct((at: number) => playThing(thing.id, at));
  return (
    <View>
      <Wave wave={waveOf(file)} time={time} duration={long} height={height} label={`${tr.track}. ${thing.title}`} onSeek={(at) => (on ? seek(at) : go.run(Math.max(0.01, at)))}>{dots ? (width) => <Dots thing={thing} file={file} duration={long} width={width} /> : undefined}</Wave>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T look="small">{clock(time)}</T><T look="small">{long ? clock(long) : ''}</T></View>
    </View>
  );
}

export function SoundBody({ thing, files, large, room = 480 }: Slots['thing.body']) {
  const tr = useT(), width = useWidth(), { list, file } = useVersion(thing.id, files), state = useIsOn({ thing: thing.id }), go = useAct(() => playThing(thing.id)), author = useAuthor(thing.author_id), hint = usePlayer((s) => s.loading) && state === 'on';
  if (!file) return null;
  const art = (w: number, max: number, button: number) => (
    <View style={{ paddingBottom: button / 2, alignItems: 'center' }}><ThingArt thing={thing} files={files} width={w} max={max} /><View style={{ position: 'absolute', bottom: 0, opacity: hint ? 0.75 : 1 }}><PlayButton state={state} size={button} label={thing.title} busy={go.busy} onPress={() => go.run()} /></View></View>
  );
  // Мало места: сначала меньше предмет, потом без дорожки. Кнопка остаётся всегда.
  const wave = room >= 190, button = room < 130 ? 52 : 68;
  if (!large) return <View style={{ width: width * 0.78, gap: 10, alignItems: 'center' }}>{art(width * 0.72, Math.max(40, Math.min(340, room - button / 2 - (wave ? 84 : 4))), button)}{wave ? <Glass style={{ width: '100%', paddingVertical: 10 }}><ThingWave thing={thing} file={file} height={30} /></Glass> : null}</View>;
  return (
    <View style={{ width: '100%', gap: 14, alignItems: 'center' }}>
      {art(width * 0.7, 330, 76)}
      <Glass style={{ width: '100%', gap: 10 }}>
        <ThingWave thing={thing} file={file} height={66} dots />
        {list.length > 1 ? <Choice label={tr.versions} value={file.id} options={list.map((f, i) => ({ id: f.id, name: f.label || tr.version(i + 1) }))} onChange={(id) => chooseVersion(thing, list.find((f) => f.id === id)!, author?.name ?? '')} /> : null}
        <Owner thing={thing} file={file} many={list.length > 1} count={list.length} />
      </Glass>
    </View>
  );
}

/** Только автору: новая версия, убрать версию, звук своего мира. */
function Owner({ thing, file, many, count }: { thing: Thing; file: ThingFile; many: boolean; count: number }) {
  const tr = useT(), me = useMe(), mine = me === thing.author_id, world = useRow('worlds', { id: mine ? me! : undefined }).data, [sound, setSound] = useState<PickedSound | null>(null), [sure, setSure] = useState(false);
  const pick = usePick(setSound);
  const drop = useAct(() => dropVersion(file), () => setSure(false));
  const home = useAct((on: boolean) => db.update('worlds', { id: me! }, { sound_thing_id: on ? thing.id : null }));
  if (!mine) return null;
  if (sound) return <NewSound sound={sound} onClose={() => setSound(null)} onSave={async (label) => { await soundFile(thing.id, sound, label || tr.version(count + 1)); say(tr.added); }} />;
  return (
    <View style={{ gap: 8 }}>
      <Rule />
      <View style={{ flexDirection: 'row', gap: 8 }}><Clear title={tr.add} icon="plus" busy={pick.busy} onPress={pick.run} style={{ flex: 1 }} />{many ? <IconButton name={sure ? 'check' : 'trash'} label={sure ? tr.dropSure : tr.drop} size={SIZE.button} disabled={drop.busy} onPress={() => (sure ? drop.run() : (setSure(true), say(tr.dropSure)))} /> : null}</View>
      {thing.state === 'live' ? <Toggle title={tr.mine} text={tr.mineText} value={world?.sound_thing_id === thing.id} onChange={(v) => home.run(v)} /> : null}
    </View>
  );
}
/** Выбор файла с понятной ошибкой: неподходящий звук не «что-то не вышло». */
export function usePick(done: (s: PickedSound) => void) {
  const tr = useT(), [busy, setBusy] = useState(false);
  return { busy, run: async () => { if (busy) return; setBusy(true); try { const s = await pickSound(); if (s) done(s); } catch (e) { say((e as DbError).code === 'bad_sound' ? tr.badSound : errorText(e)); } finally { setBusy(false); } } };
}
function NewSound({ sound, onSave, onClose }: { sound: PickedSound; onSave: (label: string) => Promise<void>; onClose: () => void }) {
  const tr = useT(), [label, setLabel] = useState(''), [own, setOwn] = useState(false), save = useAct(() => onSave(label.trim()), onClose);
  return (
    <View style={{ gap: 12 }}>
      <Rule />
      <View><T look="bold" numberOfLines={1}>{sound.file.name}</T><Wave wave={sound.wave} time={0} duration={sound.seconds ?? 0} height={34} label="" /><T look="small">{clock(sound.seconds ?? 0)}</T></View>
      <Field label={tr.name} placeholder={tr.nameHint} value={label} onChangeText={setLabel} maxLength={60} />
      <Toggle title={tr.own} text={tr.ownText} value={own} onChange={setOwn} />
      <Gel title={tr.put} disabled={!own} busy={save.busy} onPress={() => save.run()} />
      <Clear title={tr.cancel} disabled={save.busy} onPress={onClose} />
    </View>
  );
}
