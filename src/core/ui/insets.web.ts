// В браузере отступы под вырез даёт CSS, числом их не узнать. Приложение в браузере живёт внутри рамки, поэтому ноль.
const ZERO = { top: 0, bottom: 0, left: 0, right: 0 };
export const useInsets = () => ZERO;
