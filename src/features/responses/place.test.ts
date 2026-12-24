import { expect, it } from 'vitest';
import { findQuote, goodSpot, pieces, readSpot, refusal } from './place';

it('стих делится на строки, проза на предложения, места в тексте точные', () => {
  const poem = 'Снег идёт\n\n  и не смотрит\nСнег идёт', prose = `${'Она долго стояла у окна и считала машины. '.repeat(3)}Потом ушла! «Куда?» Никто не спросил`;
  expect(pieces(poem).map((p) => p.text)).toEqual(['Снег идёт', 'и не смотрит', 'Снег идёт']); expect(pieces(prose)).toHaveLength(6);
  for (const body of [poem, prose, 'а'.repeat(500), '...']) for (const p of pieces(body)) expect(body.slice(p.from, p.to)).toBe(p.text);
  expect(pieces(' \n ')).toEqual([]);
});
it('цитата находится рядом с прежним местом, а изменённая не находится', () => {
  const body = 'раз два раз два раз'; expect(findQuote(body, { from: 9, q: 'раз' })).toBe(8); expect(findQuote(body, { from: 99, q: 'раз' })).toBe(16); expect(findQuote(body, { from: 0, q: 'три' })).toBeNull();
});
it('непонятное место не роняет экран', () => {
  for (const a of [null, undefined, 5, 'x', [], {}, { file: 1, t: 2 }, { file: 'f' }, { file: 'f', t: '2' }, { q: '' }]) expect(readSpot(a as never)).toBeNull();
  expect(readSpot({ file: 'f', t: 12 })).toEqual({ file: 'f', t: 12 });
});
it('правила те же, что на сервере', () => {
  const files = [{ id: 'i', kind: 'image', seconds: null }, { id: 's', kind: 'audio', seconds: 30 }], thing = { ear: null, hope: 'any', body: 'Снег' }, weak = { tone: 'weak', anchor: null };
  for (const a of [{ file: 'i', x: 0, y: 1, r: 0.2 }, { file: 's', t: 3, to: 9 }, { from: 0, q: 'Снег' }]) expect(goodSpot(a, 'Снег', files), JSON.stringify(a)).toBe(true);
  for (const a of [{ file: 'i', t: 3 }, { file: 's', x: 0, y: 0 }, { file: 'i', x: 2, y: 0 }, { file: 's', t: 9, to: 3 }, { file: 's', t: 1, why: 'x' }, { from: 0, q: 'Дождь' }, {}]) expect(goodSpot(a, 'Снег', files), JSON.stringify(a)).toBe(false);
  expect(refusal(weak, thing, [])).toBe('need_place'); expect(refusal(weak, { ...thing, body: '' }, [])).toBeNull(); expect(refusal(weak, { ...thing, hope: 'hit' }, [])).toBe('echo_only_hit'); expect(refusal({ tone: null, anchor: null }, { ...thing, ear: 'share' }, [])).toBe('echo_closed');
});
