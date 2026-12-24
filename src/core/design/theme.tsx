// Как сейчас выглядит экран: вид (skin) + взятые следы + мир того, на кого смотришь.
// Кто заражает и как красиво это течёт, решает направление «Миры». Здесь только расчёт и доступ.
import { useIsFocused } from 'expo-router';
import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { create } from 'zustand';
import { keep } from '../store';
import { SKINS, type Skin, type SkinId } from './tokens';
import { FACES, PLAIN, inkOn, mix, reachOf, type Part, type Texture, type World } from './worlds';

/** 0 сетка, 0.5 лента, 1 мир автора. */
export type Level = 0 | 0.5 | 1;
/** Насколько громко чужой мир звучит у меня в ленте. Решает смотрящий, один раз для всех авторов. В открытом мире громкость всегда полная. */
export type Loud = 'off' | 'quiet' | 'full';
export const WILL: Record<Loud, number> = { off: 0, quiet: 0.35, full: 1 };
export type Marks = Partial<Record<'color' | 'font' | 'tex' | 'shape', World>>;
/** auto: как в телефоне. */
export type SkinPick = SkinId | 'auto';
/** Сохранённое раньше: печать и бумага были светлыми, лак тёмным. */
const OLD: Record<string, SkinPick> = { print: 'white', paper: 'white', lack: 'black' };
export const pickSkin = (v: string): SkinPick => (v === 'auto' || v in SKINS ? (v as SkinPick) : (OLD[v] ?? 'black'));
interface Mood { skin: SkinPick; loud: Loud; /** То же, что loud: 'off'. */ immune: boolean; /** Меньше движения: выбор человека, вдобавок к настройке телефона. */ calm: boolean; /** Показывать подсказки. */ tips: boolean; marks: Marks; world: World | null; level: Level; setSkin(s: SkinPick): void; setLoud(v: Loud): void; setImmune(v: boolean): void; setCalm(v: boolean): void; setTips(v: boolean): void; setMarks(m: Marks): void; infect(w: World | null, level: Level): void }

export const useMood = create<Mood>()(keep('mood', (set) => ({
  skin: 'black', loud: 'full', immune: false, calm: false, tips: true, marks: {}, world: null, level: 0,
  setSkin: (skin) => set({ skin }), setLoud: (loud) => set({ loud, immune: loud === 'off' }), setImmune: (immune) => set({ immune, loud: immune ? 'off' : 'full' }), setCalm: (calm) => set({ calm }), setTips: (tips) => set({ tips }), setMarks: (marks) => set({ marks }),
  infect: (world, level) => set({ world: level ? world : null, level: world ? level : 0 }),
}), (s) => ({ skin: s.skin, loud: s.loud, immune: s.immune, calm: s.calm, tips: s.tips, marks: s.marks })));

export interface Theme extends Skin { /** Глянец остался только на входе. Всё остальное плоское. */ gloss: boolean; gel: string; onGel: string; /** Скругление главной кнопки. */ gelRadius: number; /** Кнопка «плюс» на нижней панели. */ plus: string; onPlus: string; /** Остальные кнопки в чужом мире, null: обычные. */ keys: { back: string; ink: string; line: string; radius: number } | null; /** Какие куски сейчас чужие. */ parts: ReadonlySet<Part>; wa: string; wb: string; tex: Texture; face: { family: string; size: number }; level: Level; calm: boolean; /** Громкость чужого мира от 0 до 1: расстояние и желание смотрящего. Ни число вещей, ни известность автора сюда не входят. */ loud: number }

