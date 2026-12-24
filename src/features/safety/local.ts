// Подставной режим: то же, что делает миграция safety, но в памяти телефона.
import type { Json, ReportReason, Row } from '@/core/db/types';
import { SCHEMA, DbError, type Table } from '@/core/db/types';
import { localHide, localRpc, type LocalLook, type LocalTools } from '@/core/db/local';
import { hidesAtOnce, urgencyOf, type Action, type Kind } from './model';

export interface Hold { until: string | null; decision: string | null; rule: ReportReason | null; words: string | null; title: string | null; at: string; appeal: 'open' | 'sent' | 'done' | 'late'; reply: string | null }
declare module '@/core/db/types' {
  interface Rpcs {
    report: { args: { kind: Kind; target: string; reason: ReportReason; words?: string; extra?: string }; result: null };
    decide: { args: { report: string; action: Action; rule: ReportReason; words: string }; result: string };
    appeal: { args: { decision: string; words: string }; result: null };
    review_appeal: { args: { decision: string; yes: boolean; words: string }; result: null };
    give_back: { args: { decision: string }; result: null };
    my_hold: { args: Record<string, never>; result: Hold | null };
    my_blocks: { args: Record<string, never>; result: { id: string; name: string; created_at: string }[] };
    shared_files: { args: Record<string, never>; result: string[] };
    delete_account: { args: Record<string, never>; result: null };
    add_device: { args: { token: string }; result: null };
    drop_device: { args: { token: string }; result: null };
  }
}

const blocked = ({ rows, me }: LocalLook, other: string | null) => !!me && !!other && other !== me && rows('blocks').some((b) => (b.owner_id === me && b.blocked_id === other) || (b.owner_id === other && b.blocked_id === me));
const isMod = ({ rows, me }: LocalLook) => rows('moderators').some((m) => m.id === me);
const out = (look: LocalLook, person: string) => person !== look.me && look.rows('profiles').find((p) => p.id === person)?.status === 'suspended';
const isHeld = (look: LocalLook, kind: Kind, id: string) => look.rows('held').some((h) => h.kind === kind && h.target_id === id);
const closedToGuests = (look: LocalLook, person: string) => !look.me && ((look.rows('accounts').find((a) => a.id === person)?.settings as { privacy?: { guests?: boolean } } | undefined)?.privacy?.guests === false);
localHide('profiles', (p, look) => blocked(look, p.id) || (out(look, p.id) && !isMod(look)) || closedToGuests(look, p.id));
localHide('things', (t, look) => (t.state !== 'live' && t.author_id !== look.me && !isMod(look)) || blocked(look, t.author_id) || (out(look, t.author_id) && !isMod(look)) || closedToGuests(look, t.author_id));
localHide('replies', (r, look) => r.author_id !== look.me && (blocked(look, r.author_id) || isHeld(look, 'reply', r.id)));
localHide('messages', (m, look) => m.author_id !== look.me && isHeld(look, 'message', m.id));
localHide('wave_people', (w, look) => w.profile_id !== look.me && !isMod(look) && look.rows('held').some((h) => h.kind === 'beside' && h.target_id === w.profile_id && h.was === w.wave_id));
localHide('circles', (c, look) => !isMod(look) && isHeld(look, 'circle', c.id));
localHide('circle_meets', (m, look) => m.author_id !== look.me && !isMod(look) && isHeld(look, 'meet', m.id));
localHide('reports', (r, look) => !isMod(look) || r.about_id === look.me);
localHide('decisions', (d, look) => !isMod(look) || d.about_id === look.me);

