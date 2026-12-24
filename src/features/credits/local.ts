// Подставной сервер: то же, что делают миграции …_credits.sql и …_steps.sql. Точные права и пределы проверяет supabase/tests/credits.test.ts.
import { afterInsert, localHide, localRpc, type LocalLook } from '@/core/db/local';
import { DbError } from '@/core/db/types';
import { onTeam } from '@/features/ties';

declare module '@/core/db/types' {
  interface Rpcs {
    answer_author: { args: { thing: string; yes: boolean; part?: string }; result: null };
    write_credit: { args: { thing: string; about: string; body: string }; result: string };
    open_credit: { args: { credit: string }; result: null };
    drop_credit: { args: { credit: string }; result: null };
    order_steps: { args: { thing: string; steps: string[] }; result: null };
  }
}
/** Сколько ждут слова о другом, прежде чем их увидят все. */
export const WAIT_DAYS = 3;
export const STEPS_MAX = 30;

const isMod = ({ rows, me }: LocalLook) => rows('moderators').some((m) => m.id === me);
const held = ({ rows }: LocalLook, kind: string, id: string) => rows('held').some((h) => h.kind === kind && h.target_id === id);
/** Заблокирован, на паузе или закрыт от гостей: такого человека не показываем. */
const away = ({ rows, me }: LocalLook, who: string) => rows('blocks').some((b) => (b.owner_id === me && b.blocked_id === who) || (b.owner_id === who && b.blocked_id === me)) || rows('profiles').find((p) => p.id === who)?.status !== 'member'
  || (!me && (rows('accounts').find((a) => a.id === who)?.settings as { privacy?: { guests?: boolean } } | undefined)?.privacy?.guests === false);
localHide('credits', (c, look) => {
  if (!onTeam(look.rows, c.thing_id, c.by_id) || !onTeam(look.rows, c.thing_id, c.about_id)) return true;
  if (c.by_id === look.me) return false;
  if (held(look, 'credit', c.id)) return !isMod(look);
  return c.about_id !== look.me && (c.open_at > new Date().toISOString() || away(look, c.by_id) || away(look, c.about_id));
});
localHide('thing_steps', (s, look) => !onTeam(look.rows, s.thing_id, s.by_id) || (s.by_id !== look.me && !isMod(look) && (held(look, 'step', s.id) || away(look, s.by_id))));

afterInsert('thing_authors', async (a, { db, me }) => { if (a.profile_id !== me()) await db.insert('notices', { owner_id: a.profile_id, kind: 'credit_ask', from_id: me(), thing_id: a.thing_id }); });
localRpc('answer_author', async ({ thing, yes, part = '' }, { db, me, rows }) => {
  const my = me(), a = rows('thing_authors').find((x) => x.thing_id === thing && x.profile_id === my); if (!a || (!yes && a.ok)) throw new DbError('no_credit');
  await db.remove('notices', { owner_id: my, kind: 'credit_ask', thing_id: thing });
  if (!yes) { await db.remove('thing_authors', { thing_id: thing, profile_id: my }); return null; }
  const fresh = !a.ok; await db.update('thing_authors', { thing_id: thing, profile_id: my }, { ok: true, part: part.trim().slice(0, 60) });
  if (fresh) await db.insert('notices', { owner_id: rows('things').find((t) => t.id === thing)!.author_id, kind: 'credit_yes', from_id: my, thing_id: thing });
  return null;
});
localRpc('write_credit', async ({ thing, about, body }, tools) => {
  const { db, me, now, rows } = tools, my = me(), said = body.trim(); if (!said || said.length > 600) throw new DbError('need_words');
  if (!rows('things').some((t) => t.id === thing && t.state === 'live')) throw new DbError('no_thing');
  if (!onTeam(rows, thing, my) || !onTeam(rows, thing, about) || away({ rows, me: my }, about)) throw new DbError('no_person');
  const was = rows('credits').find((c) => c.thing_id === thing && c.by_id === my && c.about_id === about); if (was?.body === said) return was.id;
  if (was && held({ rows, me: my }, 'credit', was.id)) throw new DbError('hidden_by_moderator');
  const at = now(), next = { body: said, created_at: at, open_at: about === my ? at : new Date(Date.parse(at) + WAIT_DAYS * 86_400_000).toISOString() };
  const id = was ? was.id : (await db.insert('credits', { thing_id: thing, by_id: my, about_id: about, ...next })).id; if (was) await db.update('credits', { id }, next);
  if (about !== my) { await db.remove('notices', { owner_id: about, kind: 'credit', from_id: my, thing_id: thing }); await db.insert('notices', { owner_id: about, kind: 'credit', from_id: my, thing_id: thing, data: { credit: id } }); }
  return id;
});
localRpc('open_credit', async ({ credit }, { db, me, now, rows }) => {
  const c = rows('credits').find((x) => x.id === credit && x.about_id === me()); if (!c) throw new DbError('no_credit');
  const at = now(); if (c.open_at > at) await db.update('credits', { id: credit }, { open_at: at }); return null;
});
localRpc('drop_credit', async ({ credit }, { db, me, rows }) => {
  const c = rows('credits').find((x) => x.id === credit && x.by_id === me()); if (!c) throw new DbError('no_credit');
  const { about_id, thing_id } = c; await db.remove('credits', { id: credit }); await db.remove('notices', { owner_id: about_id, kind: 'credit', from_id: me(), thing_id }); return null;
});
localRpc('order_steps', async ({ thing, steps }, { db, me, rows }) => {
  if (!rows('things').some((t) => t.id === thing && t.author_id === me())) throw new DbError('forbidden');
  for (const [i, id] of steps.entries()) await db.update('thing_steps', { id, thing_id: thing }, { sort: i + 1 }); return null;
});
afterInsert('blocks', async (b, { db, rows }) => {
  for (const [x, y] of [[b.owner_id, b.blocked_id], [b.blocked_id, b.owner_id]]) {
    for (const a of rows('thing_authors').filter((z) => z.profile_id === x && !z.ok && rows('things').some((t) => t.id === z.thing_id && t.author_id === y))) await db.remove('thing_authors', { thing_id: a.thing_id, profile_id: x });
    await db.remove('notices', { owner_id: x, from_id: y, kind: { in: ['credit_ask', 'credit_yes', 'credit'] } });
  }
});
