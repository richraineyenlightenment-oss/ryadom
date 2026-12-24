import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import type { Server } from 'node:http';
import { request as httpRequest } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, afterEach, beforeEach, test } from 'node:test';
import { createApp } from '../server/app.ts';
import { Store } from '../server/store.ts';

const demo = (name: string) => readFileSync(resolve(import.meta.dirname, '..', 'demo', name));
const dirs: string[] = [];
let dir: string;
let store: Store;
let server: Server;
let base: string;

async function start() {
  store = new Store(dir);
  server = createApp(store).listen(0, '127.0.0.1');
  await new Promise((done) => server.once('listening', done));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
}
async function stop() {
  server.closeAllConnections();
  await new Promise((done) => server.close(done));
  store.close();
}
beforeEach(async () => { dir = mkdtempSync(join(tmpdir(), 'ryadom-test-')); dirs.push(dir); await start(); });
afterEach(stop);
after(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });

interface Result { status: number; body: any; text: string }
type Fields = Record<string, string>;

async function as(userId: string) {
  const session = await fetch(`${base}/demo/session`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId }),
  });
  const { token } = await session.json() as { token: string };
  const call = async (method: string, path: string, init: RequestInit = {}): Promise<Result> => {
    const res = await fetch(base + path, { method, ...init, headers: { Authorization: `Bearer ${token}`, ...init.headers } });
    const text = await res.text();
    let body: any = null;
    try { body = JSON.parse(text); } catch { /* не JSON */ }
    return { status: res.status, body, text };
  };
  return {
    token,
    call,
    get: (path: string) => call('GET', path),
    del: (path: string) => call('DELETE', path),
    post(path: string, fields: Fields, file?: { data: Buffer; name?: string }, key: string = crypto.randomUUID()) {
      const form = new FormData();
      for (const [name, value] of Object.entries(fields)) form.append(name, value);
      if (file) form.append('file', new Blob([new Uint8Array(file.data)]), file.name ?? 'a.wav');
      return call('POST', path, { body: form, headers: { 'Idempotency-Key': key } });
    },
  };
}
type Client = Awaited<ReturnType<typeof as>>;

const count = (table: string) => store.get(`SELECT count(*) AS n FROM ${table}`)!.n as number;
const files = () => readdirSync(join(dir, 'files')).length;
const snapshot = () => ['moments', 'replies', 'outcomes', 'assets', 'events'].map(count).concat(files());

function wav(seconds: number, sampleRate = 8000, format = 1): Buffer {
  const data = Buffer.alloc(Math.round(seconds * sampleRate) * 2);
  const head = Buffer.alloc(44);
  head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8);
  head.writeUInt32LE(16, 16); head.writeUInt16LE(format, 20); head.writeUInt16LE(1, 22);
  head.writeUInt32LE(sampleRate, 24); head.writeUInt32LE(sampleRate * 2, 28);
  head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}

async function exchange(author: Client, helper: Client, momentId: string) {
  const variant = await helper.post(`/moments/${momentId}/replies`,
    { kind: 'variant', caption: 'Убрал секунду', anchorMs: '6000' }, { data: demo('02-try.wav'), name: 'секретный вариант.wav' });
  assert.equal(variant.status, 201);
  const outcome = await author.post(`/replies/${variant.body.id}/outcome`,
    { caption: 'Вернула один шаг', anchorMs: '6000' }, { data: demo('03-after.wav') });
  assert.equal(outcome.status, 201);
  return { replyId: variant.body.id as string, outcomeId: outcome.body.id as string };
}

test('A1: два запуска дают одну комнату, два момента и никаких готовых ответов', async () => {
  await stop();
  await start();
  const lev = await as('lev');
  const rooms = (await lev.get('/rooms')).body;
  assert.deepEqual(rooms, [{ id: 'stairs', other: { id: 'asya', name: 'Ася' } }]);
  const res = await lev.get('/rooms/stairs/moments');
  assert.equal(res.body.moments.length, 2);
  assert.ok(res.body.moments.every((m: any) => m.replies.length === 0));
  assert.deepEqual(snapshot(), [2, 0, 0, 1, 0, 1]);
  assert.doesNotMatch(res.text, /Убрал секунду|Вернула один шаг|силуэт|01-before/);
});

