// Действия с вещью, одинаковые в ленте и на экране вещи.
import { router } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { db } from '@/core/data/client';
import { useAct, useProfile, useRow, useRows } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import { DbError } from '@/core/db/types';
import { useMood, type Marks } from '@/core/design/theme';
import { toWorld } from '@/core/design/worlds';
import { pickLang, useLang, words } from '@/core/i18n';
import type { IconName, Thing } from '@/core/ui';
import type { Pick, Why } from './pick';

export const useFeedWords = words({
  uk: {
    follow: 'Тебе надихає цей автор', new: 'Нове. Його показуємо всім порівну', rising: 'Чіпляє людей частіше, ніж зазвичай', praised: 'Люди це визнали', again: 'Нове закінчилось, це вже було',
    known: 'Ви вже розмовляли', mark: 'У тебе живе слід цього світу', wrote: 'Твоя відповідь уже була під іншою річчю автора', kept: 'Інша річ автора лежить у тебе', topic: (name: string) => `Тобі близько: ${name}`, asks: 'Тут чекають на відповідь, а її ще немає', first: 'Перша річ автора', far: 'Щось не з твого звичного',
    whyHere: 'Чому тут', give: 'Забрати ідею', resume: 'Продовжити своє', look: 'Відгукнутися', together: 'Зробити разом', show: 'Написати автору', meet: 'Хочу прийти', edit: 'Поправити', save: 'Зберегти собі', saved: 'Лежить у тебе в «Я». Нагадувати не будемо', taken: 'Ідея в тебе в чернетках. Автор дізнається, коли вийде результат', you: 'Ти', also: (name: string) => `Теж про «${name}»`, and: 'та',
  },
  ru: {
    follow: 'Тебя вдохновляет этот автор', new: 'Новое. Его показываем всем поровну', rising: 'Цепляет людей чаще, чем обычно', praised: 'Люди это признали', again: 'Новое закончилось, это уже было',
    known: 'Вы уже разговаривали', mark: 'У тебя живёт след этого мира', wrote: 'Твой ответ уже был под другой вещью автора', kept: 'Другая вещь автора лежит у тебя', topic: (name: string) => `Тебе близко: ${name}`, asks: 'Здесь ждут ответа, а его ещё нет', first: 'Первая вещь автора', far: 'Что-то не из твоего привычного',
    whyHere: 'Почему здесь', give: 'Забрать идею', resume: 'Продолжить своё', look: 'Откликнуться', together: 'Сделать вместе', show: 'Написать автору', meet: 'Хочу прийти', edit: 'Поправить', save: 'Сохранить себе', saved: 'Лежит у тебя в «Я». Напоминать не будем', taken: 'Идея у тебя в черновиках. Автор узнает, когда выйдет результат', you: 'Ты', also: (name: string) => `Тоже про «${name}»`, and: 'и',
  },
});

export function useTopics() {
  const lang = useLang((s) => s.lang), list = useRows('topics', { order: [['sort', 'asc']] }).data ?? [];
  return { list: list.map((x) => ({ id: x.id, name: pickLang(x, lang) })), name: (id: string | null | undefined) => { const x = list.find((y) => y.id === id); return x ? pickLang(x, lang) : ''; } };
}
/** Почему эта вещь пришла в ленту. null: её принесла не лента. */
export function usePick(thing: string): Pick | null { const p = useRow('feed_picks', { owner_id: useMe() ?? undefined, thing_id: thing }).data; return p ? { why: p.why as Why, topic: p.topic_id } : null; }
export function useWhy() { const t = useFeedWords(), topics = useTopics(); return (why: Why, topic: string | null) => (why === 'topic' ? t.topic(topics.name(topic)) : t[why]); }

export function useKeep(thing: string) {
  const me = useMe(), saved = !!useRow('saves', { owner_id: me ?? undefined, thing_id: thing }).data;
  const act = useAct(async () => { if (saved) await db.remove('saves', { owner_id: me!, thing_id: thing }); else await db.insert('saves', { owner_id: me!, thing_id: thing }); return !saved; });
  return { saved, run: act.run, can: !!me };
}
/** Главная кнопка вещи: чего хочет автор, то и предлагаем. */
export function useMain(thing: Thing, reply?: () => void): { title: string; icon?: IconName; run: () => void; busy: boolean } {
  const t = useFeedWords(), me = useMe(), my = useProfile(), mine = me === thing.author_id;
  const own = useRow('things', { author_id: me ?? undefined, from_thing_id: thing.id }, { enabled: thing.want === 'give' && !mine }).data;
  const need = () => { if (my?.status !== 'member') throw new DbError('not_member'); };
  /** Разговор появляется с первым сообщением, а не с нажатием. */
  const talk = useAct(async () => { need(); router.push(`/talk/new?thing=${thing.id}`); });
  const take = useAct(async () => { need(); const x = own ?? (await db.insert('things', { title: thing.title, from_thing_id: thing.id })); router.push(x.state === 'draft' ? `/make?id=${x.id}` : `/thing/${x.id}`); });
  const gate = (run: () => void) => (me ? run : () => router.push('/enter')), busy = talk.busy || take.busy;
  if (mine) return { title: t.edit, icon: 'edit', busy, run: () => router.push(`/make?id=${thing.id}`) };
  if (thing.want === 'give') return { title: own ? t.resume : t.give, busy, run: gate(() => take.run()) };
  if (thing.kind === 'meet') return { title: t.meet, busy, run: gate(() => talk.run()) };
  if (thing.want === 'look') return { title: t.look, busy, run: gate(reply ?? (() => router.push(`/thing/${thing.id}?reply=1`))) };
  return { title: thing.want === 'together' ? t.together : t.show, busy, run: gate(() => talk.run()) };
}

const PARTS = ['color', 'font', 'tex', 'shape'] as const;
export type Part = (typeof PARTS)[number];
/** Взятые следы красят приложение. Подключается один раз, в app.overlay. */
export function useMarksSync() {
  const me = useMe(), set = useMood((s) => s.setMarks), marks = useRows('marks', { where: { owner_id: me ?? undefined } }).data, worlds = useRows('worlds', { where: { id: marks ? { in: marks.map((m) => m.from_id) } : undefined } }).data;
  const next = useMemo(() => { if (!marks || !worlds) return null; const out: Marks = {}; for (const m of marks) { const w = worlds.find((x) => x.id === m.from_id); if (w && (PARTS as readonly string[]).includes(m.part)) out[m.part as Part] = toWorld(w); } return out; }, [marks, worlds]);
  useEffect(() => { if (!me) set({}); else if (next) set(next); }, [me, next, set]);
}
export function MarksSync() { useMarksSync(); return null; }
