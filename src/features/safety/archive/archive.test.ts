import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { PEOPLE, seed } from '@/core/data/seed';
import { createLocalDb } from '@/core/db/local';
import { writeArchive } from './collect';
import { crc32, safeName } from './zip';

it('архив открывается обычной программой, кириллица и файлы на месте', async () => {
  const db = createLocalDb({ seed, me: () => PEOPLE.mykyta }), parts: Uint8Array[] = [], dir = mkdtempSync(join(tmpdir(), 'zip-'));
  const missed = await writeArchive((b) => { parts.push(b); }, { db, me: PEOPLE.mykyta, app: 'x', url: async (_, p) => p, read: async (p) => { if (p.includes('moth')) throw new Error('нет'); return new TextEncoder().encode(`файл ${p}`); } });
  writeFileSync(join(dir, 'a.zip'), Buffer.concat(parts));
  execFileSync('python3', ['-I', '-c', 'import zipfile,sys; z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; z.extractall(sys.argv[2])', join(dir, 'a.zip'), dir]);
  const data = JSON.parse(readFileSync(join(dir, 'data.json'), 'utf8')), jacket = data.things.find((x: { title: string }) => x.title === 'Пиджак');
  expect(jacket.files).toHaveLength(4); expect(data.messages.length).toBeGreaterThan(0); expect(data.replies.map((r: { author_id: string }) => r.author_id)).toEqual([PEOPLE.mykyta]);
  expect(missed).toHaveLength(1); expect(missed[0]).toContain('Соседи'); expect(data.missed).toEqual(missed);
  const page = readFileSync(join(dir, 'index.html'), 'utf8'), src = decodeURIComponent(/src="(works[^"]+)"/.exec(page)![1]); expect(readFileSync(join(dir, src), 'utf8')).toContain('файл');
});
it('контрольная сумма и имена', () => { expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926); expect(safeName('  a/b:c?  ')).toBe('a b c'); expect(safeName('...')).toBe('річ'); });
