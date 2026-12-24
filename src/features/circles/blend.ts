// Дизайн круга складывается из миров участников по очереди. Чистые функции: одинаковый ответ у всех, хранить нечего.
import { PLAIN, type World } from '@/core/design/worlds';

export type Piece = 'color' | 'font' | 'tex' | 'motif' | 'shape' | 'move';
const PIECES: Piece[] = ['color', 'font', 'tex', 'motif', 'shape', 'move'];
export interface Blend { world: World; from: Partial<Record<Piece, string>> }

/** Номер дня, одинаковый у всех. Сдвиг на четыре часа, чтобы вид менялся рано утром, а не посреди вечера. */
export const turnOfDay = (now = Date.now()) => Math.floor((now - 4 * 3_600_000) / 86_400_000);

/**
 * Каждый кусок отдаёт следующий по очереди, а сама очередь каждый день сдвигается на одного человека.
 * Чей след носят чаще и кто сколько вещей принёс, не считается нарочно: круг не выбирает главного.
 * members: участники по времени прихода.
 */
export function blend(members: string[], worlds: Record<string, World>, turn: number): Blend {
  const inside = members.filter((id) => worlds[id]);
  if (!inside.length) return { world: { ...PLAIN }, from: {} };
  const from = Object.fromEntries(PIECES.map((piece, i) => [piece, inside[(turn + i) % inside.length]])) as Record<Piece, string>, w = (piece: Piece) => worlds[from[piece]];
  return { from, world: { ...PLAIN, a: w('color').a, b: w('tex').b, edge: w('color').edge, fx: w('color').fx, font: w('font').font, tex: w('tex').tex, motif: w('motif').motif, shape: w('shape').shape, move: w('move').move } };
}
