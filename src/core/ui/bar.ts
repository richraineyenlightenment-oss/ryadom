import { useLang } from '../i18n';

type Lens = 'theme' | 'color' | 'sound' | 'author';
/** Панель живёт в основе, а карту и поворот рисует направление «Хаб»: оно подставляет сюда своё при запуске. */
export const bar = { useLens: (): Lens => { useLang(); return 'theme'; }, turn: () => {}, map: () => {} };
