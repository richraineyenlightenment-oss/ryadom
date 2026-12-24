import { LENSES, useHub } from './state';

/** Поворот двумя пальцами или кнопкой: следующая связь. */
export const twist = (by = 1) => useHub.setState((s) => ({ kick: s.kick + 1, lens: LENSES[(LENSES.indexOf(s.lens) + by + LENSES.length) % LENSES.length] }));
