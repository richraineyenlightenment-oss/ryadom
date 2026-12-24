// Общие слова и списки безопасности. Причины жалобы и правила для решения одни и те же.
import { words } from '@/core/i18n';
import type { ReportReason } from '@/core/db/types';

export type Kind = 'thing' | 'person' | 'reply' | 'message' | 'circle' | 'meet' | 'beside' | 'credit' | 'step';
export type Action = 'keep' | 'warn' | 'hide' | 'pause' | 'close';
export const KINDS: Kind[] = ['thing', 'person', 'reply', 'message', 'circle', 'meet', 'beside', 'credit', 'step'];
/** Порядок как в правилах: сначала то, что бывает чаще. */
export const REASONS: ReportReason[] = ['stolen', 'abuse', 'nude', 'intimate', 'child', 'violence', 'place', 'spam', 'ai', 'harm', 'other'];
export const urgencyOf = (r: ReportReason) => (['child', 'intimate', 'place', 'harm'].includes(r) ? 1 : ['abuse', 'violence', 'nude'].includes(r) ? 2 : 3);
/** Прячем сразу, до решения человека. */
export const hidesAtOnce = (r: ReportReason) => ['child', 'intimate', 'place'].includes(r);
/** Такое в очереди не показываем, пока модератор сам не попросит. */
export const covered = (r: ReportReason) => ['child', 'intimate', 'nude', 'violence'].includes(r);
export const VERSION = '2026-12-24';

export const useReasons = words<Record<ReportReason, string>>({
  uk: { stolen: 'Це чужа робота або не вказано автора', abuse: 'Образи, погрози або цькування', nude: 'Нагота чи секс без позначки', intimate: 'Інтимне фото без згоди', child: 'Небезпека для дитини', violence: 'Насильство або заклик до нього', place: 'Може видати військових чи чиєсь місце', spam: 'Спам або шахрайство', ai: 'Приховано, що це зробив ШІ', harm: 'Людина може собі зашкодити', other: 'Інше' },
  ru: { stolen: 'Это чужая работа или не указан автор', abuse: 'Оскорбления, угрозы или травля', nude: 'Нагота или секс без пометки', intimate: 'Интимное фото без согласия', child: 'Опасность для ребёнка', violence: 'Насилие или призыв к нему', place: 'Может выдать военных или чьё-то место', spam: 'Спам или мошенничество', ai: 'Скрыто, что это сделал ИИ', harm: 'Человек может себе навредить', other: 'Другое' },
});
export const useKinds = words<Record<Kind, string>>({
  uk: { thing: 'Річ', person: 'Людина', reply: 'Відповідь', message: 'Повідомлення', circle: 'Коло', meet: 'Зустріч', beside: 'Поруч', credit: 'Титри', step: 'Крок шляху' },
  ru: { thing: 'Вещь', person: 'Человек', reply: 'Ответ', message: 'Сообщение', circle: 'Круг', meet: 'Встреча', beside: 'Рядом', credit: 'Титры', step: 'Шаг пути' },
});
export const day = (iso: string, lang: string) => new Date(iso).toLocaleDateString(lang, { day: 'numeric', month: 'long' });
