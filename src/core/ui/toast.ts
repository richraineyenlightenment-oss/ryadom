import { create } from 'zustand';

export const useToast = create<{ text: string | null; n: number }>(() => ({ text: null, n: 0 }));
let timer: ReturnType<typeof setTimeout>;
/** Короткая записка сверху. Не для важного: она исчезает. */
export function say(text: string) { useToast.setState((s) => ({ text, n: s.n + 1 })); clearTimeout(timer); timer = setTimeout(() => useToast.setState({ text: null }), 4600); }
