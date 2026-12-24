import { expect, it } from 'vitest';
import { migrations } from './harness';

it('имена миграций: номер из 14 цифр, без повторов', () => {
  const all = migrations(), n = all.map((f) => /^(\d{14})_[a-z0-9_]+\.sql$/.exec(f)?.[1]);
  expect(n).not.toContain(undefined); expect(new Set(n).size).toBe(all.length);
});
