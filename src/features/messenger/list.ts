// Чистые функции над списком сообщений. Список всегда от новых к старым.
import type { Message } from './types';

export const PAGE = 60;
const later = (a: Message, b: Message) => (a.created_at === b.created_at ? (a.id < b.id ? 1 : -1) : a.created_at < b.created_at ? 1 : -1);

/** Вставить или заменить строки по id. */
export function put(list: Message[], ...rows: Message[]): Message[] {
  const map = new Map(list.map((m) => [m.id, m])); rows.forEach((r) => map.set(r.id, { ...map.get(r.id), ...r }));
  return [...map.values()].sort(later);
}
/** Соединить память телефона с последней страницей сервера. just: что пришло вживую, пока страница летела. */
export function join(old: Message[], fresh: Message[], just: Message[] = [], page = PAGE): Message[] {
  const ids = new Set(fresh.map((m) => m.id)), end = fresh.at(-1);
  // Страница неполная, значит это весь разговор. Если с памятью нет общих строк, между ними дыра: старое не показываем, его догрузит прокрутка.
  const tail = fresh.length < page || !end || !old.some((m) => ids.has(m.id)) ? [] : old.filter((m) => !ids.has(m.id) && later(m, end) > 0);
  return put([...fresh, ...tail], ...just);
}
export type Item = { type: 'message'; id: string; message: Message; waiting?: { error?: string; tries: number } } | { type: 'day'; id: string; at: string };
/** Строки экрана: ждущие отправки внизу, перед первым сообщением дня его дата. */
export function lay(rows: Message[], waiting: { row: Message; error?: string; tries: number }[]): Item[] {
  const have = new Set(rows.map((m) => m.id)), out: Item[] = [], day = (iso: string) => new Date(iso).toDateString();
  for (const w of [...waiting].filter((x) => !have.has(x.row.id)).sort((a, b) => later(a.row, b.row))) out.push({ type: 'message', id: w.row.id, message: w.row, waiting: { error: w.error, tries: w.tries } });
  rows.forEach((m, i) => { out.push({ type: 'message', id: m.id, message: m }); if (!rows[i + 1] || day(rows[i + 1].created_at) !== day(m.created_at)) out.push({ type: 'day', id: `day-${day(m.created_at)}`, at: m.created_at }); });
  return out;
}
