import { create } from 'zustand';

/** Высота того, что лежит над нижним краем поверх экранов (мини-плеер). Screen сам оставляет под это место. */
export const useDock = create<{ height: number }>(() => ({ height: 0 }));
