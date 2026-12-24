import { create } from 'zustand';

/** Кто вошёл. ready: память прочитана, можно решать, что показывать. */
export const useSession = create<{ id: string | null; ready: boolean }>(() => ({ id: null, ready: false }));
export const useMe = () => useSession((s) => s.id);