test('A2: текст от правильного автора виден обоим, автора определяет сессия', async () => {
  const asya = await as('asya');
  const lev = await as('lev');
  const sent = await asya.post('/rooms/stairs/moments', { intent: 'share', caption: 'Снег идёт вбок', author: 'lev', authorId: 'lev' });
  assert.equal(sent.status, 201);
  for (const client of [asya, lev]) {
    const [first] = (await client.get('/rooms/stairs/moments')).body.moments;
    assert.equal(first.caption, 'Снег идёт вбок');
    assert.equal(first.author.id, 'asya');
  }
  assert.equal((await lev.get('/events')).body.length, 0, '«Просто делюсь» не создаёт напоминаний');
});

test('A3, A5: обмен проходит в обе стороны и переживает перезапуск', async () => {
  let asya = await as('asya');
  let lev = await as('lev');
  const { replyId } = await exchange(asya, lev, 'door');

  const events = (await lev.get('/events')).body;
  assert.equal(events.length, 1);
  assert.deepEqual([events[0].kind, events[0].actor.id, events[0].replyId, events[0].read], ['outcome', 'asya', replyId, false]);
  assert.equal((await lev.call('PATCH', `/events/${events[0].id}/read`)).status, 204);
  assert.equal((await lev.get('/events')).body[0].read, true);
  assert.equal((await asya.call('PATCH', `/events/${events[0].id}/read`)).status, 404);

  const own = await lev.post('/rooms/stairs/moments',
    { intent: 'try', question: 'Где тут лишнее?', anchorMs: '0' }, { data: wav(3), name: 'моё.wav' });
  await exchange(lev, asya, own.body.id);

  await stop();
  await start();
  asya = await as('asya');
  lev = await as('lev');
  const door = (await lev.get('/moments/door')).body;
  assert.equal(door.replies[0].author.id, 'lev');
  assert.equal(door.replies[0].outcome.author.id, 'asya');
  const mine = (await asya.get(`/moments/${own.body.id}`)).body;
  assert.equal(mine.anchorMs, 0, 'нулевая метка — это метка');
  assert.equal(mine.replies[0].outcome.author.id, 'lev');
  for (const [assetId, name] of [[door.asset.id, '01-before.wav'], [door.replies[0].asset.id, '02-try.wav'], [door.replies[0].outcome.asset.id, '03-after.wav']]) {
    const res = await fetch(`${base}/assets/${assetId}`, { headers: { Authorization: `Bearer ${lev.token}` } });
    assert.ok(Buffer.from(await res.arrayBuffer()).equals(demo(name!)), name);
    assert.match(res.headers.get('cache-control') ?? '', /no-store/);
  }
});

test('A6: посторонний не видит ничего, итог показывает только автор исходника', async () => {
  const asya = await as('asya');
  const lev = await as('lev');
  const mira = await as('mira');
  const { replyId, outcomeId } = await exchange(asya, lev, 'door');
  const door = (await asya.get('/moments/door')).body;
  const before = snapshot();

  assert.deepEqual((await mira.get('/rooms')).body, []);
  const assets = [door.asset.id, door.replies[0].asset.id, door.replies[0].outcome.asset.id];
  const denied = [
    await mira.get('/rooms/stairs/moments'), await mira.get('/moments/door'),
    ...await Promise.all(assets.map((id) => mira.get(`/assets/${id}`))),
    await mira.call('GET', `/assets/${assets[0]}`, { headers: { Range: 'bytes=0-99' } }),
    await mira.post('/rooms/stairs/moments', { intent: 'share', caption: 'x' }),
    await mira.post('/moments/door/replies', { kind: 'message', caption: 'x' }),
    await mira.post(`/replies/${replyId}/outcome`, { caption: 'x', body: 'x' }),
    await mira.del('/moments/door'), await mira.del(`/replies/${replyId}`), await mira.del(`/outcomes/${outcomeId}`),
    await mira.del(`/assets/${assets[0]}`), await mira.call('PUT', '/saves/door'),
  ];
  for (const res of denied) {
    assert.equal(res.status, 404);
    assert.doesNotMatch(res.text, /дверь|секретный|\.wav|Убрал|RIFF/i);
  }
  const second = await lev.post('/moments/door/replies', { kind: 'variant', body: 'Ещё вариант' });
  assert.equal((await lev.post(`/replies/${second.body.id}/outcome`, { caption: 'x', body: 'x' })).status, 403);
  assert.equal((await lev.del('/moments/door')).status, 403);
  assert.equal((await fetch(`${base}/moments/door`)).status, 401);
  assert.equal((await fetch(`${base}/assets/${assets[0]}`)).status, 401);
  assert.equal(count('outcomes'), before[2]);
  assert.equal(count('moments'), before[0]);
});

