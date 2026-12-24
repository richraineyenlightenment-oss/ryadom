// Рассмотреть работу и сказать про точное место: точка на фото или секунда звука.
import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useTheme } from '@/core/design/theme';
import { alpha } from '@/core/design/worlds';
import { Choice, Glass, Icon, Press, T } from '@/core/ui';
import { Line } from './Composer';
import type { Target } from './data';
import { Dot, Full, PlayButton, Wave, useSource } from './parts';
import { useSound } from './sound';
import { clock, placeOf, samePlace, type Message, type Place } from './types';
import { useT } from './words';

interface Props { targets: Target[]; start?: Place | null; rows: Message[]; nameOf: (id: string) => string; onClose: () => void; /** Нет, если писать сейчас нельзя. */ onSay?: (place: Place, text: string) => Promise<boolean> }
const idOf = (t: Target) => ('file' in t.id ? t.id.file : t.id.message);

export function Marker({ targets, start, rows, nameOf, onClose, onSay }: Props) {
  const tr = useT(), [now, setNow] = useState(() => (start && targets.find((t) => samePlace(start, t.id)) ? idOf(targets.find((t) => samePlace(start, t.id))!) : idOf(targets[0]))), target = targets.find((t) => idOf(t) === now) ?? targets[0];
  const marks = rows.filter((m) => { const p = placeOf(m); return p && !m.gone_at && samePlace(p, target.id); }).reverse();
  return (
    <Full title={target.title} onClose={onClose}>
      {targets.length > 1 ? <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }}><Choice label={target.title} value={now} onChange={setNow} options={targets.map((t, i) => ({ id: idOf(t), name: t.title.split(', ').slice(1).join(', ') || String(i + 1) }))} /></ScrollView> : null}
      {target.kind === 'image' ? <Photo key={now} target={target} start={start && samePlace(start, target.id) ? start : null} marks={marks} nameOf={nameOf} onSay={onSay} hint={tr.pointHint} /> : <Audio key={now} target={target} start={start && samePlace(start, target.id) ? start : null} marks={marks} nameOf={nameOf} onSay={onSay} />}
    </Full>
  );
}
interface Side { target: Target; start: Place | null; marks: Message[]; nameOf: (id: string) => string; onSay?: Props['onSay'] }

