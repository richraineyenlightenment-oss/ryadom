// Повторы: та же вещь того же автора продолжает прежний счёт. Повторяет link_root() из миграции ленты.
import type { LocalLook, LocalTools } from '@/core/db/local';
import type { Row } from '@/core/db/types';

interface Print { kind: string; print: string; seconds: number | null }
const bits = (hex: string) => [...hex].reduce((n, c) => { for (let v = parseInt(c, 16); v; v >>= 1) n += v & 1; return n; }, 0);
const xor = (a: string, b: string) => [...a].map((c, i) => (parseInt(c, 16) ^ parseInt(b[i], 16)).toString(16)).join('');

export function samePrint(a: Print, b: Print, near = 5): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'audio' && Math.abs(a.seconds! - b.seconds!) > 0.3) return false;
  if (a.print === b.print) return true;
  if (a.kind === 'image') return bits(xor(a.print, b.print)) <= near;
  if (a.kind !== 'audio') return false;
  const x = a.print.split(',').map(Number), y = b.print.split(',').map(Number);
  return x.length === y.length && x.reduce((s, v, i) => s + Math.abs(v - y[i]), 0) / x.length <= near / 2.5;
}
const rank = (f: Row<'thing_files'>) => (f.kind === 'audio' ? 0 : f.kind === 'image' ? 1 : 2);
/** Отпечаток главного файла: звук важнее картинки, картинка важнее слов. null: сравнивать нечего. */
export function printOfThing(thing: Row<'things'>, files: Row<'thing_files'>[]): Print | null {
  const f = [...files].sort((a, b) => rank(a) - rank(b) || a.sort - b.sort || (a.id < b.id ? -1 : 1))[0], meta = (f?.meta ?? {}) as { print?: string; wave?: number[] };
  // Без сервера слова сравниваем как есть, в базе лежит их md5: сам текст там не повторяется.
  if (!f) { const words = thing.body.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''); return words.length >= 40 ? { kind: 'text', print: words, seconds: null } : null; }
  if (f.kind === 'image') { const ok = /^[0-9a-f]{16}$/.test(meta.print ?? '') && bits(meta.print!) >= 8 && bits(meta.print!) <= 56; return ok ? { kind: 'image', print: meta.print!, seconds: null } : null; }
  if (f.kind === 'audio') return f.seconds && Array.isArray(meta.wave) && meta.wave.length >= 8 ? { kind: 'audio', print: meta.wave.join(','), seconds: f.seconds } : null;
  return (f.bytes ?? 0) >= 50_000 ? { kind: 'bytes', print: `${f.kind}:${f.bytes}`, seconds: null } : null;
}

export const rootOf = (rows: LocalLook['rows'], thing: string) => rows('feed_roots').find((r) => r.thing_id === thing)?.root ?? thing;
export async function linkRoot(thing: Row<'things'>, { db, rows }: LocalTools) {
  const files = (id: string) => rows('thing_files').filter((f) => f.thing_id === id), p = printOfThing(thing, files(thing.id)); if (!p) return;
  const old = rows('things').filter((t) => t.author_id === thing.author_id && t.id !== thing.id && t.state === 'live').find((t) => { const q = printOfThing(t, files(t.id)); return q && samePrint(q, p); }); if (!old) return;
  await db.put('feed_roots', { thing_id: thing.id, root: rootOf(rows, old.id) }); await db.update('things', { id: thing.id }, { stage: old.stage });
}