type Snap = { [k: string]: Json | undefined };
function target({ rows, me }: LocalTools, kind: Kind, id: string, wave?: string): { about: string | null; snap: Snap } {
  let about: string | null = null, snap: Snap | null = null;
  if (kind === 'thing') { const t = rows('things').find((x) => x.id === id && x.state === 'live'); if (t) { about = t.author_id; snap = { title: t.title, body: t.body, how: t.how, tools: t.tools, files: rows('thing_files').filter((f) => f.thing_id === id).map((f) => ({ path: f.thumb_path ?? f.path, kind: f.kind })) }; } }
  if (kind === 'person') { const p = rows('profiles').find((x) => x.id === id); if (p) { about = id; snap = { title: p.name, handle: p.handle, body: [p.can, p.near, p.focus].filter(Boolean).join(' · ') }; } }
  if (kind === 'reply') { const r = rows('replies').find((x) => x.id === id); if (r) { about = r.author_id; snap = { body: r.body, thing: r.thing_id, title: rows('things').find((t) => t.id === r.thing_id)?.title }; } }
  if (kind === 'message') { const m = rows('messages').find((x) => x.id === id); if (m) { about = m.author_id; snap = { body: m.body, file: m.kind, path: (m.file as { path?: string } | null)?.path, before: rows('messages').filter((x) => x.talk_id === m.talk_id && x.created_at < m.created_at && !x.gone_at).sort((a, b) => (a.created_at < b.created_at ? -1 : 1)).slice(-8).map((x) => ({ by: x.author_id, body: x.body })) }; } }
  if (kind === 'credit') { const c = rows('credits').find((x) => x.id === id); if (c) { about = c.by_id; snap = { title: rows('things').find((t) => t.id === c.thing_id)?.title, body: c.body, thing: c.thing_id }; } }
  if (kind === 'step') { const s = rows('thing_steps').find((x) => x.id === id); if (s) { about = s.by_id; snap = { title: rows('things').find((t) => t.id === s.thing_id)?.title, body: s.body, thing: s.thing_id, files: s.path ? [{ path: s.thumb_path ?? s.path, kind: s.kind }] : [] }; } }
  // Круги, встречи и «рядом»: таблицы соседнего направления, читаем по именам.
  const other = (table: string, fit: (r: Record<string, any>) => boolean) => (table in SCHEMA ? (rows(table as Table) as unknown as Record<string, any>[]).find(fit) : undefined);
  if (kind === 'circle') { const c = other('circles', (x) => x.id === id); if (c) snap = { title: c.name || rows('topics').find((t) => t.id === c.topic_id)?.name_uk, body: c.line }; }
  if (kind === 'meet') { const m = other('circle_meets', (x) => x.id === id); if (m) { about = m.author_id; snap = { title: m.title, body: [m.place, m.note].filter(Boolean).join(' · ') }; } }
  if (kind === 'beside') { const w = other('wave_people', (x) => x.profile_id === id && x.wave_id === wave); if (w) { about = id; snap = { title: rows('profiles').find((p) => p.id === id)?.name, body: [w.doing, w.made].filter(Boolean).join(' · '), wave, files: w.photo ? [{ path: w.photo, kind: 'image' }] : [] }; } }
  if (!snap || about === me()) throw new DbError('no_target');
  return { about, snap };
}
const notify = ({ db }: LocalTools, owner: string | null, kind: string, data: Snap) => (owner && owner !== null ? db.insert('notices', { owner_id: owner, kind, data }) : null);
async function hold({ db, rows }: LocalTools, kind: Kind, id: string) {
  if (kind === 'person' || kind === 'beside') return false;
  if (kind === 'thing' && rows('things').find((t) => t.id === id)?.state !== 'live') return false;
  await db.put('held', { kind, target_id: id, was: kind === 'thing' ? 'live' : '' });
  if (kind === 'thing') await db.update('things', { id }, { state: 'hidden' });
  return true;
}
async function release({ db, rows }: LocalTools, kind: Kind, id: string) {
  if (!rows('held').some((h) => h.kind === kind && h.target_id === id)) return;
  await db.remove('held', { kind, target_id: id });
  if (kind === 'thing') { const t = rows('things').find((x) => x.id === id), ok = rows('profiles').find((p) => p.id === t?.author_id)?.status === 'member'; await db.update('things', { id, state: 'hidden' }, { state: ok ? 'live' : 'draft' }); }
}
async function resume({ db, rows }: LocalTools, person: string) {
  const s = rows('suspensions').find((x) => x.id === person); if (!s) return;
  await db.remove('suspensions', { id: person }); await db.update('profiles', { id: person }, { status: s.was });
}
const needMod = ({ rows, me }: LocalTools) => { if (!isMod({ rows, me: me() })) throw new DbError('not_moderator'); };

