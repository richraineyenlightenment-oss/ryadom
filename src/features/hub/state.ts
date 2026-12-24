import { create } from 'zustand';

/** Поворот меняет, по какой связи всё собрано. */
export const LENSES = ['theme', 'color', 'sound', 'author'] as const;
export type Lens = (typeof LENSES)[number];

/** Поворот: по какой связи сейчас собран мир. Карта: открыта ли. */
export const useHub = create<{ lens: Lens; map: boolean; /** Растёт с каждым поворотом: все слова переодеваются сразу. */ kick: number }>(() => ({ lens: 'theme', map: false, kick: 0 }));
