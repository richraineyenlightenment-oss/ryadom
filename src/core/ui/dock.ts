import { create } from 'zustand';

/** height: высота того, что лежит над нижним краем поверх экранов (мини-плеер). Screen сам оставляет под это место. under: под экранами стоит полоса (проводник), и нижний отступ телефона держит она. */
export const useDock = create<{ height: number; under: boolean }>(() => ({ height: 0, under: false }));
