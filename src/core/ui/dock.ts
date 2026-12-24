import { create } from 'zustand';

/** height: высота того, что лежит над нижним краем поверх экранов (мини-плеер). Screen сам оставляет под это место. under: под экранами стоит полоса (проводник), и нижний отступ телефона держит она. text: с этой высоты экрана начинается текст ленты, куски чужого мира держатся выше. card: где карточка этой вещи, thing: какая вещь, by: чья. */
export const useDock = create<{ height: number; under: boolean; text: number | null; card: { top: number; bottom: number } | null; thing: string | null; by: string | null }>(() => ({ height: 0, under: false, text: null, card: null, thing: null, by: null }));