test('A7: плохой ввод отклоняется понятно и ничего не оставляет', async () => {
  const asya = await as('asya');
  const lev = await as('lev');
  const { replyId } = await exchange(asya, lev, 'door');
  const message = await lev.post('/moments/door/replies', { kind: 'message', caption: 'ок' });
  const before = snapshot();
  const room = '/rooms/stairs/moments';
  const share = { intent: 'share' };
  const cases: [string, number, Promise<Result>][] = [
    ['пусто', 400, asya.post(room, share)],
    ['одни пробелы', 400, asya.post(room, { ...share, caption: '  \n ' })],
    ['нет режима', 400, asya.post(room, { caption: 'x' })],
    ['режим вопроса без вопроса', 400, asya.post(room, { intent: 'try', caption: 'x' })],
    ['вопрос 241 символ', 400, asya.post(room, { intent: 'try', caption: 'x', question: 'я'.repeat(241) })],
    ['текст 2001 символ', 400, asya.post(room, { ...share, caption: 'я'.repeat(2001) })],
    ['метка за пределами', 400, asya.post(room, { ...share, anchorMs: '10001' }, { data: demo('01-before.wav') })],
    ['отрицательная метка', 400, asya.post(room, { ...share, anchorMs: '-1' }, { data: demo('01-before.wav') })],
    ['метка без звука', 400, asya.post(room, { ...share, caption: 'x', anchorMs: '0' })],
    ['не WAV', 400, asya.post(room, share, { data: Buffer.from('<script>alert(1)</script>') })],
    ['обрезанный WAV', 400, asya.post(room, share, { data: demo('01-before.wav').subarray(0, 5000) })],
    ['пустой файл', 400, asya.post(room, share, { data: Buffer.alloc(0) })],
    ['WAV без звука', 400, asya.post(room, share, { data: wav(0) })],
    ['float WAV', 400, asya.post(room, share, { data: wav(1, 8000, 3) })],
    ['61 секунда', 413, asya.post(room, share, { data: wav(61) })],
    ['больше 12 МБ', 413, asya.post(room, share, { data: Buffer.alloc(12 * 1024 * 1024 + 1) })],
    ['чужой ID варианта', 404, asya.post('/replies/нет-такого/outcome', { caption: 'x', body: 'x' })],
    ['итог на сообщение', 403, asya.post(`/replies/${message.body.id}/outcome`, { caption: 'x', body: 'x' })],
    ['второй итог', 409, asya.post(`/replies/${replyId}/outcome`, { caption: 'x', body: 'x' }, undefined)],
    ['второй итог с файлом', 409, asya.post(`/replies/${replyId}/outcome`, { caption: 'x' }, { data: wav(1) })],
    ['вариант без примера', 400, lev.post('/moments/door/replies', { kind: 'variant', caption: 'x' })],
    ['плохой ключ', 400, lev.post('/moments/door/replies', { kind: 'message', caption: 'x' }, undefined, 'x')],
  ];
  for (const [name, status, pending] of cases) {
    const res = await pending;
    assert.equal(res.status, status, `${name}: ${res.text}`);
    assert.ok(res.body.code && /[а-я]/i.test(res.body.message), name);
    assert.doesNotMatch(res.text, /node_modules|\\\\|at \w+ \(/, name);
  }
  assert.deepEqual(snapshot(), before);
  assert.equal((await asya.post(room, share, { data: wav(60) })).status, 201, 'ровно 60 секунд можно');
});

test('A8: повтор с тем же ключом не создаёт дубль, другое содержимое — конфликт', async () => {
  const lev = await as('lev');
  const asya = await as('asya');
  const key = crypto.randomUUID();
  const send = (caption: string, data: Buffer = demo('02-try.wav')) =>
    lev.post('/moments/door/replies', { kind: 'variant', caption, anchorMs: '6000' }, { data }, key);
  const first = await send('раз');
  const again = await Promise.all([send('раз'), send('раз')]);
  for (const res of again) assert.deepEqual([res.status, res.body], [200, first.body]);
  assert.equal((await send('два')).status, 409);
  assert.equal((await send('раз', wav(7))).status, 409);
  assert.deepEqual(snapshot(), [2, 1, 0, 2, 1, 2]);
  const other = await asya.post('/moments/door/replies', { kind: 'message', caption: 'раз' }, undefined, key);
  assert.equal(other.status, 201, 'чужой ключ не мешает');
});

test('сбой записи откатывает всё вместе с файлом', async () => {
  const lev = await as('lev');
  const before = snapshot();
  store.db.exec(`CREATE TRIGGER boom BEFORE INSERT ON events BEGIN SELECT RAISE(ABORT, 'boom'); END`);
  const error = console.error;
  console.error = () => {};
  const res = await lev.post('/moments/door/replies', { kind: 'variant' }, { data: demo('02-try.wav') });
  console.error = error;
  assert.equal(res.status, 500);
  assert.doesNotMatch(res.text, /boom/);
  assert.deepEqual(snapshot(), before);
});

test('A9: удаление закрывает ветку, чужой файл остаётся владельцу', async () => {
  const asya = await as('asya');
  const lev = await as('lev');
  await exchange(asya, lev, 'door');
  const door = (await lev.get('/moments/door')).body;
  const variantAsset = door.replies[0].asset.id;
  assert.equal((await lev.call('PUT', '/saves/door')).status, 204);
  assert.equal((await lev.get('/saves')).body.length, 1);
  assert.equal((await asya.get('/saves')).body.length, 0);
  assert.equal((await lev.del(`/assets/${variantAsset}`)).status, 409);

  assert.equal((await asya.del('/moments/door')).status, 204);
  for (const path of ['/moments/door', `/assets/${door.asset.id}`, `/assets/${door.replies[0].outcome.asset.id}`]) {
    assert.equal((await lev.get(path)).status, 404, path);
  }
  assert.equal((await asya.get(`/assets/${variantAsset}`)).status, 404);
  assert.deepEqual((await lev.get('/saves')).body, []);
  assert.deepEqual((await lev.get('/events')).body, []);

  const mine = (await lev.get('/files')).body;
  assert.deepEqual(mine.map((f: any) => [f.id, f.name, f.inUse]), [[variantAsset, 'секретный вариант.wav', false]]);
  assert.equal((await lev.get(`/assets/${variantAsset}`)).status, 200);
  assert.equal((await lev.del(`/assets/${variantAsset}`)).status, 204);
  assert.equal((await lev.get('/files')).body.length, 0);
  assert.equal(files(), 1, 'остался только файл итога Аси');
});

test('после удаления итога можно показать новый', async () => {
  const asya = await as('asya');
  const lev = await as('lev');
  const { replyId, outcomeId } = await exchange(asya, lev, 'door');
  assert.equal((await lev.del(`/outcomes/${outcomeId}`)).status, 403);
  assert.equal((await asya.del(`/outcomes/${outcomeId}`)).status, 204);
  assert.equal((await asya.post(`/replies/${replyId}/outcome`, { caption: 'снова', body: 'текстом' })).status, 201);
  assert.equal((await lev.get('/events')).body.length, 1);
});

test('история листается без пропусков и повторов', async () => {
  const asya = await as('asya');
  for (let i = 0; i < 23; i++) await asya.post('/rooms/stairs/moments', { intent: 'share', caption: `n${i}` });
  const first = (await asya.get('/rooms/stairs/moments')).body;
  assert.equal(first.moments.length, 20);
  assert.equal(first.hasMore, true);
  const rest = (await asya.get(`/rooms/stairs/moments?before=${first.moments.at(-1).seq}`)).body;
  assert.equal(rest.moments.length, 5);
  assert.equal(rest.hasMore, false);
  const all = (await asya.get(`/rooms/stairs/moments?since=${rest.moments.at(-1).seq}`)).body;
  assert.equal(new Set(all.moments.map((m: any) => m.id)).size, 25);
  assert.equal(all.hasMore, false);
});

test('звук отдаётся частями, чужой домен не проходит', async () => {
  const lev = await as('lev');
  const door = (await lev.get('/moments/door')).body;
  const res = await fetch(`${base}/assets/${door.asset.id}`, { headers: { Authorization: `Bearer ${lev.token}`, Range: 'bytes=0-99' } });
  assert.equal(res.status, 206);
  assert.equal((await res.arrayBuffer()).byteLength, 100);
  const status = await new Promise((done, fail) => {
    httpRequest(`${base}/demo/users`, { headers: { Host: 'evil.example' } }, (r) => { r.resume(); done(r.statusCode); }).on('error', fail).end();
  });
  assert.equal(status, 403);
});
