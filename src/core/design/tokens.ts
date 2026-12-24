// Оболочка: воздух, стекло и предметы. Числа перенесены из демо «Рядом, живая».
export const FONT = { ui: 'ui', semi: 'ui_semi', bold: 'ui_bold', hand: 'hand', handBold: 'hand_bold', big: 'big' } as const;
export const SPACE = { xs: 4, s: 8, m: 12, l: 16, xl: 24 } as const;
export const SIZE = { tap: 46, button: 52, tabs: 74, icon: 24 } as const;
export const TEXT = { small: 14, body: 16, lead: 17, title: 22, huge: 46 } as const;
export const MARK = '#ff2b9d';
export const ACID = '#c9ff1f';

export type SkinId = 'print' | 'lack' | 'paper';
export interface Skin {
  id: SkinId; name: string; dark: boolean; ink: string; soft: string; panel: [string, string, string]; edge: string; chip: string; on: string; bar: string; radius: number; back: string; line: string; field: string; danger: string;
}
const LIGHT = { ink: '#06223d', soft: '#2c4d6d', line: '#06223d2e', field: '#ffffff', danger: '#b00031' };
export const SKINS: Record<SkinId, Skin> = {
  print: { id: 'print', name: 'Друк', dark: false, ...LIGHT, panel: ['#ffffffeb', '#ffffffc9', '#ffffffdb'], edge: 'inset 0 0 0 1px #ffffffb8, inset 0 2px 1px #ffffff, inset 0 -14px 22px -12px #ffffff, 0 16px 34px -10px #04264d75', chip: '#17130f', on: '#ffffff', bar: '#17130f', radius: 26, back: '#2f7fe0' },
  lack: { id: 'lack', name: 'Лак', dark: true, ink: '#f2f6ff', soft: '#a9bdd3', line: '#f2f6ff2e', field: '#141a23', danger: '#ff8aa5', panel: ['#2b323deb', '#0b0e14e6', '#141a23eb'], edge: 'inset 0 0 0 1px #19c8ff70, inset 0 1.5px 0 #ffffff80, inset 0 -18px 26px -18px #19c8ff66, 0 18px 34px -12px #000000', chip: '#c9ff1f', on: '#0b1200', bar: '#07090d', radius: 14, back: '#07090d' },
  paper: { id: 'paper', name: 'Папір', dark: false, ...LIGHT, ink: '#17130f', soft: '#4c4740', panel: ['#ffffff', '#ffffff', '#ffffff'], edge: '0 2px 3px #00000033, 0 14px 28px -6px #0000005c', chip: '#17130f', on: '#ffffff', bar: '#17130f', radius: 4, back: '#28c7ff' },
};
export const SHADOW = { thing: '0 20px 34px -12px #04264db3', small: '0 8px 18px -8px #000000aa' } as const;
/** Мягкая пружина для всего, что двигается. */
export const SPRING = { damping: 15, stiffness: 130, mass: 0.9 } as const;
