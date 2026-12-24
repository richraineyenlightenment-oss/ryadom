// Чем красится направление: цвет прохода сквозь букву и облики его слов.
import type { WayId } from '@/core/places';
import { SUITS, fits, type Suit } from '@/core/ui/alive/suits';

export const TINT: Record<WayId, string> = { see: '#2f7bff', listen: '#ffc21a', make: '#ff6a45', together: '#ff7fb6', center: '#c9ff1f' };
const made = new Map<string, { suits: Suit[]; names: string[] }>();
/** Облики, в которых это слово можно набрать целиком. names: у «Слушать» это жанр, по нему настроены струны. */
export function dressing(id: WayId, text: string) { const key = id + text, had = made.get(key); if (had) return had; const list = (Object.entries(SUITS[id]) as [string, Suit][]).filter(([, s]) => fits(text, s)), out = { suits: list.map((x) => x[1]), names: list.map((x) => x[0]) }; made.set(key, out); return out; }
export const suitsOf = (id: WayId, text = '') => dressing(id, text).suits;
export const upper = (s: string) => s.toLocaleUpperCase('uk').replace(/[’ʼ']/g, '');
/** Длинное имя раздела ложится в две строки, поровну. */
export function lines(name: string): string[] {
  const w = upper(name).split(' '); if (w.length < 2) return w;
  const cut = w.slice(1).map((_, i) => i + 1).sort((a, b) => Math.abs(w.slice(0, a).join(' ').length - w.slice(a).join(' ').length) - Math.abs(w.slice(0, b).join(' ').length - w.slice(b).join(' ').length))[0];
  return [w.slice(0, cut).join(' '), w.slice(cut).join(' ')];
}
