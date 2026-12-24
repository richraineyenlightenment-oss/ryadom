// След вместо лайка: берёшь себе один элемент чужого мира с подписью, от кого он. Чисел нет, только имена.
import { useState } from 'react';
import { View } from 'react-native';
import { db } from '@/core/data/client';
import { useAct, useProfile, useRow, useRows } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import { DbError } from '@/core/db/types';
import { InWorld, useTheme } from '@/core/design/theme';
import { FACES, type Texture, type World } from '@/core/design/worlds';
import { words } from '@/core/i18n';
import { Clear, Icon, Motif, Press, T, say, useWorld, type Thing } from '@/core/ui';
import type { Part } from './use';

const useT = words({
  uk: { take: 'Взяти слід', text: 'Один шматочок цього світу житиме в тебе. Автор дізнається.', color: 'Фарба', font: 'Літери', tex: 'Фактура', shape: 'Форма', mine: 'Уже в тебе', back: 'Повернути своє', from: (n: string) => `зараз від: ${n}`, taken: (n: string) => `Тепер у тебе є слід: ${n}`, none: 'без', dots: 'крапки', gloss: 'глянець', lines: 'лінії', blinds: 'жалюзі', stitch: 'стібок', glitch: 'збій', rainbow: 'райдуга', paint: 'мазок', moss: 'мох', round: 'кругла', soft: 'мʼяка', sharp: 'гостра' },
  ru: { take: 'Взять след', text: 'Один кусочек этого мира будет жить у тебя. Автор узнает.', color: 'Краска', font: 'Буквы', tex: 'Фактура', shape: 'Форма', mine: 'Уже у тебя', back: 'Вернуть своё', from: (n: string) => `сейчас от: ${n}`, taken: (n: string) => `Теперь у тебя есть след: ${n}`, none: 'без', dots: 'точки', gloss: 'глянец', lines: 'линии', blinds: 'жалюзи', stitch: 'стежок', glitch: 'сбой', rainbow: 'радуга', paint: 'мазок', moss: 'мох', round: 'круглая', soft: 'мягкая', sharp: 'острая' },
});

export function TakeMark({ author, thing }: { author: string; thing?: Thing }) {
  const t = useT(), me = useMe(), my = useProfile(), world = useWorld(author), person = useRow('profiles', { id: author }).data, [open, setOpen] = useState(false);
  const marks = useRows('marks', { where: { owner_id: me ?? undefined } }).data ?? [], people = useRows('profiles', { where: { id: { in: marks.map((m) => m.from_id) } } }, { enabled: marks.length > 0 }).data ?? [];
  const act = useAct(async (part: Part) => {
    if (my?.status !== 'member') throw new DbError('not_member');
    if (marks.find((m) => m.part === part)?.from_id === author) return db.remove('marks', { owner_id: me!, part });
    const next = { from_id: author, thing_id: thing?.id ?? null };
    if (!(await db.update('marks', { owner_id: me!, part }, next)).length) await db.insert('marks', { part, ...next });
    say(t.taken(t[part].toLowerCase()));
  });
  if (!me || me === author || !person) return null;
  const parts: Part[] = ['color', 'font', ...(world.tex === 'none' ? [] : (['tex'] as const)), 'shape'];
  return (
    <View style={{ gap: 10 }}>
      <Clear title={t.take} label={`${t.take}: ${person.name}`} onPress={() => setOpen(!open)} />
      {open ? <><T look="soft">{t.text}</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{parts.map((part) => {
        const now = marks.find((m) => m.part === part), on = now?.from_id === author, from = now && !on ? people.find((p) => p.id === now.from_id)?.name : null;
        return <InWorld key={part} world={world} level={0.5}><Piece part={part} world={world} title={t[part]} detail={part === 'tex' ? t[world.tex as Texture] : part === 'shape' ? (world.shape > 26 ? t.round : world.shape > 8 ? t.soft : t.sharp) : ''} note={on ? t.back : from ? t.from(from) : ''} on={on} onPress={() => act.run(part)} /></InWorld>;
      })}</View></> : null}
    </View>
  );
}
function Piece({ part, world, title, detail, note, on, onPress }: { part: Part; world: World; title: string; detail: string; note: string; on: boolean; onPress: () => void }) {
  const c = useTheme();
  return (
    <View style={{ width: '48%', flexGrow: 1 }}>
      <Press label={[title, detail, note].filter(Boolean).join('. ')} aria-pressed={on} onPress={onPress} style={{ minHeight: 78, padding: 10, gap: 4, borderRadius: part === 'shape' ? Math.min(39, world.shape) : 14, backgroundColor: c.field, borderWidth: on ? 3 : 1, borderColor: on ? world.edge : c.line, justifyContent: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {part === 'color' ? <View style={{ flexDirection: 'row' }}><View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: world.a, borderWidth: 1, borderColor: c.line }} /><View style={{ width: 26, height: 26, borderRadius: 13, marginLeft: -9, backgroundColor: world.b, borderWidth: 1, borderColor: c.line }} /></View>
            : part === 'font' ? <T style={{ fontFamily: FACES[world.font].family, fontSize: 24 * FACES[world.font].size, lineHeight: 30 }}>Аґ</T> : <Motif world={world} size={24} />}
          <View style={{ flex: 1 }}><T look="bold" size={15}>{title}</T>{detail ? <T look="small">{detail}</T> : null}</View>{on ? <Icon name="check" size={20} /> : null}
        </View>
        {note ? <T look="small" numberOfLines={1}>{note}</T> : null}
      </Press>
    </View>
  );
}
const useWho = words({ uk: { took: (n: string) => `Слід звідси живе в: ${n}` }, ru: { took: (n: string) => `След отсюда живёт у: ${n}` } });
/** Кто взял след с этой вещи. */
export function MarkedBy({ thing }: { thing: Thing }) {
  const t = useWho(), marks = useRows('marks', { where: { thing_id: thing.id } }).data ?? [], ids = [...new Set(marks.map((m) => m.owner_id))], people = useRows('profiles', { where: { id: { in: ids } } }, { enabled: ids.length > 0 }).data ?? [];
  return people.length ? <T look="soft">{t.took(people.map((p) => p.name).join(', '))}</T> : null;
}
