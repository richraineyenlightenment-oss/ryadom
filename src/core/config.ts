// Единственное место с именем и адресами. Имя придумали Микита и Матвей. На входе слово после C меняется: список в features/worlds/letters.ts.
export const APP = {
  name: 'project C',
  /** Коротко, для иконки и заголовков. */
  short: 'project C',
  scheme: 'projectc',
  /** Адрес миров по ссылке. Пустой, пока нет домена. */
  site: process.env.EXPO_PUBLIC_SITE ?? '',
  contact: process.env.EXPO_PUBLIC_CONTACT ?? '',
};
export const SUPABASE = { url: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '', key: process.env.EXPO_PUBLIC_SUPABASE_KEY ?? '' };
/** Нет адреса сервера, значит работаем на подставных данных. */
export const LOCAL = !SUPABASE.url || !SUPABASE.key;
/** Пока нет своей почты для писем, на настоящей базе входим по паролю. Появится почта: EXPO_PUBLIC_LOGIN=code. */
export const PASSWORD = !LOCAL && process.env.EXPO_PUBLIC_LOGIN !== 'code';
export const LIMITS = { today: 8, circle: 50, waveMinutes: 25, upload: 50 * 1024 * 1024 };
