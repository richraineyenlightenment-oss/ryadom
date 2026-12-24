// Пометки: художественная нагота, документальная война, тяжёлая тема. Без пометки такое по правилам прячем.
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { db } from '@/core/data/client';
import { useRows } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import type { Row } from '@/core/db/types';
import { useTheme } from '@/core/design/theme';
import { words } from '@/core/i18n';
import { Clear, Icon, T, Toggle } from '@/core/ui';
import { useSettings } from './settings';

export type Label = 'nude' | 'war' | 'heavy';
const ALL: Label[] = ['nude', 'war', 'heavy'];
const useT = words({
  uk: { title: 'Чи треба попередити?', nude: 'Художня нагота', war: 'Війна', heavy: 'Важка тема', show: 'Показати', unknown: 'Не вдалося дізнатися, чи є попередження', note: 'Людина побачить попередження й сама вирішить, чи дивитися.' },
  ru: { title: 'Нужно ли предупредить?', nude: 'Художественная нагота', war: 'Война', heavy: 'Тяжёлая тема', show: 'Показать', unknown: 'Не удалось узнать, есть ли предупреждение', note: 'Человек увидит предупреждение и сам решит, смотреть ли.' },
});
/** Выбор пометок на экране «Положить». Сохранить после вещи: saveLabels(thing.id, labels). */
export function LabelPicker({ value, onChange }: { value: Label[]; onChange: (v: Label[]) => void }) {
  const t = useT();
  return <View><T look="bold">{t.title}</T><T look="soft">{t.note}</T>{ALL.map((l) => <Toggle key={l} title={t[l]} value={value.includes(l)} onChange={(on) => onChange(on ? [...value, l] : value.filter((x) => x !== l))} />)}</View>;
}
export async function saveLabels(thing: string, labels: Label[]) {
  const had = (await db.list('thing_labels', { where: { thing_id: thing } })).map((x) => x.label);
  for (const l of ALL) if (labels.includes(l) !== had.includes(l)) await (labels.includes(l) ? db.insert('thing_labels', { thing_id: thing, label: l }) : db.remove('thing_labels', { thing_id: thing, label: l }));
}
/** Закрывает картинку вещи с пометкой, пока человек не нажмёт «Показать». small: для плитки, без кнопки, нажатие открывает вещь. */
export function Veil({ thing, children, small, room = 240 }: { thing: Row<'things'>; children: ReactNode; small?: boolean; /** Сколько точек по высоте есть. */ room?: number }) {
  const t = useT(), theme = useTheme(), me = useMe(), { privacy } = useSettings(), q = useRows('thing_labels', { where: { thing_id: thing.id } }), [open, setOpen] = useState(false);
  // Пока не знаем, есть ли пометка, картинку не показываем: на медленной связи она мелькнула бы открытой.
  if (open || privacy.labels || thing.author_id === me || q.data?.length === 0) return <>{children}</>;
  const names = q.data ? q.data.map((l) => t[l.label as Label]).join(', ') : q.isError ? t.unknown : null;
  return <View style={{ alignSelf: 'stretch', minHeight: small ? 96 : Math.min(240, room), alignItems: 'center', justifyContent: 'center', gap: 12, padding: 12, borderRadius: theme.radius, backgroundColor: theme.field }}>{names && (small || room >= 160) ? <Icon name="lock" size={small ? 22 : 30} /> : null}<T look="bold" style={{ textAlign: 'center' }}>{names}</T>{small || !names ? null : <Clear title={t.show} onPress={() => setOpen(true)} />}</View>;
}
