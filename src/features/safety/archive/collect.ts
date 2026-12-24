// Всё, что человек сделал и написал здесь: папка на каждую вещь, страница для чтения и данные для переноса.
import type { Db, Row, Table, Where } from '@/core/db/types';
import { createZip, safeName, type Sink } from './zip';

export interface Tools { db: Db; me: string; app: string; url: (bucket: 'things' | 'talks', path: string) => Promise<string>; read: (url: string) => Promise<Uint8Array>; step?: (done: number, all: number) => void }
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const extOf = (path: string, kind: string) => /\.([a-z0-9]{1,5})$/i.exec(path)?.[1]?.toLowerCase() ?? (kind === 'image' ? 'jpg' : kind === 'audio' ? 'm4a' : kind === 'video' ? 'mp4' : 'bin');

/** Возвращает имена файлов, которые не удалось забрать: о них надо сказать до удаления аккаунта. */
export async function writeArchive(sink: Sink, o: Tools): Promise<string[]> {
  const { db, me } = o, zip = createZip(sink), missed: string[] = [], mine = <T extends Table>(table: T, where: Where<T>) => db.list(table, { where });
  const [profile, account, world] = [await db.one('profiles', { id: me }), await db.one('accounts', { id: me }), await db.one('worlds', { id: me })];
  const things = await db.list('things', { where: { author_id: me }, order: [['created_at', 'asc']] }), ids = things.map((t) => t.id), files = ids.length ? await db.list('thing_files', { where: { thing_id: { in: ids } }, order: [['sort', 'asc']] }) : [];
  const [songs, topics, marks, replies, saves, messages, ties, crew_members, crews] = [await mine('songs', { owner_id: me }), await mine('profile_topics', { profile_id: me }), await mine('marks', { owner_id: me }), await mine('replies', { author_id: me }), await mine('saves', { owner_id: me }), await mine('messages', { author_id: me }), await mine('ties', { owner_id: me }), await mine('crew_members', { profile_id: me }), await db.list('crews')];
  const hooks = (await mine('feed_hooks', { owner_id: me })).map((h) => ({ thing_id: h.thing_id, at: h.created_at }));
  // Свои ответы под чужими откликами: чужие слова с собой не уносим.
  const answers = (ids.length ? await db.list('replies', { where: { thing_id: { in: ids } } }) : []).filter((r) => r.answer).map((r) => ({ thing_id: r.thing_id, answer: r.answer, answered_at: r.answered_at }));
  // Шаги изнанки: свои в любой вещи и чужие в моих. Титры: что написал я и что написали обо мне.
  const own = await mine('thing_steps', { by_id: me }), more = ids.length ? await db.list('thing_steps', { where: { thing_id: { in: ids } } }) : [], steps = [...own, ...more.filter((s) => !own.some((x) => x.id === s.id))].sort((a, b) => a.sort - b.sort), credits = [...await mine('credits', { by_id: me }), ...(await mine('credits', { about_id: me })).filter((c) => c.by_id !== me)], signed = await mine('thing_authors', { profile_id: me });
  const sent = messages.filter((m) => !m.gone_at && (m.file as { path?: string } | null)?.path), all = files.length + steps.filter((s) => s.path).length + sent.length; let done = 0;
  const take = async (bucket: 'things' | 'talks', path: string, name: string) => { try { await zip.add(name, await o.read(await o.url(bucket, path))); return true; } catch { missed.push(name); return false; } finally { o.step?.(++done, all); } };
  const page: string[] = [], used = new Set<string>();
  for (const [i, t] of things.entries()) {
    const dir = `works/${String(i + 1).padStart(2, '0')} ${safeName(t.title)}`, shown: string[] = [];
    for (const [n, f] of files.filter((x) => x.thing_id === t.id).entries()) {
      let name = `${dir}/${n + 1}${f.label ? ` ${safeName(f.label)}` : ''}.${extOf(f.path, f.kind)}`; while (used.has(name)) name = name.replace(/(\.\w+)$/, '_$1'); used.add(name);
      if (!(await take('things', f.path, name))) continue;
      const src = esc(name.split('/').map(encodeURIComponent).join('/')); shown.push(f.kind === 'image' ? `<img src="${src}" alt="">` : f.kind === 'audio' ? `<audio controls src="${src}"></audio>` : f.kind === 'video' ? `<video controls src="${src}"></video>` : `<a href="${src}">${esc(f.label || name)}</a>`);
    }
    page.push(`<article><h2>${esc(t.title)}</h2><p>${esc([t.craft, t.body].filter(Boolean).join('. '))}</p>${shown.join('')}${t.how ? `<p>${esc(t.how)}</p>` : ''}${t.tools ? `<p>${esc(t.tools)}</p>` : ''}<small>${t.created_at.slice(0, 10)}</small></article>`);
  }
  for (const [i, s] of steps.entries()) if (s.path) await take('things', s.path, `path/${String(i + 1).padStart(3, '0')} ${safeName(things.find((t) => t.id === s.thing_id)?.title ?? '', 'вещь')}.${extOf(s.path, s.kind)}`);
  for (const [i, m] of sent.entries()) { const f = m.file as { path: string; name?: string }; await take('talks', f.path, `messages/${String(i + 1).padStart(3, '0')} ${safeName(f.name ?? '', 'файл').replace(/\.\w{1,5}$/, '')}.${extOf(f.path, m.kind)}`); }
  const data = { app: o.app, made_at: new Date().toISOString(), profile, settings: account, world, topics, marks, things: things.map((t: Row<'things'>) => ({ ...t, files: files.filter((f) => f.thing_id === t.id) })), songs, replies, answers, saves, hooks, messages, steps, credits, signed, people: ties, crews: crews.map((c) => ({ name: c.name, part: crew_members.find((m) => m.crew_id === c.id)?.part ?? '', joined: crew_members.some((m) => m.crew_id === c.id && m.ok) })), missed };
  await zip.add('data.json', JSON.stringify(data, null, 2));
  await zip.add('index.html', `<!doctype html><html lang="uk"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(profile?.name ?? '')}</title><style>body{font:17px/1.5 system-ui;max-width:680px;margin:32px auto;padding:0 16px}img,video{max-width:100%;display:block;margin:12px 0}article{margin:0 0 56px}small{color:#666}p{white-space:pre-line}</style><h1>${esc(profile?.name ?? '')}</h1>${page.join('')}</html>`);
  await zip.end();
  return missed;
}
