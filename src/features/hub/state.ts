import { create } from 'zustand';

/** Поворот меняет, по какой связи всё собрано. */
export const LENSES = ['theme', 'color', 'sound', 'author'] as const;
export type Lens = (typeof LENSES)[number];

/** Поворот: по какой связи сейчас собран мир. Карта. */
export const useHub = create<{ lens: Lens; /** null: закрыта. Иначе место, откуда выезжает C. */ map: { x: number; y: number } | null; /** Где сейчас палец, который ведут по карте. */ finger: { x: number; y: number } | null; /** Растёт, когда палец отпустили. */ drop: number; /** Растёт с каждым поворотом: все слова переодеваются сразу. */ kick: number }>(() => ({ lens: 'theme', map: null, finger: null, drop: 0, kick: 0 }));
