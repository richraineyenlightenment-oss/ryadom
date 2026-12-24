// Чтение кругов: имя, люди, дизайн из следов, посиделки.
import { useEffect, useMemo, useState } from 'react';
import { useRow, useRows } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import type { Row } from '@/core/db/types';
import { PLAIN, toWorld, type World } from '@/core/design/worlds';
import { pickLang, useLang, words } from '@/core/i18n';
import { blend, type Blend } from './blend';

export type Circle = Row<'circles'>; export type Person = Row<'profiles'>;

/** Обычные слова для кругов по темам. Своя строка ведущего важнее. */
const useLines = words({
  uk: { seam: 'Річ починається в руках: шиють, ліплять, збирають', alive: 'Дивляться на живе й не поспішають', quiet: 'Кіно, де майже нічого не сталося', hum: 'Слухають місця, пишуть біти й шуми', play: 'Вигадують правила й самі їх ламають', other: 'Зійшлися на одному' },
  ru: { seam: 'Вещь начинается в руках: шьют, лепят, собирают', alive: 'Смотрят на живое и не торопятся', quiet: 'Кино, в котором почти ничего не случилось', hum: 'Слушают места, пишут биты и шумы', play: 'Придумывают правила и сами их ломают', other: 'Сошлись на одном' },
});
export function useNaming() {
  const lang = useLang((s) => s.lang), lines = useLines() as Record<string, string>, { data: topics } = useRows('topics', { order: [['sort', 'asc']] });
  return useMemo(() => ({
    topics: topics ?? [],
    name: (c: Circle) => { const own = topics?.find((x) => x.id === c.topic_id); return c.name || (own ? pickLang(own, lang) : ''); },
    line: (c: Circle) => c.line || lines[c.topic_id] || lines.other,
  }), [topics, lang, lines]);
}

const NONE: never[] = [];
/** Люди круга по времени прихода и их миры. */
export function useCrew(ids: string[]) {
  const key = [...ids].sort(), on = { enabled: ids.length > 0 };
  const people = useRows('profiles', { where: { id: { in: key }, status: 'member' } }, on).data ?? NONE, rows = useRows('worlds', { where: { id: { in: key } } }, on).data ?? NONE;
  return useMemo(() => ({ people: ids.map((id) => people.find((p) => p.id === id)).filter((p): p is Person => !!p), worlds: Object.fromEntries(rows.map((w) => [w.id, toWorld(w)])) as Record<string, World> }), [ids.join(), people, rows]);
}
export function useMembers(circle: string | undefined) {
  const rows = useRows('circle_members', { where: { circle_id: circle }, order: [['joined_at', 'asc']] }, { live: true }).data ?? NONE;
  return useMemo(() => (rows as Row<'circle_members'>[]).map((r) => r.profile_id), [rows]);
}
export function useShelf(circle: string | undefined) {
  const rows = (useRows('circle_things', { where: { circle_id: circle }, order: [['created_at', 'desc']] }, { live: true }).data ?? NONE) as Row<'circle_things'>[], ids = rows.map((r) => r.thing_id);
  const things = useRows('things', { where: { id: { in: [...ids].sort() }, state: 'live' } }, { enabled: ids.length > 0 }).data ?? NONE;
  return useMemo(() => ids.map((id) => things.find((x) => x.id === id)).filter((x): x is Row<'things'> => !!x), [ids.join(), things]);
}
/** Дизайн круга и кто что в него отдал. */
export function useBlend(circle: string | undefined): Blend {
  const members = useMembers(circle), shelf = useShelf(circle), { worlds } = useCrew(members);
  const marks = useRows('marks', { where: { owner_id: { in: [...members].sort() } } }, { enabled: members.length > 0 }).data ?? NONE;
  return useMemo(() => blend({ members, worlds, marks, shelf: shelf.map((x) => x.author_id) }), [members, worlds, marks, shelf]);
}
/** Для мессенджера: чей это разговор. null, если разговор личный. */
export function useCircleOfTalk(talk: string | undefined): { id: string; name: string; world: World } | null {
  const { data: c } = useRow('circles', { talk_id: talk }), { world } = useBlend(c?.id), { name } = useNaming();
  return c ? { id: c.id, name: name(c), world: world ?? PLAIN } : null;
}
export function useIsModerator() { const me = useMe(); return !!useRow('moderators', { id: me ?? undefined }).data; }

/** Текущее время с шагом: счётчик минут не должен дёргать экран каждую секунду. */
export function useNow(step = 10_000) {
  const [now, set] = useState(Date.now);
  useEffect(() => { const id = setInterval(() => set(Date.now()), step); return () => clearInterval(id); }, [step]);
  return now;
}
export interface Sitting { wave: Row<'waves'>; people: Row<'wave_people'>[] }
/** Посиделки за сутки: идущие и закончившиеся. circle: null — поляна, undefined — все, которые видны. */
export function useSittings(circle: string | null | undefined, now: number) {
  // Начало часа, а не «сейчас»: иначе запрос менялся бы при каждом тике.
  const since = new Date(Math.floor(now / 3_600_000) * 3_600_000 - 86_400_000).toISOString();
  const waves = useRows('waves', { where: { ends_at: { gte: since }, ...(circle === undefined ? {} : { circle_id: circle }) }, order: [['ends_at', 'desc']], limit: 60 }, { live: true }).data ?? NONE;
  const people = useRows('wave_people', { where: { wave_id: { in: waves.map((w) => w.id) } }, order: [['came_at', 'asc']] }, { enabled: waves.length > 0, live: true }).data ?? NONE;
  return useMemo(() => waves.map((wave): Sitting => ({ wave, people: people.filter((p) => p.wave_id === wave.id) })).filter((s) => s.people.length), [waves, people]);
}
