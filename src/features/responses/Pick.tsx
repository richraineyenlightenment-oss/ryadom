// Выбор места: на картинке, в тексте, в звуке. Каждый кусок живёт сам по себе и отдаёт готовое место.
import { useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '@/core/design/theme';
import { Choice, Clear, IconButton, Press, T, useWidth, say, type Thing, type ThingFile } from '@/core/ui';
import { clock, playThing, usePlayer, useIsOn, useVersion } from '@/features/music';
import { useAct } from '@/core/data/query';
import { Veil } from '@/features/safety';
import { Look } from './Look';
import { QUOTE, R, isImage, isSound, isText, pieces, type ImageSpot, type SoundSpot, type Spot, type TextSpot } from './place';
import { useT } from './words';

export function ImagePick({ thing, files, spot, onSpot }: { thing: Thing; files: ThingFile[]; spot: Spot | null; onSpot: (s: ImageSpot) => void }) {
  const t = useT(), width = useWidth(), pictures = files.filter((f) => f.kind === 'image'), at = isImage(spot) ? spot : null, [step, setStep] = useState(at?.file ?? pictures[0]?.id), file = pictures.find((f) => f.id === step) ?? pictures[0];
  if (!file) return null;
  const size = (by: number) => { if (!at) return; const r = at.r ? Math.round((at.r + by) * 100) / 100 : R.min; onSpot({ file: at.file, x: at.x, y: at.y, ...(r >= R.min ? { r: Math.min(R.max, r) } : {}) }); };
  return (
    <View style={{ gap: 10 }}>
      {pictures.length > 1 ? <Choice label={t.step} value={file.id} options={pictures.map((f, i) => ({ id: f.id, name: f.label || t.stepN(i + 1) }))} onChange={setStep} /> : null}
      <T look="soft">{t.tapImage}</T>
      <View style={{ alignItems: 'center' }}><Veil thing={thing}><Look key={file.id} file={file} alt={thing.title} width={width - 64} max={380} point={at} onPoint={onSpot} /></Veil></View>
      {at?.file === file.id ? <View style={{ flexDirection: 'row', gap: 8 }}><Clear title={t.smaller} disabled={!at.r} onPress={() => size(-R.step)} style={{ flex: 1 }} /><Clear title={t.bigger} disabled={at.r === R.max} onPress={() => size(R.step)} style={{ flex: 1 }} /></View> : null}
    </View>
  );
}

export function TextPick({ body, spot, onSpot }: { body: string; spot: Spot | null; onSpot: (s: TextSpot | null) => void }) {
  const t = useT(), c = useTheme(), list = pieces(body), at = isText(spot) ? spot : null, end = at ? at.from + at.q.length : 0, on = (i: number) => !!at && list[i].from >= at.from && list[i].to <= end;
  const tap = (i: number) => {
    const chosen = list.flatMap((_, n) => (on(n) ? [n] : []));
    // Одна выделена: второе нажатие тянет до неё. Выделено больше: начинаем заново.
    const [a, b] = chosen.length === 1 && chosen[0] !== i ? [Math.min(i, chosen[0]), Math.max(i, chosen[0])] : [i, i];
    if (chosen.length === 1 && chosen[0] === i) return onSpot(null);
    const q = body.slice(list[a].from, list[b].to); if ([...q].length <= QUOTE) return onSpot({ from: list[a].from, q });
    // Одно предложение длиннее предела: берём его начало, иначе на него не показать совсем.
    if (a === b) onSpot({ from: list[a].from, q: [...q].slice(0, QUOTE).join('') }); else say(t.tooLong);
  };
  return (
    <View style={{ gap: 4 }}>
      <T look="soft">{t.tapText}</T>
      {list.map((p, i) => { const mark = on(i) || (at?.from === p.from); return <Press key={p.from} label={p.text} aria-pressed={mark} onPress={() => tap(i)} style={{ minHeight: 46, justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 6, borderRadius: Math.min(12, c.radius), backgroundColor: mark ? c.chip : c.field }}><T color={mark ? c.on : c.ink}>{p.text}</T></Press>; })}
    </View>
  );
}

export function SoundPick({ thing, files, spot, onSpot }: { thing: Thing; files: ThingFile[]; spot: Spot | null; onSpot: (s: SoundSpot) => void }) {
  const t = useT(), { file } = useVersion(thing.id, files), state = useIsOn({ thing: thing.id }), now = usePlayer((s) => (state === 'off' ? 0 : Math.floor(s.time))), at = isSound(spot) && spot.file === file?.id ? spot : null, play = useAct(() => playThing(thing.id));
  if (!file) return null;
  const exact = () => (state === 'off' ? 0 : Math.round(Math.min(usePlayer.getState().time, file.seconds ?? Infinity) * 10) / 10);
  return (
    <View style={{ gap: 8 }}>
      <Clear title={state === 'on' ? t.pause : t.play} label={`${state === 'on' ? t.pause : t.play}. ${thing.title}`} icon={state === 'on' ? 'pause' : 'play'} busy={play.busy} onPress={() => play.run()} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Clear title={t.start(clock(now))} onPress={() => onSpot({ file: file.id, t: exact() })} style={{ flex: 1 }} />
        {at ? <Clear title={t.end(clock(now))} disabled={now <= at.t} onPress={() => { const to = exact(); if (to > at.t) onSpot({ file: at.file, t: at.t, to }); }} style={{ flex: 1 }} /> : null}
      </View>
      {at?.to ? <View style={{ flexDirection: 'row', alignItems: 'center' }}><T look="soft" style={{ flex: 1 }}>{t.one}</T><IconButton name="undo" label={t.one} size={46} onPress={() => onSpot({ file: at.file, t: at.t })} /></View> : null}
    </View>
  );
}
