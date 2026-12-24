import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { inspectWav } from './wav.ts';

const ROOT = resolve(import.meta.dirname, '..');

export type Row = Record<string, any>;
export const now = () => new Date().toISOString();
export const sha256 = (data: string | Buffer) => createHash('sha256').update(data).digest('hex');

export class Store {
  readonly db: DatabaseSync;
  readonly filesDir: string;
  private readonly dataDir: string;

  constructor(dataDir: string) {
    this.dataDir = resolve(dataDir);
    this.filesDir = join(this.dataDir, 'files');
    mkdirSync(this.filesDir, { recursive: true });
    this.db = new DatabaseSync(join(this.dataDir, 'ryadom.sqlite'));
    this.db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;');
    this.migrate();
    this.seedDemo();
    this.sweepFiles();
  }

  get(sql: string, ...args: SQLInputValue[]): Row | undefined {
    return this.db.prepare(sql).get(...args) as Row | undefined;
  }
  all(sql: string, ...args: SQLInputValue[]): Row[] {
    return this.db.prepare(sql).all(...args) as Row[];
  }
  run(sql: string, ...args: SQLInputValue[]) {
    return this.db.prepare(sql).run(...args);
  }
  tx<T>(work: () => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = work();
      this.db.exec('COMMIT');
      return result;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }
  close() {
    this.db.close();
  }

  filePath(storageKey: string) {
    return join(this.filesDir, storageKey);
  }
  writeFile(buffer: Buffer): string {
    const key = randomUUID();
    writeFileSync(this.filePath(key), buffer, { flag: 'wx' });
    return key;
  }
  /** Сбой удаления не страшен: файл без записи в базе уберёт sweepFiles при следующем старте. */
  removeFile(storageKey: string) {
    try {
      rmSync(this.filePath(storageKey), { force: true });
    } catch (error) {
      console.error('Не удалось удалить файл хранилища', (error as NodeJS.ErrnoException).code);
    }
  }

  private migrate() {
    this.db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)');
    const applied = new Set(this.all('SELECT name FROM schema_migrations').map((row) => row.name));
    const dir = join(ROOT, 'migrations');
    const pending = readdirSync(dir).filter((name) => name.endsWith('.sql') && !applied.has(name)).sort();
    if (!pending.length) return;
    if (applied.size) {
      // Есть живые данные: перед изменением схемы оставляем копию, из которой можно вернуться.
      const backups = join(this.dataDir, 'backups');
      mkdirSync(backups, { recursive: true });
      this.db.prepare('VACUUM INTO ?').run(join(backups, `before-${pending[0]}-${Date.now()}.sqlite`));
    }
    for (const name of pending) {
      this.tx(() => {
        this.db.exec(readFileSync(join(dir, name), 'utf8'));
        this.run('INSERT INTO schema_migrations VALUES (?, ?)', name, now());
      });
    }
  }

  /** Только при пустой базе. manualOnly и stage3Only намеренно не читаются. */
  private seedDemo() {
    if (this.get('SELECT 1 FROM users LIMIT 1')) return;
    const demo = join(ROOT, 'demo');
    const seed = JSON.parse(readFileSync(join(demo, 'seed.json'), 'utf8'));
    this.tx(() => {
      for (const p of seed.profiles) {
        this.run('INSERT INTO users VALUES (?, ?, ?, ?, ?)', p.id, p.name,
          JSON.stringify(p.makes), JSON.stringify(p.wants), JSON.stringify(p.offers));
      }
      for (const room of seed.rooms) {
        const [a, b] = [...room.members].sort();
        this.run('INSERT INTO rooms VALUES (?, ?, ?, ?)', room.id, a, b, now());
        for (const id of [a, b]) this.run('INSERT INTO room_members VALUES (?, ?)', room.id, id);
      }
      for (const m of seed.moments) {
        let assetId: string | null = null;
        if (m.file) {
          const buffer = readFileSync(join(demo, m.file));
          assetId = randomUUID();
          this.insertAsset(assetId, m.author, buffer, inspectWav(buffer).durationMs, this.writeFile(buffer), m.file);
        }
        const asks = m.intent === 'try';
        this.run(
          `INSERT INTO moments (id, room_id, author_id, type, intent, title, caption, question, asset_id, anchor_ms, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          m.id, m.room, m.author, m.type, m.intent, m.title,
          asks ? '' : m.caption, asks ? m.caption : '', assetId, m.anchorMs ?? null, now(),
        );
      }
    });
  }

  insertAsset(id: string, owner: string, buffer: Buffer, durationMs: number, storageKey: string, name: string) {
    this.run(
      `INSERT INTO assets (id, owner_id, kind, mime, size, duration_ms, storage_key, original_name, created_at)
       VALUES (?, ?, 'audio', 'audio/wav', ?, ?, ?, ?, ?)`,
      id, owner, buffer.length, durationMs, storageKey, name.slice(0, 200), now(),
    );
  }

  private sweepFiles() {
    const live = new Set(this.all('SELECT storage_key FROM assets WHERE deleted_at IS NULL').map((r) => r.storage_key));
    for (const name of readdirSync(this.filesDir)) if (!live.has(name)) this.removeFile(name);
  }

  hasFile(storageKey: string) {
    return existsSync(this.filePath(storageKey));
  }
}
