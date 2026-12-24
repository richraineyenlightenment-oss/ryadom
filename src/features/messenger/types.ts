import type { Row } from '@/core/db/types';

export type Message = Row<'messages'>;
export interface Attached { path: string; name: string; type?: string; bytes?: number; width?: number; height?: number; seconds?: number }
/** Место: точка в долях или секунда. file — файл вещи, message — файл, присланный в разговоре. */
export type Place = ({ file: string; message?: undefined } | { message: string; file?: undefined }) & ({ x: number; y: number; t?: undefined } | { t: number; x?: undefined; y?: undefined });
export interface TalkRow {
  id: string; kind: 'direct' | 'circle'; state: 'asked' | 'open' | 'closed'; thing_id: string | null; created_by: string | null; last_at: string; other_id: string | null; accepted: boolean;
  last: { id: string; author_id: string; kind: Message['kind']; body: string; gone: boolean; at: string; marked: boolean } | null; fresh: boolean;
}
declare module '@/core/db/types' { interface Rpcs { my_talks: { args: Record<string, never>; result: TalkRow[] } } }

export const attached = (m: Pick<Message, 'file'>) => m.file as unknown as Attached | null;
export function placeOf(m: Pick<Message, 'anchor'>): Place | null {
  const a = m.anchor as Record<string, unknown> | null; if (!a || typeof (a.file ?? a.message) !== 'string') return null;
  const part = (v: unknown) => typeof v === 'number' && v >= 0 && v <= 1;
  return (typeof a.t === 'number' && a.t >= 0) || (part(a.x) && part(a.y)) ? (a as unknown as Place) : null;
}
export const samePlace = (a: Place, b: { file?: string; message?: string }) => (a.file ?? a.message) === (b.file ?? b.message);
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const weight = (b: number) => (b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`);
