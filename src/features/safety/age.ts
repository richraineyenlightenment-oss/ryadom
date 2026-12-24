export const MIN_AGE = 16;
/** Настоящая прошедшая дата или null: 31 февраля и будущее не проходят. */
export function realDate(iso: string, now = new Date()): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso); if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.getFullYear() === Number(m[1]) && d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[3]) && d <= now && d.getFullYear() > 1900 ? d : null;
}
export const isOldEnough = (born: Date, now = new Date()) => new Date(born.getFullYear() + MIN_AGE, born.getMonth(), born.getDate()) <= now;
