// Дизайн круга складывается из следов участников. Чистые функции: одинаковый ответ у всех, хранить нечего.
import { PLAIN, type World } from '@/core/design/worlds';

export type Piece = 'color' | 'font' | 'tex' | 'motif' | 'shape' | 'move';
/** Порядок важен: сильнейший в круге первым отдаёт цвет, следующий буквы. */
const PIECES: Piece[] = ['color', 'font', 'tex', 'motif', 'shape', 'move'];
export interface Blend { world: World; from: Partial<Record<Piece, string>> }
interface Input {
  /** Участники по времени прихода. */
  members: string[];
  worlds: Record<string, World>;
  marks: { owner_id: string; from_id: string; part: string }[];
  /** Авторы вещей на полке, по одному на вещь. */
  shelf: string[];
}

/**
 * Каждый кусок отдаёт тот, чей след внутри круга носят чаще. Полка весит меньше, при равенстве решает, кто пришёл раньше.
 * Пока есть кто-то, кто ещё ничего не отдал, второй раз подряд никого не берём: круг не должен стать миром одного человека.
 */
export function blend({ members, worlds, marks, shelf }: Input): Blend {
  const inside = members.filter((id) => worlds[id]), set = new Set(inside);
  if (!inside.length) return { world: { ...PLAIN }, from: {} };
  const worn = marks.filter((m) => set.has(m.owner_id) && set.has(m.from_id));
  const from: Blend['from'] = {}; let free = [...inside];
  for (const piece of PIECES) {
    // Полка не должна перевесить следы, сколько бы вещей ни принёс один человек.
    const score = (id: string) => worn.filter((m) => m.from_id === id && m.part === piece).length * 3 + worn.filter((m) => m.from_id === id).length + Math.min(3, shelf.filter((a) => a === id).length) * 0.3;
    if (!free.length) free = [...inside];
    const best = free.reduce((a, b) => (score(b) > score(a) ? b : a));
    from[piece] = best; free = free.filter((id) => id !== best);
  }
  const w = (piece: Piece) => worlds[from[piece]!];
  return { from, world: { ...PLAIN, a: w('color').a, b: w('tex').b, edge: w('color').edge, fx: w('color').fx, font: w('font').font, tex: w('tex').tex, motif: w('motif').motif, shape: w('shape').shape, move: w('move').move } };
}
