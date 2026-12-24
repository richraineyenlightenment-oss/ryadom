// Поворот: одни и те же вещи собираются по теме, цвету, звуку или автору.
import { useRows } from '@/core/data/query';
import { useLang, type Lang } from '@/core/i18n';
import { hsl } from '@/core/design/air';
import { toWorld } from '@/core/design/worlds';
import { canSpell, type Thing } from '@/core/ui';
import type { Lens } from '@/features/hub/state';
import { useTopics } from './use';

const HUE: Record<Lang, [until: number, name: string][]> = { ru: [[18, 'ОГОНЬ'], [70, 'ЯНТАРЬ'], [165, 'ТРАВА'], [250, 'ЛЁД'], [345, 'МАЛИНА'], [361, 'ОГОНЬ']], uk: [[18, 'ВОГОНЬ'], [70, 'БУРШТИН'], [165, 'ТРАВА'], [250, 'ЛІД'], [345, 'МАЛИНА'], [361, 'ВОГОНЬ']] };
const PLAIN = { ru: ['УГОЛЬ', 'ЗВУК', 'ТИШИНА', 'РАЗНОЕ'], uk: ['ВУГІЛЛЯ', 'ЗВУК', 'ТИША', 'РІЗНЕ'] } as const;
/** По какому слову вещь связана с другими сейчас. */
export function useLink(things: Thing[], lens: Lens) {
  const lang = useLang((s) => s.lang), topics = useTopics(), on = useRows('thing_topics', { where: { thing_id: { in: things.map((t) => t.id) } } }, { enabled: things.length > 0 }).data ?? [], ids = [...new Set(things.map((t) => t.author_id))], who = useRows('profiles', { where: { id: { in: ids } } }, { enabled: ids.length > 0 }).data ?? [], worlds = useRows('worlds', { where: { id: { in: ids } } }, { enabled: ids.length > 0 }).data ?? [];
  const [coal, sound, hush, other] = PLAIN[lang], fit = (s: string) => { const w = s.toLocaleUpperCase('uk').replace(/[’ʼ']/g, '').split(' ').sort((a, b) => b.length - a.length)[0] ?? ''; return w.length > 1 && canSpell(w) ? w.slice(0, 12) : other; };
  return (t: Thing): string => {
    if (lens === 'sound') return t.kind === 'sound' ? sound : hush;
    if (lens === 'author') return fit(who.find((p) => p.id === t.author_id)?.name ?? other);
    if (lens === 'color') { const [h, s] = hsl(toWorld(worlds.find((w) => w.id === t.author_id)).a); return s < 0.12 ? coal : HUE[lang].find(([to]) => h < to)![1]; }
    const id = on.find((o) => o.thing_id === t.id)?.topic_id; return id ? fit(topics.name(id)) : other;
  };
}
/** Слово в строки по три-четыре буквы: каждая остаётся большой. */
export function chop(word: string): string[] { const n = Math.max(1, Math.ceil(word.length / 4)), size = Math.ceil(word.length / n); return Array.from({ length: n }, (_, i) => word.slice(i * size, (i + 1) * size)).filter(Boolean); }
