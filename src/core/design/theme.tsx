// Как сейчас выглядит экран: вид (skin) + взятые следы + мир того, на кого смотришь.
// Кто заражает и как красиво это течёт, решает направление «Миры». Здесь только расчёт и доступ.
import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useReducedMotion } from 'react-native-reanimated';
import { create } from 'zustand';
import { keep } from '../store';
import { SKINS, type Skin, type SkinId } from './tokens';
import { FACES, PLAIN, inkOn, mix, type Texture, type World } from './worlds';

/** 0 сетка, 0.5 лента, 1 мир автора. */
export type Level = 0 | 0.5 | 1;
export type Marks = Partial<Record<'color' | 'font' | 'tex' | 'shape', World>>;
interface Mood { skin: SkinId; immune: boolean; /** Меньше движения: выбор человека, вдобавок к настройке телефона. */ calm: boolean; /** Показывать подсказки. */ tips: boolean; marks: Marks; world: World | null; level: Level; setSkin(s: SkinId): void; setImmune(v: boolean): void; setCalm(v: boolean): void; setTips(v: boolean): void; setMarks(m: Marks): void; infect(w: World | null, level: Level): void }

export const useMood = create<Mood>()(keep('mood', (set) => ({
  skin: 'print', immune: false, calm: false, tips: true, marks: {}, world: null, level: 0,
  setSkin: (skin) => set({ skin }), setImmune: (immune) => set({ immune }), setCalm: (calm) => set({ calm }), setTips: (tips) => set({ tips }), setMarks: (marks) => set({ marks }),
  infect: (world, level) => set({ world: level ? world : null, level: world ? level : 0 }),
}), (s) => ({ skin: s.skin, immune: s.immune, calm: s.calm, tips: s.tips, marks: s.marks })));

export interface Theme extends Skin { gel: string; onGel: string; wa: string; wb: string; tex: Texture; face: { family: string; size: number }; level: Level; calm: boolean }

export function paint(skin: Skin, marks: Marks, world: World | null, level: Level, calm = false): Theme {
  const w = level ? world : null, own = marks.color, gel = w?.a ?? own?.a ?? PLAIN.a, t = level * (skin.dark ? 0.26 : 0.3);
  const face = FACES[(w ?? marks.font ?? PLAIN).font];
  return {
    ...skin, calm, level, gel, onGel: inkOn(gel), wa: w?.a ?? gel, wb: w?.b ?? own?.b ?? PLAIN.b, tex: (w ?? marks.tex)?.tex ?? 'none', face: { family: face.family, size: face.size },
    panel: w ? (skin.panel.map((c) => mix(c, w.a, t) + c.slice(7)) as Theme['panel']) : skin.panel,
    bar: w ? mix(skin.bar, w.a, 0.34 * Math.min(1, level * 1.4)) : own ? mix(skin.bar, gel, 0.16) : skin.bar,
    radius: level === 1 && w ? w.shape : (marks.shape?.shape ?? skin.radius),
  };
}

const Ctx = createContext<Theme>(paint(SKINS.print, {}, null, 0));
export function ThemeProvider({ children }: { children: ReactNode }) {
  const { skin, immune, marks, world, level, calm: still } = useMood(), calm = !!useReducedMotion() || still;
  // Иммунитет бережёт ленту. Открытый целиком чужой мир остаётся чужим: туда человек пришёл сам.
  const shown: Level = (immune || calm) && level < 1 ? 0 : level;
  const theme = useMemo(() => paint(SKINS[skin], marks, world, shown, calm), [skin, marks, world, shown, calm]);
  return <Ctx.Provider value={theme}>{children}</Ctx.Provider>;
}
export const useTheme = () => useContext(Ctx);

/** Экран, который заражает: пока он на виду, приложение берёт этот мир. */
export function useInfect(world: World | null | undefined, level: Level, active = true) {
  const infect = useMood((s) => s.infect);
  useEffect(() => { if (!active || !world) return; infect(world, level); return () => infect(null, 0); }, [world, level, active, infect]);
}
/** Кусок интерфейса в чужом мире, не меняя остального экрана: приглашение, карточка, превью. */
export function InWorld({ world, level = 1, children }: { world: World; level?: Level; children: ReactNode }) {
  const base = useTheme(), theme = useMemo(() => paint(SKINS[base.id], {}, world, level, base.calm), [base.id, base.calm, world, level]);
  return <Ctx.Provider value={theme}>{children}</Ctx.Provider>;
}