function Photo({ target, start, marks, nameOf, onSay, hint }: Side & { hint: string }) {
  const src = useSource(target), [ratio, setRatio] = useState(target.width && target.height ? target.width / target.height : 1), [box, setBox] = useState({ w: 0, h: 0 }), tr = useT();
  const w = Math.min(box.w, box.h * ratio), h = w / ratio;
  const [open, setOpen] = useState<string | null>(() => marks.find((m) => { const p = placeOf(m); return start && p?.x === start.x && p?.y === start.y; })?.id ?? null), [spot, setSpot] = useState<{ x: number; y: number } | null>(null);
  const shown = marks.find((m) => m.id === open);
  const tap = (x: number, y: number) => {
    // Рядом с чужой пометкой открываем её, в пустом месте ставим новую.
    const hit = marks.find((m) => { const p = placeOf(m)!; return p.x !== undefined && Math.hypot(p.x * w - x, p.y! * h - y) < 23; });
    if (hit) { setOpen(hit.id); setSpot(null); } else if (onSay) { setSpot({ x: Math.min(1, Math.max(0, x / w)), y: Math.min(1, Math.max(0, y / h)) }); setOpen(null); }
  };
  return (
    <>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        <Pressable accessibilityLabel={`${target.title}. ${onSay ? hint : ''}`} accessibilityRole="image" onPress={(e) => tap(e.nativeEvent.locationX, e.nativeEvent.locationY)} style={{ width: w, height: h }}>
          <View pointerEvents="none" style={{ width: w, height: h }}>
            <Image source={src} contentFit="contain" onLoad={(e) => { if (e.source.width && e.source.height) setRatio(e.source.width / e.source.height); }} style={{ width: w, height: h }} />
            {marks.map((m, i) => { const p = placeOf(m)!; return p.x === undefined ? null : <Dot key={m.id} x={p.x * w} y={p.y! * h} n={i + 1} on={m.id === open} size={m.id === open ? 30 : 24} />; })}
            {spot ? <Dot x={spot.x * w} y={spot.y * h} on size={30} /> : null}
          </View>
        </Pressable>
      </View>
      {shown ? <Note m={shown} n={marks.indexOf(shown) + 1} name={nameOf(shown.author_id)} /> : null}
      {marks.length > 1 && !spot ? <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 6 }}>{marks.map((m, i) => <Num key={m.id} n={i + 1} on={m.id === open} label={tr.markN(i + 1)} onPress={() => setOpen(m.id)} />)}</ScrollView> : null}
      {spot && onSay ? <Line key={`${spot.x}-${spot.y}`} placeholder={tr.sayHere} focus onSend={async (text) => { const ok = await onSay({ ...target.id, x: round(spot.x), y: round(spot.y) } as Place, text); if (ok) setSpot(null); return ok; }} /> : onSay && !shown ? <Hint text={hint} /> : null}
    </>
  );
}
function Audio({ target, start, marks, nameOf, onSay }: Side) {
  const s = useSound(), tr = useT(), k = `target-${idOf(target)}`, on = s.key === k, len = (on && s.length) || target.seconds || 0, at = on ? s.at : (start?.t ?? 0);
  const [hold, setHold] = useState<number | null>(null), src = { from: target.from, path: target.path };
  const list = [...marks].sort((a, b) => (placeOf(a)?.t ?? 0) - (placeOf(b)?.t ?? 0));
  return (
    <>
      <Glass style={{ gap: 10 }}>
        <Wave label={tr.timeHint} height={120} wave={target.wave} part={len ? Math.min(1, at / len) : 0} ticks={len ? list.map((m) => (placeOf(m)?.t ?? 0) / len) : []} onSeek={(p) => (len ? s.toggle(k, src, p * len) : s.toggle(k, src))} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><PlayButton k={k} src={src} at={start?.t} size={56} /><T look="title">{clock(at)}</T>{len ? <T look="soft">{clock(len)}</T> : null}</View>
      </Glass>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 8 }}>{list.map((m) => { const p = placeOf(m)!; return <Press key={m.id} label={`${tr.second(clock(p.t ?? 0))}. ${m.body}`} onPress={() => s.toggle(k, src, p.t)}><Note m={m} name={nameOf(m.author_id)} time={clock(p.t ?? 0)} /></Press>; })}</ScrollView>
      {!onSay ? null : hold === null ? <Press label={tr.sayAt(clock(at))} onPress={() => { setHold(at); s.stop(); }} style={{ minHeight: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: '#17130f' }}><T look="lead" color="#ffffff">{tr.sayAt(clock(at))}</T></Press>
        : <Line placeholder={tr.second(clock(hold))} focus onCancel={() => setHold(null)} onSend={async (text) => { const ok = await onSay({ ...target.id, t: Math.round(hold * 10) / 10 } as Place, text); if (ok) setHold(null); return ok; }} />}
    </>
  );
}
const round = (v: number) => Math.round(v * 1000) / 1000;
function Num({ n, on, label, onPress }: { n: number; on: boolean; label: string; onPress: () => void }) { const t = useTheme(); return <Press onPress={onPress} label={label} aria-selected={on} style={{ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.chip : t.field }}><T look="bold" color={on ? t.on : t.ink}>{n}</T></Press>; }
function Note({ m, name, n, time }: { m: Message; name: string; n?: number; time?: string }) { return <Glass style={{ paddingVertical: 10, gap: 2 }}><T look="small">{[n, time, name].filter(Boolean).join(' · ')}</T><T>{m.body}</T></Glass>; }
function Hint({ text }: { text: string }) { const t = useTheme(); return <View style={{ alignSelf: 'center', flexDirection: 'row', gap: 8, alignItems: 'center', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: alpha(t.field, 0.92) }}><Icon name="edit" size={18} /><T look="soft" color={t.ink}>{text}</T></View>; }