export function paint(skin: Skin, marks: Marks, world: World | null, level: Level, calm = false, will = 1, gloss = false): Theme {
  const loud = !world ? 0 : level === 1 ? 1 : level * 1.7 * will, w = loud ? world : null, own = marks.color;
  // Каждый кусок экрана берёт чужой дизайн отдельно. Что не выбрано автором, остаётся как у смотрящего.
  const parts = reachOf(w ?? PLAIN, w ? level : 0, will), has = (p: Part) => (w && parts.has(p) ? w : null), base = own?.a ?? (gloss ? PLAIN.a : skin.chip), gel = has('gel')?.a ?? base, plus = has('bar')?.a ?? base, card = has('card'), bar = has('bar'), key = has('keys');
  const face = FACES[(has('title') ?? marks.font ?? PLAIN).font], back = key && mix(key.b, skin.dark ? '#0b0e14' : '#ffffff', 0.7);
  return {
    ...skin, gloss, calm, level: w ? level : 0, loud, gel, onGel: inkOn(gel), gelRadius: Math.min(26, has('gel')?.shape ?? (gloss ? 26 : 12)), plus, onPlus: inkOn(plus), parts, keys: key && back ? { back, ink: inkOn(back), line: mix(key.edge, inkOn(back), 0.25), radius: Math.min(26, key.shape) } : null, wa: w?.a ?? gel, wb: w?.b ?? own?.b ?? PLAIN.b, tex: (card ?? marks.tex)?.tex ?? 'none', face: { family: face.family, size: face.size },
    panel: card ? (skin.panel.map((c) => mix(c, card.a, skin.dark ? 0.26 : 0.3) + c.slice(7)) as Theme['panel']) : skin.panel, edge: card ? `${skin.edge}, 0 0 0 2.5px ${card.edge}` : skin.edge,
    bar: bar ? mix(skin.bar, bar.a, 0.34) : own ? mix(skin.bar, gel, 0.16) : skin.bar,
    radius: card ? card.shape : (marks.shape?.shape ?? skin.radius),
  };
}

const Ctx = createContext<Theme>(paint(SKINS.black, {}, null, 0));
export function ThemeProvider({ children }: { children: ReactNode }) {
  const { skin: saved, loud, immune, marks, world, level, calm: still } = useMood(), phone = useColorScheme(), pick = pickSkin(saved), skin: SkinId = pick === 'auto' ? (phone === 'light' ? 'white' : 'black') : pick, calm = !!useReducedMotion() || still, will = immune ? 0 : WILL[loud];
  // Громкость бережёт ленту. Открытый целиком чужой мир остаётся чужим: туда человек пришёл сам. Без движения мир тоже виден, просто стоит.
  const theme = useMemo(() => paint(SKINS[skin], marks, world, level, calm, will), [skin, marks, world, level, calm, will]);
  return <Ctx.Provider value={theme}>{children}</Ctx.Provider>;
}
export const useTheme = () => useContext(Ctx);

/** Кусок приложения всегда в одной теме, например вход. */
export function InSkin({ skin, children }: { skin: SkinId; children: ReactNode }) { const { calm } = useTheme(), theme = useMemo(() => paint(SKINS[skin], {}, null, 0, calm, 1, true), [skin, calm]); return <Ctx.Provider value={theme}>{children}</Ctx.Provider>; }

/** Экран, который заражает: пока он на виду, приложение берёт этот мир. */
export function useInfect(world: World | null | undefined, level: Level, active = true) {
  const infect = useMood((s) => s.infect), on = useIsFocused() && active && !!world, lost = useMood((s) => on && (s.world !== world || s.level !== level));
  // Экран под другим экраном остаётся в памяти, поэтому мир снимается с потерей фокуса и надевается снова при возврате.
  useEffect(() => { if (lost && world) infect(world, level); }, [lost, world, level, infect]);
  useEffect(() => { if (on) return () => { if (useMood.getState().world === world) infect(null, 0); }; }, [on, world, infect]);
}
/** Кусок интерфейса в чужом мире, не меняя остального экрана: приглашение, карточка, превью. mine: с поправкой на то, что выбрал смотрящий, как в ленте. */
export function InWorld({ world, level = 1, mine, children }: { world: World; level?: Level; mine?: boolean; children: ReactNode }) {
  const base = useTheme(), marks = useMood((s) => s.marks), will = useMood((s) => (mine ? (s.immune ? 0 : WILL[s.loud]) : 1)), theme = useMemo(() => paint(SKINS[base.id], mine ? marks : {}, world, level, base.calm, will), [base.id, base.calm, mine, marks, world, level, will]);
  return <Ctx.Provider value={theme}>{children}</Ctx.Provider>;
}
