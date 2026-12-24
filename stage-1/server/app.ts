import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { LIMITS, type AssetRef, type Moment, type MyFile, type Outcome, type Reply, type RoomEvent } from '../shared/types.ts';
import { ApiError, notFound } from './errors.ts';
import { now, sha256, type Row, type Store } from './store.ts';
import { inspectWav } from './wav.ts';

const DIST = resolve(import.meta.dirname, '..', 'dist');
const PAGE = 20;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: LIMITS.fileBytes, files: 1, fields: 12, fieldSize: 32 * 1024 },
}).single('file');

interface Material { buffer: Buffer; durationMs: number; name: string }

export function createApp(store: Store) {
  const app = express();
  app.disable('x-powered-by');

  app.use((req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY' });
    // Демо доступно только с этого компьютера: чужой домен, указывающий на 127.0.0.1, не подойдёт.
    const host = (req.headers.host ?? '').replace(/:\d+$/, '');
    if (host !== '127.0.0.1' && host !== 'localhost') throw new ApiError(403, 'bad_host', 'Демо открывается только с этого компьютера.');
    next();
  });

  const api = express.Router();
  api.use((_req, res, next) => { res.set('Cache-Control', 'private, no-store'); next(); });
  api.use(express.json({ limit: '10kb' }));

  // ---------- Сессия ----------

  api.get('/demo/users', (_req, res) => {
    res.json(store.all('SELECT id, name FROM users ORDER BY rowid'));
  });

  api.post('/demo/session', (req, res) => {
    const userId = req.body?.userId;
    const user = typeof userId === 'string' ? store.get('SELECT id, name FROM users WHERE id = ?', userId) : undefined;
    if (!user) throw new ApiError(400, 'bad_user', 'Такого демо-участника нет.');
    const token = randomBytes(32).toString('base64url');
    store.run('INSERT INTO sessions VALUES (?, ?, ?)', sha256(token), user.id, now());
    res.status(201).json({ token, user });
  });

  api.use((req, res, next) => {
    const token = /^Bearer (\S+)$/.exec(req.headers.authorization ?? '')?.[1];
    const user = token && store.get(
      'SELECT u.id, u.name FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?', sha256(token));
    if (!user) throw new ApiError(401, 'no_session', 'Выбери участника, чтобы продолжить.');
    res.locals.user = user;
    next();
  });

  const me = (res: Response): string => res.locals.user.id;

  api.get('/me', (_req, res) => { res.json(res.locals.user); });

  // ---------- Доступ: единственное место, где решается, что видно ----------

  function roomFor(userId: string, roomId: string): Row {
    const room = store.get(
      'SELECT r.* FROM rooms r JOIN room_members m ON m.room_id = r.id WHERE r.id = ? AND m.user_id = ?', roomId, userId);
    if (!room) throw notFound();
    return room;
  }
  function momentFor(userId: string, momentId: string): Row {
    const moment = store.get(
      `SELECT m.* FROM moments m JOIN room_members rm ON rm.room_id = m.room_id AND rm.user_id = ?
       WHERE m.id = ? AND m.deleted_at IS NULL`, userId, momentId);
    if (!moment) throw notFound();
    return moment;
  }
  function replyFor(userId: string, replyId: string): { reply: Row; moment: Row } {
    const reply = store.get('SELECT * FROM replies WHERE id = ? AND deleted_at IS NULL', replyId);
    if (!reply) throw notFound();
    return { reply, moment: momentFor(userId, reply.moment_id) };
  }
  function outcomeFor(userId: string, outcomeId: string): Row {
    const outcome = store.get('SELECT * FROM outcomes WHERE id = ? AND deleted_at IS NULL', outcomeId);
    if (!outcome) throw notFound();
    replyFor(userId, outcome.reply_id);
    return outcome;
  }
  /** Живая карточка, к которой прикреплён файл. Нет карточки — файл виден только владельцу. */
  function assetRoom(assetId: string): string | undefined {
    return store.get(
      `SELECT m.room_id AS room FROM moments m
         LEFT JOIN replies r ON r.moment_id = m.id AND r.deleted_at IS NULL
         LEFT JOIN outcomes o ON o.reply_id = r.id AND o.deleted_at IS NULL
       WHERE m.deleted_at IS NULL AND (m.asset_id = ?1 OR r.asset_id = ?1 OR o.asset_id = ?1) LIMIT 1`, assetId)?.room;
  }
  function otherMember(roomId: string, userId: string): string {
    return store.get('SELECT user_id FROM room_members WHERE room_id = ? AND user_id <> ?', roomId, userId)!.user_id;
  }

  // ---------- Представление ----------

  const person = (id: string) => store.get('SELECT id, name FROM users WHERE id = ?', id) as { id: string; name: string };
  function asset(id: string | null): AssetRef | null {
    if (!id) return null;
    const row = store.get('SELECT id, duration_ms FROM assets WHERE id = ? AND deleted_at IS NULL', id);
    return row ? { id: row.id, durationMs: row.duration_ms } : null;
  }
  const outcomeView = (row: Row): Outcome => ({
    id: row.id, author: person(row.author_id), caption: row.caption, body: row.body,
    asset: asset(row.asset_id), anchorMs: row.anchor_ms, createdAt: row.created_at,
  });
  function replyView(row: Row): Reply {
    const outcome = store.get('SELECT * FROM outcomes WHERE reply_id = ? AND deleted_at IS NULL', row.id);
    return { ...outcomeView(row), kind: row.kind, outcome: outcome ? outcomeView(outcome) : null };
  }
  const momentView = (row: Row, userId: string): Moment => ({
    id: row.id, seq: row.seq, roomId: row.room_id, author: person(row.author_id), type: row.type, intent: row.intent,
    title: row.title, caption: row.caption, question: row.question, asset: asset(row.asset_id), anchorMs: row.anchor_ms,
    createdAt: row.created_at,
    saved: !!store.get('SELECT 1 FROM saves WHERE user_id = ? AND moment_id = ?', userId, row.id),
    replies: store.all('SELECT * FROM replies WHERE moment_id = ? AND deleted_at IS NULL ORDER BY seq', row.id).map(replyView),
  });

  // ---------- Чтение ----------

  api.get('/rooms', (_req, res) => {
    const rooms = store.all('SELECT room_id AS id FROM room_members WHERE user_id = ?', me(res));
    res.json(rooms.map(({ id }) => ({ id, other: person(otherMember(id, me(res))) })));
  });

  const cursor = (value: unknown): number | null => {
    if (value === undefined) return null;
    if (typeof value !== 'string' || !/^\d{1,15}$/.test(value)) throw new ApiError(400, 'bad_cursor', 'Не получилось открыть это место истории.');
    return Number(value);
  };

  // ?before=seq — страница постарше, ?since=seq — обновить всё уже показанное, новые сверху.
  api.get('/rooms/:id/moments', (req, res) => {
    const room = roomFor(me(res), req.params.id);
    const before = cursor(req.query.before) ?? Number.MAX_SAFE_INTEGER;
    const since = cursor(req.query.since);
    const rows = since === null
      ? store.all('SELECT * FROM moments WHERE room_id = ? AND deleted_at IS NULL AND seq < ? ORDER BY seq DESC LIMIT ?', room.id, before, PAGE)
      : store.all('SELECT * FROM moments WHERE room_id = ? AND deleted_at IS NULL AND seq >= ? ORDER BY seq DESC', room.id, since);
    const oldest = rows.at(-1)?.seq ?? since ?? before;
    const hasMore = !!store.get('SELECT 1 FROM moments WHERE room_id = ? AND deleted_at IS NULL AND seq < ? LIMIT 1', room.id, oldest);
    res.json({ moments: rows.map((row) => momentView(row, me(res))), hasMore });
  });

  api.get('/moments/:id', (req, res) => {
    res.json(momentView(momentFor(me(res), req.params.id), me(res)));
  });

  api.get('/assets/:id', (req, res, next) => {
    const row = store.get('SELECT * FROM assets WHERE id = ? AND deleted_at IS NULL', req.params.id);
    if (!row) throw notFound();
    if (row.owner_id !== me(res)) {
      const room = assetRoom(row.id);
      if (!room) throw notFound();
      roomFor(me(res), room);
    }
    if (!store.hasFile(row.storage_key)) throw notFound();
    res.type(row.mime);
    res.sendFile(row.storage_key, { root: store.filesDir, cacheControl: false }, (error) => { if (error && !res.headersSent) next(error); });
  });

  // ---------- Запись ----------

  function field(req: Request, name: string, max: number, label: string): string {
    const value = req.body?.[name];
    if (value === undefined) return '';
    if (typeof value !== 'string') throw new ApiError(400, 'bad_field', `${label}: ожидается текст.`);
    const text = value.replace(/\r\n/g, '\n').trim();
    if ([...text].length > max) throw new ApiError(400, 'too_long_text', `${label}: не больше ${max} символов.`);
    return text;
  }

  function material(req: Request): Material | null {
    if (!req.file) return null;
    // Имена файлов приходят в latin1, возвращаем кириллицу. Имя нужно только владельцу в «Моих файлах».
    const name = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
    return { buffer: req.file.buffer, name, ...inspectWav(req.file.buffer) };
  }

  function anchor(req: Request, file: Material | null): number | null {
    const raw = req.body?.anchorMs;
    if (raw === undefined || raw === '') return null;
    if (!file) throw new ApiError(400, 'bad_anchor', 'Метку можно поставить только на звук.');
    if (typeof raw !== 'string' || !/^\d{1,9}$/.test(raw) || Number(raw) > file.durationMs) {
      throw new ApiError(400, 'bad_anchor', 'Метка стоит за пределами записи.');
    }
    return Number(raw);
  }

  /** Одно действие = файл + запись + событие, целиком или никак. Повтор с тем же ключом не создаёт дубль. */
  function submit(req: Request, res: Response, operation: string, payload: Row, file: Material | null,
    write: (assetId: string | null) => Row) {
    const key = req.get('Idempotency-Key') ?? '';
    if (!/^[\w-]{8,100}$/.test(key)) throw new ApiError(400, 'no_key', 'Не хватает ключа отправки. Обнови страницу и попробуй ещё раз.');
    const hash = sha256(JSON.stringify([payload, file ? sha256(file.buffer) : null]));

    const done = store.get('SELECT * FROM idempotency WHERE user_id = ? AND operation = ? AND key = ?', me(res), operation, key);
    if (done) {
      if (done.request_hash !== hash) throw new ApiError(409, 'key_reused', 'Эта отправка уже прошла с другим содержимым. Обнови страницу.');
      res.status(200).json(JSON.parse(done.response));
      return;
    }

    const storageKey = file ? store.writeFile(file.buffer) : null;
    try {
      const result = store.tx(() => {
        let assetId: string | null = null;
        if (file && storageKey) {
          assetId = randomUUID();
          store.insertAsset(assetId, me(res), file.buffer, file.durationMs, storageKey, file.name);
        }
        const response = write(assetId);
        store.run('INSERT INTO idempotency VALUES (?, ?, ?, ?, ?, ?)', me(res), operation, key, hash, JSON.stringify(response), now());
        return response;
      });
      res.status(201).json(result);
    } catch (error) {
      if (storageKey) store.removeFile(storageKey);
      throw error;
    }
  }

  function notify(moment: Row, actor: string, kind: string, replyId: string, outcomeId: string | null) {
    store.run(
      'INSERT INTO events (recipient_id, actor_id, kind, moment_id, reply_id, outcome_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      otherMember(moment.room_id, actor), actor, kind, moment.id, replyId, outcomeId, now());
  }

  api.post('/rooms/:id/moments', upload, (req, res) => {
    const room = roomFor(me(res), req.params.id as string);
    const intent = req.body?.intent;
    if (intent !== 'share' && intent !== 'try') throw new ApiError(400, 'bad_intent', 'Выбери, как поделиться.');
    const title = field(req, 'title', LIMITS.title, 'Название');
    const caption = field(req, 'caption', LIMITS.text, 'Текст');
    const question = field(req, 'question', LIMITS.question, 'Вопрос');
    if (intent === 'try' && !question) throw new ApiError(400, 'no_question', 'Напиши короткий вопрос, чтобы было понятно, где нужен взгляд.');
    if (intent === 'share' && question) throw new ApiError(400, 'extra_question', 'Вопрос бывает только в режиме «Хочу твой взгляд».');
    const file = material(req);
    if (!file && !caption) throw new ApiError(400, 'empty', 'Добавь запись или текст.');
    const anchorMs = anchor(req, file);
    submit(req, res, `moment:${room.id}`, { intent, title, caption, question, anchorMs }, file, (assetId) => {
      const id = randomUUID();
      store.run(
        `INSERT INTO moments (id, room_id, author_id, type, intent, title, caption, question, asset_id, anchor_ms, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        id, room.id, me(res), assetId ? 'audio' : 'text', intent, title, caption, question, assetId, anchorMs, now());
      return { id, momentId: id };
    });
  });

  api.post('/moments/:id/replies', upload, (req, res) => {
    const moment = momentFor(me(res), req.params.id as string);
    const kind = req.body?.kind;
    if (kind !== 'message' && kind !== 'variant') throw new ApiError(400, 'bad_kind', 'Непонятный вид ответа.');
    const caption = field(req, 'caption', LIMITS.text, kind === 'message' ? 'Ответ' : 'Подпись');
    const body = field(req, 'body', LIMITS.text, 'Свой вариант');
    const file = material(req);
    if (kind === 'message' && (file || body)) throw new ApiError(400, 'bad_message', 'Чтобы приложить пример, выбери «Показать вариант».');
    if (kind === 'message' && !caption) throw new ApiError(400, 'empty', 'Напиши пару слов.');
    if (kind === 'variant' && !file && !body) throw new ApiError(400, 'empty', 'Добавь свой пример: запись или текст.');
    if (file && body) throw new ApiError(400, 'two_materials', 'В одном варианте может быть либо запись, либо текст.');
    const anchorMs = anchor(req, file);
    submit(req, res, `reply:${moment.id}`, { kind, caption, body, anchorMs }, file, (assetId) => {
      const id = randomUUID();
      store.run(
        `INSERT INTO replies (id, moment_id, author_id, kind, caption, body, asset_id, anchor_ms, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        id, moment.id, me(res), kind, caption, body, assetId, anchorMs, now());
      notify(moment, me(res), kind, id, null);
      return { id, momentId: moment.id };
    });
  });

  api.post('/replies/:id/outcome', upload, (req, res) => {
    const { reply, moment } = replyFor(me(res), req.params.id as string);
    if (moment.author_id !== me(res)) throw new ApiError(403, 'not_author', 'Показать итог может только автор исходника.');
    if (reply.kind !== 'variant' || reply.author_id === me(res)) {
      throw new ApiError(403, 'not_variant', 'Итог можно показать только на чужой вариант.');
    }
    const caption = field(req, 'caption', LIMITS.text, 'Что изменилось');
    const body = field(req, 'body', LIMITS.text, 'Итог');
    const file = material(req);
    if (!file && !body) throw new ApiError(400, 'empty', 'Добавь то, что получилось: запись или текст.');
    if (file && body) throw new ApiError(400, 'two_materials', 'В итоге может быть либо запись, либо текст.');
    if (!caption) throw new ApiError(400, 'no_caption', 'Коротко напиши, что изменилось.');
    const anchorMs = anchor(req, file);
    submit(req, res, `outcome:${reply.id}`, { caption, body, anchorMs }, file, (assetId) => {
      if (store.get('SELECT 1 FROM outcomes WHERE reply_id = ? AND deleted_at IS NULL', reply.id)) {
        throw new ApiError(409, 'outcome_exists', 'Итог на этот вариант уже есть.');
      }
      const id = randomUUID();
      store.run(
        `INSERT INTO outcomes (id, reply_id, author_id, caption, body, asset_id, anchor_ms, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        id, reply.id, me(res), caption, body, assetId, anchorMs, now());
      notify(moment, me(res), 'outcome', reply.id, id);
      return { id, momentId: moment.id };
    });
  });

  // ---------- Удаление ----------
  // Удаляется своя карточка: её тексты стираются, её файл удаляется с диска.
  // Производные чужие карточки скрываются вместе с ней, но их файлы остаются владельцам в «Моих файлах».

  function dropAsset(assetId: string | null): string | null {
    if (!assetId) return null;
    const row = store.get('SELECT storage_key FROM assets WHERE id = ? AND deleted_at IS NULL', assetId);
    store.run(`UPDATE assets SET deleted_at = ?, original_name = '' WHERE id = ?`, now(), assetId);
    return row?.storage_key ?? null;
  }
  function erase(res: Response, row: Row, work: () => void) {
    if (row.author_id !== me(res)) throw new ApiError(403, 'not_author', 'Удалить можно только своё.');
    const storageKey = store.tx(() => { work(); return dropAsset(row.asset_id); });
    if (storageKey) store.removeFile(storageKey);
    res.status(204).end();
  }

  api.delete('/moments/:id', (req, res) => {
    const moment = momentFor(me(res), req.params.id);
    erase(res, moment, () => {
      store.run(`UPDATE moments SET deleted_at = ?, title = '', caption = '', question = '' WHERE id = ?`, now(), moment.id);
      store.run('DELETE FROM saves WHERE moment_id = ?', moment.id);
      store.run('DELETE FROM events WHERE moment_id = ?', moment.id);
    });
  });
  api.delete('/replies/:id', (req, res) => {
    const { reply } = replyFor(me(res), req.params.id);
    erase(res, reply, () => {
      store.run(`UPDATE replies SET deleted_at = ?, caption = '', body = '' WHERE id = ?`, now(), reply.id);
      store.run('DELETE FROM events WHERE reply_id = ?', reply.id);
    });
  });
  api.delete('/outcomes/:id', (req, res) => {
    const outcome = outcomeFor(me(res), req.params.id);
    erase(res, outcome, () => {
      store.run(`UPDATE outcomes SET deleted_at = ?, caption = '', body = '' WHERE id = ?`, now(), outcome.id);
      store.run('DELETE FROM events WHERE outcome_id = ?', outcome.id);
    });
  });

  // ---------- Личное ----------

  api.get('/files', (_req, res) => {
    const rows = store.all('SELECT * FROM assets WHERE owner_id = ? AND deleted_at IS NULL ORDER BY created_at DESC, id', me(res));
    res.json(rows.map((row): MyFile => ({
      id: row.id, name: row.original_name, size: row.size, durationMs: row.duration_ms,
      createdAt: row.created_at, inUse: !!assetRoom(row.id),
    })));
  });
  api.delete('/assets/:id', (req, res) => {
    const row = store.get('SELECT * FROM assets WHERE id = ? AND owner_id = ? AND deleted_at IS NULL', req.params.id, me(res));
    if (!row) throw notFound();
    if (assetRoom(row.id)) throw new ApiError(409, 'in_use', 'Файл стоит в карточке. Сначала удали карточку.');
    const storageKey = store.tx(() => dropAsset(row.id));
    if (storageKey) store.removeFile(storageKey);
    res.status(204).end();
  });

  api.get('/saves', (_req, res) => {
    const rows = store.all(
      `SELECT m.* FROM saves s JOIN moments m ON m.id = s.moment_id AND m.deleted_at IS NULL
         JOIN room_members rm ON rm.room_id = m.room_id AND rm.user_id = s.user_id
       WHERE s.user_id = ? ORDER BY s.created_at DESC`, me(res));
    res.json(rows.map((row) => momentView(row, me(res))));
  });
  api.put('/saves/:momentId', (req, res) => {
    const moment = momentFor(me(res), req.params.momentId);
    store.run('INSERT OR IGNORE INTO saves VALUES (?, ?, ?)', me(res), moment.id, now());
    res.status(204).end();
  });
  api.delete('/saves/:momentId', (req, res) => {
    store.run('DELETE FROM saves WHERE user_id = ? AND moment_id = ?', me(res), req.params.momentId);
    res.status(204).end();
  });

  /** Событие видно, только пока жива карточка, на которую оно ведёт. */
  api.get('/events', (req, res) => {
    const rows = store.all(
      `SELECT e.*, m.title AS title FROM events e
         JOIN moments m ON m.id = e.moment_id AND m.deleted_at IS NULL
         JOIN replies r ON r.id = e.reply_id AND r.deleted_at IS NULL
         JOIN room_members rm ON rm.room_id = m.room_id AND rm.user_id = e.recipient_id
       WHERE e.recipient_id = ? AND e.id > ? ORDER BY e.id DESC LIMIT 50`, me(res), cursor(req.query.after) ?? 0);
    res.json(rows.map((row): RoomEvent => ({
      id: row.id, kind: row.kind, actor: person(row.actor_id), momentId: row.moment_id, momentTitle: row.title,
      replyId: row.reply_id, createdAt: row.created_at, read: !!row.read_at,
    })));
  });
  api.patch('/events/:id/read', (req, res) => {
    const id = cursor(req.params.id)!;
    if (!store.get('SELECT 1 FROM events WHERE id = ? AND recipient_id = ?', id, me(res))) throw notFound();
    store.run('UPDATE events SET read_at = COALESCE(read_at, ?) WHERE id = ?', now(), id);
    res.status(204).end();
  });

  api.use(() => { throw notFound(); });
  app.use('/api', api);

  // ---------- Собранный клиент ----------

  if (existsSync(join(DIST, 'index.html'))) {
    app.use(express.static(DIST, {
      setHeaders: (res) => {
        res.setHeader('Content-Security-Policy',
          "default-src 'self'; media-src 'self' blob:; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
      },
    }));
  } else {
    app.get('/', (_req, res) => { res.status(503).type('text').send('Клиент не собран. Выполни npm run build.'); });
  }

  app.use((error: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) return next(error);
    let known = error;
    if (error instanceof multer.MulterError) {
      known = error.code === 'LIMIT_FILE_SIZE'
        ? new ApiError(413, 'too_big', 'Файл больше 12 МБ. Выбери фрагмент покороче.')
        : new ApiError(400, 'bad_form', 'Не получилось прочитать отправку. Попробуй ещё раз.');
    } else if (!(error instanceof ApiError)) {
      const status = (error as { status?: number })?.status;
      if (status && status >= 400 && status < 500) {
        known = new ApiError(status, 'bad_request', 'Не получилось прочитать запрос.');
      } else {
        console.error(error);
        known = new ApiError(500, 'server_error', 'Что-то сломалось на нашей стороне. Попробуй ещё раз.');
      }
    }
    const { status, code, message } = known as ApiError;
    res.status(status).json({ code, message });
  });

  return app;
}