localRpc('report', async ({ kind, target: id, reason, words = '', extra }, tools) => {
  const { db, me, rows } = tools, { about, snap } = target(tools, kind, id, extra), u = urgencyOf(reason);
  const member = rows('profiles').find((p) => p.id === me())?.status === 'member', cleared = rows('decisions').some((d) => d.kind === kind && d.target_id === id && d.action === 'keep');
  const hidden = hidesAtOnce(reason) && kind !== 'circle' && member && !cleared && (kind === 'beside' ? !!(await db.put('held', { kind, target_id: id, was: extra ?? '' })) : await hold(tools, kind, id));
  const old = rows('reports').find((r) => r.reporter_id === me() && r.kind === kind && r.target_id === id && r.state === 'open');
  if (old) await db.update('reports', { id: old.id }, { reason, words, urgency: Math.min(old.urgency, u), hidden: old.hidden || hidden });
  else await db.insert('reports', { kind, target_id: id, about_id: about, reporter_id: me(), reason, words, urgency: u, snapshot: snap, hidden });
  if (hidden) await notify(tools, about, 'held', { kind, title: snap.title });
  if (u === 1) for (const m of [...rows('moderators')]) if (m.id !== about && m.id !== me()) await notify(tools, m.id, 'urgent', { kind, reason });
  return null;
});
localRpc('decide', async ({ report, action, rule, words }, tools) => {
  needMod(tools); const { db, me, now, rows } = tools, r = rows('reports').find((x) => x.id === report && x.state === 'open');
  if (!r) throw new DbError('no_report');
  if (r.about_id === me() || r.reporter_id === me()) throw new DbError('other_moderator');
  const kind = r.kind as Kind, person = kind === 'person', stop = action === 'pause' || action === 'close';
  if ((action === 'hide' && person) || (stop && (!r.about_id || rows('moderators').some((m) => m.id === r.about_id)))) throw new DbError('bad_action');
  if (action !== 'keep' && !words.trim()) throw new DbError('need_words');
  const snap = r.snapshot as Snap, until = action === 'pause' ? new Date(Date.parse(now()) + 7 * 86_400_000).toISOString() : null, was = rows('held').some((h) => h.kind === kind && h.target_id === r.target_id);
  const d = await db.insert('decisions', { moderator_id: me(), about_id: r.about_id, about_name: rows('profiles').find((p) => p.id === r.about_id)?.name ?? '', kind, target_id: r.target_id, title: String(snap.title ?? snap.body ?? '').slice(0, 80), action, rule, words: words.trim(), until });
  if ((action === 'hide' || stop) && kind === 'beside') { await db.remove('wave_people', { profile_id: r.target_id, wave_id: String(snap.wave) }); await release(tools, kind, r.target_id); }
  else if (action === 'hide' || stop) await hold(tools, kind, r.target_id); else await release(tools, kind, r.target_id);
  if (stop && r.about_id) { const p = rows('profiles').find((x) => x.id === r.about_id); if (p) { await db.put('suspensions', { id: p.id, was: p.status === 'suspended' ? 'member' : p.status, until, decision_id: d.id }); await db.update('profiles', { id: p.id }, { status: 'suspended' }); } }
  if (action !== 'keep' || was) await notify(tools, r.about_id, { keep: 'kept', warn: 'warned', hide: 'removed', pause: 'paused', close: 'closed' }[action], { decision: d.id, kind, title: snap.title, rule, words: words.trim(), until });
  const same = rows('reports').filter((x) => x.kind === kind && x.target_id === r.target_id && x.state === 'open').map((x) => ({ ...x }));
  for (const x of same) { await db.update('reports', { id: x.id }, { state: 'done', decision_id: d.id }); await notify(tools, x.reporter_id, 'report_done', { acted: action !== 'keep', removed: (action === 'hide' || stop) && !person, kind }); }
  return d.id;
});
localRpc('appeal', async ({ decision, words }, { db, me, now, rows }) => {
  if (!words.trim()) throw new DbError('need_words');
  const d = rows('decisions').find((x) => x.id === decision && x.about_id === me() && x.action !== 'keep' && !x.appeal_at); if (!d) throw new DbError('no_appeal');
  Object.assign(d, { appeal_words: words.trim(), appeal_at: now() }); await db.update('decisions', { id: decision }, { appeal_at: d.appeal_at }); return null;
});
localRpc('review_appeal', async ({ decision, yes, words }, tools) => {
  needMod(tools); const { db, me, now, rows } = tools, d = rows('decisions').find((x) => x.id === decision && x.appeal_at && !x.appeal_done_at);
  if (!words.trim()) throw new DbError('need_words'); if (!d) throw new DbError('no_appeal');
  if (d.moderator_id === me() || d.about_id === me()) throw new DbError('other_moderator');
  await db.update('decisions', { id: decision }, { appeal_by: me(), appeal_yes: yes, appeal_reply: words.trim(), appeal_done_at: now() });
  if (yes) { if (d.about_id && rows('suspensions').some((s) => s.id === d.about_id && s.decision_id === d.id)) await resume(tools, d.about_id); await release(tools, d.kind as Kind, d.target_id); }
  await notify(tools, d.about_id, 'appeal_done', { decision, yes, words: words.trim(), title: d.title }); return null;
});
localRpc('give_back', async ({ decision }, tools) => {
  needMod(tools); const { db, me, now, rows } = tools, d = rows('decisions').find((x) => x.id === decision && !x.about_id && x.action === 'hide' && !x.appeal_done_at); if (!d) throw new DbError('no_report');
  await db.update('decisions', { id: decision }, { appeal_by: me(), appeal_yes: true, appeal_done_at: now() }); await release(tools, d.kind as Kind, d.target_id); return null;
});
localRpc('my_hold', async (_, tools) => {
  const { me, now, rows } = tools, s = rows('suspensions').find((x) => x.id === me()); if (!s) return null;
  if (s.until && s.until <= now()) { await resume(tools, me()); return null; }
  const d = rows('decisions').find((x) => x.id === s.decision_id);
  return { until: s.until, decision: d?.id ?? null, rule: d?.rule ?? null, words: d?.words ?? null, title: d?.title ?? null, at: s.created_at, appeal: d?.appeal_done_at ? 'done' : d?.appeal_at ? 'sent' : d ? 'open' : 'late', reply: d?.appeal_reply ?? null };
});
localRpc('my_blocks', (_, { me, rows }) => rows('blocks').filter((b) => b.owner_id === me()).map((b) => ({ id: b.blocked_id, name: rows('profiles').find((p) => p.id === b.blocked_id)?.name ?? '', created_at: b.created_at })));
const heir = (rows: LocalTools['rows'], t: Row<'things'>) => rows('thing_authors').find((a) => a.thing_id === t.id && a.ok && a.profile_id !== t.author_id && rows('profiles').some((p) => p.id === a.profile_id && p.status === 'member'))?.profile_id;
localRpc('shared_files', (_, { me, rows }) => rows('things').filter((t) => t.author_id === me() && t.state === 'live' && heir(rows, t)).flatMap((t) => rows('thing_files').filter((f) => f.thing_id === t.id).flatMap((f) => [f.path, ...(f.thumb_path ? [f.thumb_path] : [])]).concat(rows('thing_steps').filter((s) => s.thing_id === t.id && s.by_id === me()).flatMap((s) => [s.path, s.thumb_path].filter((x) => x !== null)))));
localRpc('delete_account', async (_, { db, me, rows }) => {
  const id = me();
  for (const t of rows('things').filter((x) => x.author_id === id && x.state === 'live')) { const next = heir(rows, t); if (next) { await db.update('things', { id: t.id }, { author_id: next }); await db.remove('thing_authors', { thing_id: t.id, profile_id: next }); await db.update('thing_steps', { thing_id: t.id, by_id: id }, { by_id: next }); } }
  const gone = rows('things').filter((t) => t.author_id === id).map((t) => t.id), tables = Object.keys(SCHEMA) as Table[];
  for (const table of tables) {
    const cols = SCHEMA[table].columns as string[]; if (['reports', 'decisions', 'held'].includes(table)) continue;
    if (cols.includes('thing_id') && !['talks', 'marks'].includes(table) && gone.length) await db.remove(table, { thing_id: { in: gone } } as never);
    for (const c of ['author_id', 'owner_id', 'profile_id', 'blocked_id', 'from_id', 'by_id', 'about_id']) if (cols.includes(c)) await db.remove(table, { [c]: id } as never);
  }
  for (const table of ['moderators', 'accounts', 'worlds', 'suspensions', 'profiles'] as const) await db.remove(table, { id });
  return null;
});
localRpc('add_device', () => null);
localRpc('drop_device', () => null);
