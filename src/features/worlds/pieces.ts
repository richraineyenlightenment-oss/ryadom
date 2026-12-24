import { PARTS, type Part } from '@/core/design/worlds';

/** Пятно и весь фон заменяют друг друга, порядок всегда один. */
export const flip = (now: readonly Part[], p: Part): Part[] => { const twin = p === 'spot' ? 'back' : p === 'back' ? 'spot' : null; return PARTS.filter((q) => (q === p ? !now.includes(p) : now.includes(q) && (q !== twin || now.includes(p)))); };
