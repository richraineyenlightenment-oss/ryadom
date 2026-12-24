import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { expect, type Browser, type Locator, type Page } from '@playwright/test';

const root = resolve(import.meta.dirname, '..');
export const demo = (name: string) => join(root, 'demo', name);
export const shots = join(root, 'test-results', 'screens');
export const errors: string[] = [];

export interface TestServer { url: string; stop: () => Promise<void> }

/** Каждый файл проверок получает свой сервер, порт и пустую базу, поэтому они идут параллельно. */
export async function startServer(): Promise<TestServer> {
  const dir = mkdtempSync(join(tmpdir(), 'ryadom-e2e-'));
  const child = spawn(process.execPath, ['server/main.ts'], { cwd: root, env: { ...process.env, PORT: '0', DATA_DIR: dir }, stdio: ['ignore', 'pipe', 'inherit'] });
  const url = await new Promise<string>((done, fail) => {
    child.stdout.on('data', (chunk: Buffer) => { const found = /http:\/\/\S+/.exec(chunk.toString()); if (found) done(found[0]); });
    child.once('exit', (code) => fail(new Error(`Сервер не запустился, код ${code}`)));
  });
  return {
    url,
    stop: async () => {
      const gone = new Promise((done) => child.once('exit', done));
      child.kill();
      await gone;
      rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    },
  };
}

export async function apiAs(server: TestServer, userId: string) {
  const res = await fetch(`${server.url}/api/demo/session`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId }) });
  const { token } = await res.json() as { token: string };
  return async (path: string, fields: Record<string, string>, file: string) => {
    const form = new FormData();
    for (const [name, value] of Object.entries(fields)) form.append(name, value);
    form.append('file', new Blob([new Uint8Array(readFileSync(file))]), basename(file));
    const sent = await fetch(`${server.url}/api${path}`, { method: 'POST', body: form, headers: { Authorization: `Bearer ${token}`, 'Idempotency-Key': crypto.randomUUID() } });
    expect(sent.status).toBe(201);
  };
}

export async function openWindow(browser: Browser, server: TestServer, name: string, path = '/') {
  const context = await browser.newContext({ baseURL: server.url, viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`${name}: ${m.text()}`); });
  // Запоминаем каждый элемент, который пытался звучать.
  await page.addInitScript(() => {
    const played = new Set<HTMLMediaElement>();
    (globalThis as any).sound = () => [...played].filter((a) => !a.paused && !a.ended).map((a) => a.currentTime);
    (globalThis as any).everPlayed = () => played.size;
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { played.add(this); return play.call(this); };
  });
  await page.goto(path);
  await page.getByRole('button', { name, exact: true }).click();
  return page;
}

export const sound = (page: Page): Promise<number[]> => page.evaluate(() => (globalThis as any).sound());
export const card = (page: Page, name: string) => page.getByRole('article', { name });
export const position = async (scope: Locator) => Number(await scope.getByRole('slider').inputValue());
export const attach = (page: Page, file: string) => page.getByRole('dialog').getByLabel('Файл WAV').setInputFiles(demo(file));
export const noSideScroll = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
