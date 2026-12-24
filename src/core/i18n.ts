import { getLocales } from 'expo-localization';
import { create } from 'zustand';
import { keep } from './store';

export type Lang = 'uk' | 'ru';
export const LANGS: Record<Lang, string> = { uk: 'Українська', ru: 'Русский' };
const phone = (): Lang => (getLocales()[0]?.languageCode === 'ru' ? 'ru' : 'uk');
export const useLang = create<{ lang: Lang; setLang(l: Lang): void }>()(keep('lang', (set) => ({ lang: phone(), setLang: (lang) => set({ lang }) })));

/**
 * Слова направления. Украинский задаёт набор ключей, русский обязан его повторить.
 *   const useT = words({ uk: { hi: 'Привіт', n: (n: number) => `${n} з 8` }, ru: { ... } });
 *   const t = useT(); t.hi
 */
export function words<T extends Record<string, string | ((...a: any[]) => string)>>(dict: { uk: T; ru: { [K in keyof T]: T[K] extends string ? string : T[K] } }) {
  const use = () => dict[useLang((s) => s.lang)] as T;
  use.now = () => dict[useLang.getState().lang] as T;
  return use;
}
/** 1 річ, 2 речі, 5 речей. Правила у двух языков одинаковые. */
export const plural = (n: number, one: string, few: string, many: string) => { const a = Math.abs(n) % 100, b = a % 10; return `${n} ${a > 10 && a < 20 ? many : b === 1 ? one : b > 1 && b < 5 ? few : many}`; };
export const pickLang = <T extends { name_uk: string; name_ru: string }>(row: T, lang: Lang) => (lang === 'ru' ? row.name_ru : row.name_uk);

const tAgo = words({ uk: { now: 'щойно', min: 'хв', h: 'год' }, ru: { now: 'только что', min: 'мин', h: 'ч' } });
/** «5 мин», «3 ч», дальше дата. */
export function ago(iso: string) {
  const t = tAgo.now(), m = Math.floor((Date.now() - Date.parse(iso)) / 60000);
  return m < 1 ? t.now : m < 60 ? `${m} ${t.min}` : m < 1440 ? `${Math.floor(m / 60)} ${t.h}` : new Date(iso).toLocaleDateString(useLang.getState().lang, { day: 'numeric', month: 'short' });
}
export const useErrors = words({
  uk: { offline: 'Немає звʼязку. Спробуй ще раз трохи згодом', signed_out: 'Спочатку потрібно увійти', not_member: 'Це відкриється, коли твою річ приймуть', forbidden: 'Це недоступно', no_thing: 'Цієї речі вже немає', own_thing: 'Це твоя річ', too_many_hooks: 'Двадцять «Зачепило» на добу. Завтра можна далі', tell_how: 'Розкажи трохи більше, як вона зʼявилась', need_consent: 'Потрібна згода з правилами та вік', bad_code: 'Код не підійшов', bad_password: 'Пошта або пароль не підійшли', has_account: 'Ця пошта вже має вхід. Обери «Уже є вхід»', weak_password: 'Пароль закороткий або надто простий', slow_down: 'Забагато спроб. Спробуй за кілька хвилин', too_big: 'Файл завеликий', too_many_today: 'Сьогодні вже три речі. Ця почекає в чернетках до завтра', need_code: 'Потрібен новий код із листа', too_many: 'Забагато за один день. Продовжимо завтра', no_person: 'Ця людина зараз недоступна', no_crew: 'Цієї команди вже немає', crew_full: 'У команді вже дванадцять людей', asked_before: 'Цю людину нещодавно вже кликали. Ще раз можна за місяць', talks_closed: 'Ця людина поки не починає нових розмов', other_moderator: 'Це має вирішити другий із вас', need_words: 'Напиши кілька слів', bad_action: 'Тут це рішення не підходить', no_target: 'Цього вже немає', no_report: 'Цю скаргу вже розібрали', no_appeal: 'Оскаржити вже не можна', not_applied: 'На цю заявку вже відповіли', circle_full: 'У колі вже пʼятдесят людей. Скоро поруч відкриється друге', not_in_circle: 'Спочатку увійди в коло', echo_closed: 'Автор просто ділиться', echo_only_hit: 'Автор просить написати, що зачепило', need_place: 'Покажи, де саме', bad_place: 'Цього місця вже немає, обери ще раз', no_reply: 'Цього відгуку вже немає', too_long: 'Задовго, зроби коротше', refused: 'Ця людина вже відмовилась від підпису під цією річчю', authors_full: 'Під річчю вже двадцять імен', no_credit: 'Цього вже немає', path_full: 'У шляху вже тридцять кроків', other: 'Щось не вийшло. Спробуй ще раз' },
  ru: { offline: 'Нет связи. Попробуй ещё раз чуть позже', signed_out: 'Сначала нужно войти', not_member: 'Это откроется, когда твою вещь примут', forbidden: 'Это недоступно', no_thing: 'Этой вещи уже нет', own_thing: 'Это твоя вещь', too_many_hooks: 'Двадцать «Зацепило» в сутки. Завтра можно дальше', tell_how: 'Расскажи чуть больше, как она появилась', need_consent: 'Нужны согласие с правилами и возраст', bad_code: 'Код не подошёл', bad_password: 'Почта или пароль не подошли', has_account: 'У этой почты уже есть вход. Выбери «Уже есть вход»', weak_password: 'Пароль слишком короткий или простой', slow_down: 'Слишком много попыток. Попробуй через несколько минут', too_big: 'Файл слишком большой', too_many_today: 'Сегодня уже три вещи. Эта подождёт в черновиках до завтра', need_code: 'Нужен новый код из письма', too_many: 'Слишком много за один день. Продолжим завтра', no_person: 'Этот человек сейчас недоступен', no_crew: 'Этой команды уже нет', crew_full: 'В команде уже двенадцать человек', asked_before: 'Этого человека недавно уже звали. Снова можно через месяц', talks_closed: 'Этот человек пока не начинает новых разговоров', other_moderator: 'Это должен решить второй из вас', need_words: 'Напиши пару слов', bad_action: 'Здесь это решение не подходит', no_target: 'Этого уже нет', no_report: 'Эту жалобу уже разобрали', no_appeal: 'Обжаловать уже нельзя', not_applied: 'На эту заявку уже ответили', circle_full: 'В круге уже пятьдесят человек. Скоро рядом откроется второй', not_in_circle: 'Сначала войди в круг', echo_closed: 'Автор просто делится', echo_only_hit: 'Автор просит написать, что зацепило', need_place: 'Покажи, где именно', bad_place: 'Этого места уже нет, выбери ещё раз', no_reply: 'Этого отклика уже нет', too_long: 'Слишком длинно, сделай короче', refused: 'Этот человек уже отказался от подписи под этой вещью', authors_full: 'Под вещью уже двадцать имён', no_credit: 'Этого уже нет', path_full: 'В пути уже тридцать шагов', other: 'Что-то не вышло. Попробуй ещё раз' },
});
/** Ошибка словами. Неизвестный ключ не показываем человеку. */
export const errorText = (e: unknown) => { const t = useErrors.now() as Record<string, string>; return t[(e as { code?: string })?.code ?? ''] ?? t.other; };
