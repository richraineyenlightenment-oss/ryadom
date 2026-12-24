// Место отклика: точка или круг на картинке, секунда или отрезок звука, строки текста. Правила те же, что в миграции …_responses.sql.
import type { Json, Row } from '@/core/db/types';

export interface ImageSpot { file: string; x: number; y: number; /** Круг, доля ширины. Нет: просто точка. */ r?: number }
export interface SoundSpot { file: string; t: number; to?: number }
export interface TextSpot { /** Где стояла цитата, когда её выделили: подсказка, если строк с такими словами несколько. */ from: number; q: string }
export type Spot = ImageSpot | SoundSpot | TextSpot;
export const isImage = (s: Spot | null | undefined): s is ImageSpot => !!s && 'x' in s;
export const isSound = (s: Spot | null | undefined): s is SoundSpot => !!s && 't' in s;
export const isText = (s: Spot | null | undefined): s is TextSpot => !!s && 'q' in s;

export type Tone = 'hit' | 'weak';
export type Ear = 'answer' | 'read' | 'share';
export type Hope = 'any' | 'hit' | 'weak';
export const QUOTE = 400, R = { min: 0.1, max: 0.5, step: 0.05 } as const, PER_THING = 10, PER_DAY = 60;

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
/** Чужое и старое в anchor не роняет экран: непонятное место просто не показываем. */
export function readSpot(a: Json | null | undefined): Spot | null {
  if (!a || typeof a !== 'object' || Array.isArray(a)) return null;
  if (typeof a.q === 'string' && a.q) return { from: num(a.from) ? a.from : 0, q: a.q };
  if (typeof a.file !== 'string') return null;
  if (num(a.x) && num(a.y)) return { file: a.file, x: a.x, y: a.y, ...(num(a.r) ? { r: a.r } : {}) };
  if (num(a.t)) return { file: a.file, t: a.t, ...(num(a.to) ? { to: a.to } : {}) };
  return null;
}

export interface Piece { from: number; to: number; text: string }
/** Куски, которые можно выделить: строки, а длинная строка по предложениям. Пустые пропускаем. */
export function pieces(body: string, long = 120): Piece[] {
  const out: Piece[] = [], add = (from: number, raw: string) => { const lead = raw.length - raw.trimStart().length, text = raw.trim(); if (text) out.push({ from: from + lead, to: from + lead + text.length, text }); };
  let at = 0;
  for (const line of body.split('\n')) {
    if (line.length <= long) add(at, line);
    else { let from = at; for (const m of line.match(/[^.!?…]*[.!?…]+["»”)]*|[^.!?…]+$/g) ?? [line]) { add(from, m); from += m.length; } }
    at += line.length + 1;
  }
  return out;
}
/** Где цитата сейчас: ближайшее место к прежнему. null: автор эти строки изменил. */
export function findQuote(body: string, { from, q }: TextSpot): number | null {
  let best: number | null = null;
  for (let i = body.indexOf(q); i >= 0; i = body.indexOf(q, i + 1)) if (best === null || Math.abs(i - from) < Math.abs(best - from)) best = i;
  return best;
}

type File = Pick<Row<'thing_files'>, 'id' | 'kind' | 'seconds'>;
type About = Pick<Row<'things'>, 'ear' | 'hope' | 'body'>;
export function goodSpot(anchor: Json | null, body: string, files: File[]): boolean {
  const s = readSpot(anchor); if (!s || Object.keys(anchor as object).some((k) => !(k in s))) return false;
  if (isText(s)) return !!s.q.trim() && [...s.q].length <= QUOTE && body.includes(s.q);
  const f = files.find((x) => x.id === s.file), unit = (v: number) => v >= 0 && v <= 1; if (!f) return false;
  if (isImage(s)) return f.kind === 'image' && unit(s.x) && unit(s.y) && (s.r === undefined || (s.r >= 0.03 && s.r <= 0.5));
  const end = f.seconds === null ? 86_400 : f.seconds + 1;
  return f.kind === 'audio' && s.t >= 0 && s.t <= end && (s.to === undefined || (s.to > s.t && s.to <= end));
}
/** Есть ли в вещи на что показать. */
export const canPoint = (body: string, files: Pick<File, 'kind'>[]) => !!body.trim() || files.some((f) => f.kind === 'image' || f.kind === 'audio');
/** Почему отклик не уйдёт. null: всё хорошо. */
export function refusal(r: { tone: string | null; anchor: Json | null }, thing: About, files: File[]): 'echo_closed' | 'echo_only_hit' | 'bad_place' | 'need_place' | null {
  if (thing.ear === 'share') return 'echo_closed';
  if (r.tone === 'weak' && thing.hope === 'hit') return 'echo_only_hit';
  if (r.anchor !== null && !goodSpot(r.anchor, thing.body, files)) return 'bad_place';
  return r.tone === 'weak' && r.anchor === null && canPoint(thing.body, files) ? 'need_place' : null;
}
