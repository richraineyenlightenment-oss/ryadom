import { expect, it } from 'vitest';
import { inTurn } from './turn';

it('в очереди сначала по одной вещи от каждого', () => { const x = (id: string) => ({ id, author_id: id[0] }); expect(inTurn(['a1', 'a2', 'a3', 'b1', 'c1', 'b2'].map(x)).map((y) => y.id)).toEqual(['a1', 'b1', 'c1', 'a2', 'b2', 'a3']); expect(inTurn([])).toEqual([]); });
