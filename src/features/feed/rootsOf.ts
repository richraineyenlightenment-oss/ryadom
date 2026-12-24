// Мой алгоритм: какие люди и темы двигают ленту и что из-за них пришло. Без экрана и базы, чтобы проверять тестом.
import type { Why } from './pick';

type Own = 'follow' | 'known' | 'mark' | 'wrote' | 'kept';
/** Один корень ленты: человек или тема. less: человек попросил «меньше такого». things: что этот корень привёл в ленту сейчас. */
export interface Root { kind: 'topic' | 'person'; id: string; why: Extract<Why, Own | 'topic'>; things: string[]; less?: true }
export type Facts = Record<Own, string[]> & { topics: string[]; less: { person_id: string | null; topic_id: string | null }[]; picks: { thing_id: string; why: string; topic_id: string | null; author: string | null }[] };

const OWN: Own[] = ['follow', 'known', 'mark', 'wrote', 'kept'];
/** От сильного к слабому. У человека одна причина, самая сильная: так же решает feed_more(). */
export function rootsOf(f: Facts): Root[] {
  const out: Root[] = [], met = new Set<string>(), less = new Set(f.less.map((l) => l.person_id ?? l.topic_id!));
  const add = (r: Omit<Root, 'less'>) => { if (met.has(r.id)) return; met.add(r.id); out.push(less.has(r.id) ? { ...r, things: [], less: true } : r); };
  for (const why of OWN) for (const id of f[why]) add({ kind: 'person', id, why, things: f.picks.filter((p) => p.author === id && OWN.includes(p.why as Own)).map((p) => p.thing_id) });
  for (const id of f.topics) add({ kind: 'topic', id, why: 'topic', things: f.picks.filter((p) => p.why === 'topic' && p.topic_id === id).map((p) => p.thing_id) });
  // «Меньше такого» про чужого или про не свою тему: связи нет, но человек должен видеть и это.
  for (const l of f.less) add(l.person_id ? { kind: 'person', id: l.person_id, why: 'known', things: [] } : { kind: 'topic', id: l.topic_id!, why: 'topic', things: [] });
  return [...out.filter((r) => !r.less), ...out.filter((r) => r.less)];
}
