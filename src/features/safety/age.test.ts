import { expect, it } from 'vitest';
import { isOldEnough, realDate } from './age';

it('16 исполняется в сам день рождения, а не раньше', () => {
  const now = new Date(2026, 11, 24, 10); expect(isOldEnough(realDate('2010-12-24')!, now)).toBe(true); expect(isOldEnough(realDate('2010-12-25')!, now)).toBe(false);
});
it('несуществующих дат не бывает', () => { for (const x of ['2010-02-31', '2010-13-01', '1890-01-01', '2999-01-01', '10-1-1']) expect(realDate(x)).toBeNull(); expect(realDate('2008-02-29')).not.toBeNull(); });
