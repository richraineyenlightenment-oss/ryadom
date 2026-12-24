import { create } from 'zustand';
import type { Lens } from './Field';

/** Поворот: по какой связи сейчас собран мир. Карта: открыта ли. */
export const useHub = create<{ lens: Lens; map: boolean; /** Растёт с каждым поворотом: все слова переодеваются сразу. */ kick: number }>(() => ({ lens: 'theme', map: false, kick: 0 }));
