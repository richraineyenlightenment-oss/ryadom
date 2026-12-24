// Серверные функции кругов и их замена для подставного режима. Настоящие лежат в supabase/migrations/…_circles.sql.
import { LIMITS } from '@/core/config';
import { afterInsert, localRpc, type LocalTools } from '@/core/db/local';
import { DbError } from '@/core/db/types';

declare module '@/core/db/types' {
  interface Rpcs {
    open_circle: { args: { topic: string; name?: string; line?: string }; result: string };
    join_circle: { args: { circle: string }; result: null };
    leave_circle: { args: { circle: string }; result: null };
    sit_down: { args: { circle?: string | null; doing?: string }; result: string };
  }
}
/** Меньше пяти минут до конца: садиться уже некуда, начинаем новую. */
export const LATE = 5 * 60_000;

async function member({ db, me }: LocalTools) { if (!(await db.one('profiles', { id: me(), status: 'member' }))) throw new DbError('not_member'); }

localRpc('open_circle', async ({ topic, name = '', line = '' }, { db, me }) => {
  if (!(await db.one('moderators', { id: me() }))) throw new DbError('forbidden');
  const talk = await db.insert('talks', { kind: 'circle', state: 'open' }), circle = await db.insert('circles', { topic_id: topic, name: name.trim(), line: line.trim(), talk_id: talk.id });
  await db.insert('circle_members', { circle_id: circle.id, profile_id: me() });
  return circle.id;
});
localRpc('join_circle', async ({ circle }, tools) => {
  const { db, me } = tools; await member(tools);
  const all = await db.list('circle_members', { where: { circle_id: circle } });
  if (all.some((m) => m.profile_id === me())) return null;
  if (all.length >= LIMITS.circle) throw new DbError('circle_full');
  await db.insert('circle_members', { circle_id: circle, profile_id: me() });
  return null;
});
localRpc('leave_circle', async ({ circle }, { db, me }) => {
  const c = await db.one('circles', { id: circle }); if (!c) return null;
  const [mine, meets] = await Promise.all([db.list('things', { where: { author_id: me() } }), db.list('circle_meets', { where: { circle_id: circle } })]);
  await db.remove('circle_things', { circle_id: circle, thing_id: { in: mine.map((t) => t.id) } });
  await db.remove('circle_meets', { circle_id: circle, author_id: me(), starts_at: { gt: new Date().toISOString() } });
  await db.remove('meet_people', { profile_id: me(), meet_id: { in: meets.map((m) => m.id) } });
  await db.remove('talk_members', { talk_id: c.talk_id, profile_id: me() });
  await db.remove('circle_members', { circle_id: circle, profile_id: me() });
  return null;
});
localRpc('sit_down', async ({ circle = null, doing = '' }, tools) => {
  const { db, me } = tools; await member(tools);
  if (circle && !(await db.one('circle_members', { circle_id: circle, profile_id: me() }))) throw new DbError('not_in_circle');
  const now = Date.now(), going = await db.list('waves', { where: { ends_at: { gt: new Date(now).toISOString() } }, order: [['ends_at', 'desc']] });
  const found = going.find((w) => w.circle_id === circle && Date.parse(w.ends_at) > now + LATE);
  await db.remove('wave_people', { profile_id: me(), wave_id: { in: going.filter((w) => w !== found).map((w) => w.id) } });
  const wave = found ?? await db.insert('waves', { circle_id: circle, ends_at: new Date(now + LIMITS.waveMinutes * 60_000).toISOString() });
  await db.put('wave_people', { wave_id: wave.id, profile_id: me(), doing: doing.trim() });
  return wave.id;
});
afterInsert('circle_members', async (m, { db }) => {
  const c = await db.one('circles', { id: m.circle_id });
  if (c) await db.put('talk_members', { talk_id: c.talk_id, profile_id: m.profile_id, accepted: true });
});
afterInsert('circle_meets', async (m, { db }) => {
  await db.put('meet_people', { meet_id: m.id, profile_id: m.author_id });
  for (const p of await db.list('circle_members', { where: { circle_id: m.circle_id, profile_id: { neq: m.author_id } } })) await db.insert('notices', { owner_id: p.profile_id, kind: 'circle_meet', from_id: m.author_id, data: { circle: m.circle_id, meet: m.id, title: m.title } });
});
