import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testDb } from './harness';

let t: Awaited<ReturnType<typeof testDb>>, anya: string, lev: string, fresh: string;
const APPLE = 'https://music.apple.com/ua/song/1650328610', add = "insert into songs (service, url, title) values ($1, $2, 'Time') returning id";
beforeAll(async () => { t = await testDb(); [anya, lev, fresh] = [await t.person('anya'), await t.person('lev'), await t.person('fresh', 'newcomer')]; }, 60_000);
afterAll(() => t.close());

describe('чужие песни', () => {
  it('видны всем вместе с хозяином, меняет только хозяин', async () => {
    const [{ id }] = await t.as(anya, add, ['apple', APPLE]);
    expect(await t.as(null, 'select title from songs where id = $1', [id])).toEqual([{ title: 'Time' }]);
    expect(await t.as(lev, "update songs set why = 'моё' where id = $1 returning id", [id])).toEqual([]);
    expect(await t.as(lev, 'delete from songs where id = $1 returning id', [id])).toEqual([]);
    expect(await t.as(anya, "update songs set why = 'за тишину' where id = $1 returning id", [id])).toHaveLength(1);
    await expect(t.as(anya, "update songs set url = 'https://music.apple.com/x' where id = $1", [id])).rejects.toThrow(/permission denied/);
  });
  it('от чужого имени и до приёма положить нельзя', async () => {
    await expect(t.as(lev, "insert into songs (owner_id, service, url, title) values ($1, 'apple', $2, 'x')", [anya, `${APPLE}1`])).rejects.toThrow();
    await expect(t.as(fresh, add, ['apple', APPLE])).rejects.toThrow();
    await expect(t.as(null, add, ['apple', APPLE])).rejects.toThrow();
  });
  it('под видом песни не положить чужую ссылку', async () => {
    for (const [service, url] of [['apple', 'https://music.apple.com.evil.com/x'], ['spotify', 'https://evil.com/open.spotify.com/'], ['bandcamp', 'https://evil.com/.bandcamp.com/'], ['apple', 'javascript:alert(1)'], ['napster', 'https://napster.com/']]) await expect(t.as(lev, add, [service, url]), url).rejects.toThrow(/check constraint/);
  });
  it('после блокировки полка пропадает', async () => {
    await t.as(anya, 'insert into blocks (blocked_id) values ($1)', [lev]);
    expect(await t.as(lev, 'select id from songs where owner_id = $1', [anya])).toEqual([]);
  });
});
