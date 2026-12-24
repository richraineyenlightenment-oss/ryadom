// Из чего состоит стиль движения. Новый стиль: один файл рядом с clay.tsx и одна строка в index.ts. Все места (буква, кнопка, раздел, вход и назад) берут его сами.
import type { ComponentType, ReactNode } from 'react';
import type { SharedValue } from 'react-native-reanimated';
import type { Ring } from '../clay';

/** Чем красить букву: ссылка на узор или цвет, и её контур. */
export interface Dye { paint: string; stroke: string; width: number }
/** Буква меняет облик. pairs: какая линия старой буквы становится какой линией новой, в точках клетки box; solid: тело, а не просвет. t идёт от 0 до 1 ровно. defs нужно вставить в свой Svg, без них узоры не видны. */
export interface LetterProps { pairs: { from: Ring; to: Ring; solid: boolean }[]; a: Dye; b: Dye; defs: ReactNode; t: SharedValue<number>; size: number; box: number; seed: number; dark: boolean }
/** Что вырастает из нажатой кнопки поверх разлома. grow: 0, вырос до 1, снова 0. */
export interface BurstProps { x: number; y: number; W: number; H: number; /** Первый раз: крупнее. */ first: boolean; grow: SharedValue<number>; back: string; rim: string }
/** Край окна, в котором открывается новое место. rag: линия окна, out: от 0 до 1. */
export interface EdgeProps { rag: SharedValue<string>; out: SharedValue<number>; W: number; H: number; /** Откуда растёт окно. */ x: number; y: number; color: string; seed: number }
/** Одна форма на пути раздела. at: к какому моменту он её принял. soft и rough: как расходятся точки и бугрится край по дороге к ней. */
export interface Key { at: number; ring: Ring; soft: number; rough: number }

export interface Motion {
  id: string; /** Сколько раз попадается за круг. */ often: number;
  /** Поз за одно движение, как в покадровой съёмке. 0: сплошной ход. */ poses: number;
  letter: { ms: number; /** Насколько приседает, 0…1. */ squash: number; Draw: ComponentType<LetterProps> };
  tear: { /** 1: края тянутся как тесто, 0: расходятся ровно. */ soft: 0 | 1; /** Толщина валика по краю, 0 без него. */ lip: number; /** Крошка в клетке 10 на 10. */ crumb: string; Burst?: ComponentType<BurstProps> };
  piece: { ms: number; /** Путь от кнопки до осколка full (40 точек). Первая форма с at: 0, последняя это full с at: 1. */ keys(w: number, h: number, full: Ring, i: number, seed: number): Key[]; /** Следы пальцев. */ dint: number; /** Пока летит, он объёмный и цвета разлома. */ solid: boolean; /** Поворот в полёте, градусы. */ spin: number };
  pass: { soft: number; rough: number; dint: number; /** Острота края: 0.5 течёт, 0 углы. */ round: number; /** Тень и зерно на том, что закрывает экран. */ solid: boolean; /** Чем закрыт экран: фоном темы или цветом разлома. */ through: 'back' | 'color'; /** Окно в начале и в конце, по 40 точек. */ hole(x: number, y: number, W: number, H: number, seed: number): [Ring, Ring]; Edge?: ComponentType<EdgeProps> };
}
