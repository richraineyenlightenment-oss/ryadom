// Оболочка: воздух, стекло и предметы. Числа перенесены из демо «Рядом, живая».
export const FONT = { ui: 'ui', semi: 'ui_semi', bold: 'ui_bold', hand: 'hand', handBold: 'hand_bold', big: 'big' } as const;
export const SPACE = { xs: 4, s: 8, m: 12, l: 16, xl: 24 } as const;
export const SIZE = { tap: 46, button: 52, tabs: 74, /** Прокрутка кончается за серединой плавающей панели, чтобы из-под неё ничего не торчало. */ under: 36, icon: 24 } as const;
export const TEXT = { small: 14, body: 16, lead: 17, title: 22, huge: 46 } as const;
export const MARK = '#ff2b9d';
export const ACID = '#c9ff1f';

export type SkinId = 'black' | 'white';
export interface Skin {
  id: SkinId; /** Какие плакаты подходят к теме. */ art: 'lack' | 'print'; dark: boolean; ink: string; soft: string; panel: [string, string, string]; edge: string; chip: string; on: string; bar: string; radius: number; back: string; line: string; field: string; danger: string;
}
/** Две темы: чёрная и белая. Цвет приносят люди и направления, сама оболочка его не навязывает. */
export const SKINS: Record<SkinId, Skin> = {
  black: { id: 'black', dark: true, ink: '#ffffff', soft: '#b4b4bb', panel: ['#18181b', '#141416', '#141416'], edge: 'inset 0 0 0 1px #ffffff24', chip: '#ffffff', on: '#0b0b0c', bar: '#000000', radius: 14, back: '#000000', line: '#ffffff2b', field: '#1c1c20', danger: '#ff8aa5', art: 'lack' },
  white: { id: 'white', dark: false, ink: '#0b0b0c', soft: '#4d4d55', panel: ['#ffffff', '#ffffff', '#ffffff'], edge: 'inset 0 0 0 1px #0b0b0c1f', chip: '#0b0b0c', on: '#ffffff', bar: '#ffffff', radius: 14, back: '#ffffff', line: '#0b0b0c26', field: '#f3f3f5', danger: '#b00031', art: 'print' },
};
export const SHADOW = { thing: '0 20px 34px -12px #04264db3', small: '0 8px 18px -8px #000000aa' } as const;
/** Мягкая пружина для всего, что двигается. */
export const SPRING = { damping: 15, stiffness: 130, mass: 0.9 } as const;
/** Обрезать то, что шире экрана. В вебе hidden всё равно сдвигается, когда браузер подводит к полю ввода, а clip нет. */
export const CLIP = (process.env.EXPO_OS === 'web' ? { overflow: 'clip' } : { overflow: 'hidden' }) as { overflow: 'hidden' };
export const CLIP_X = (process.env.EXPO_OS === 'web' ? { overflowX: 'clip' } : {}) as object;
