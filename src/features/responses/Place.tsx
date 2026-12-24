// Место отклика: строки цитатой, звук кнопкой «слушать», фото раскрывается тут же.
import { useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '@/core/design/theme';
import { Icon, Press, T, useWidth, type Thing, type ThingFile } from '@/core/ui';
import { clock, playSpan } from '@/features/music';
import { useAct } from '@/core/data/query';
import { Veil } from '@/features/safety';
import { Look } from './Look';
import { findQuote, isImage, isSound, isText, type Spot } from './place';
import { useT } from './words';

export function Place({ thing, files, spot }: { thing: Thing; files: ThingFile[]; spot: Spot | null }) {
  const t = useT(), c = useTheme(), width = useWidth(), [open, setOpen] = useState(false), play = useAct(async () => { if (isSound(spot)) await playSpan(thing, files.find((f) => f.id === spot.file)!, spot.t, spot.to); });
  if (!spot) return null;
  if (isText(spot)) return <View style={{ borderLeftWidth: 3, borderLeftColor: c.chip, paddingLeft: 10, marginVertical: 4 }}><T look="bold">{spot.q}</T>{findQuote(thing.body, spot) === null ? <T look="small">{t.changed}</T> : null}</View>;
  // Файл автор убрал: слова отклика остаются, показывать нечего.
  const file = files.find((f) => f.id === spot.file); if (!file) return null;
  const row = { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 46 } as const;
  if (isSound(spot)) return <Press label={t.listen(clock(spot.t))} disabled={play.busy} onPress={() => play.run()} style={row}><Icon name="play" size={18} /><T look="bold">{clock(spot.t)}{spot.to ? ` – ${clock(spot.to)}` : ''}</T>{files.filter((f) => f.kind === 'audio').length > 1 && file.label ? <T look="small">{file.label}</T> : null}</Press>;
  return isImage(spot) ? <View><Press label={open ? t.hide : t.see} aria-expanded={open} onPress={() => setOpen(!open)} style={row}><Icon name="image" size={18} /><T look="bold" size={15}>{open ? t.hide : t.see}</T></Press>{open ? <Veil thing={thing}><Look file={file} alt={thing.title} width={width - 110} max={340} point={spot} /></Veil> : null}</View> : null;
}
