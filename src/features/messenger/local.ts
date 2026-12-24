// Подставной сервер: то же, что делает миграция мессенджера.
import { afterInsert, localHide, localRpc } from '@/core/db/local';
import { DbError, type Row } from '@/core/db/types';
import type { TalkRow } from './types';

// Заблокированных не видно и в разговоре круга.
localHide('messages', (m, { rows, me }) => rows('blocks').some((b) => (b.owner_id === me && b.blocked_id === m.author_id) || (b.owner_id === m.author_id && b.blocked_id === me)));

localRpc('my_talks', async (_, { db, me }) => {
  const mine = await db.list('talk_members', { where: { profile_id: me() } }), out: TalkRow[] = [], shut = await db.list('blocks');
  for (const m of mine) {
    const t = await db.one('talks', { id: m.talk_id }); if (!t) continue;
    const other = t.kind === 'direct' ? (await db.list('talk_members', { where: { talk_id: t.id, profile_id: { neq: me() } } }))[0]?.profile_id : null;
    if (t.kind === 'direct' && (!other || shut.some((b) => (b.owner_id === me() && b.blocked_id === other) || (b.owner_id === other && b.blocked_id === me())))) continue;
    const all = await db.list('messages', { where: { talk_id: t.id }, order: [['created_at', 'desc']] }), l = all[0];
    out.push({
      id: t.id, kind: t.kind, state: t.state, thing_id: t.thing_id, created_by: t.created_by, last_at: t.last_at, other_id: other ?? null, accepted: m.accepted,
      last: l ? { id: l.id, author_id: l.author_id, kind: l.kind, body: l.body.slice(0, 140), gone: !!l.gone_at, at: l.created_at, marked: !!l.anchor } : null,
      fresh: all.some((x) => x.author_id !== me() && !x.gone_at && (!m.read_at || x.created_at > m.read_at)),
    });
  }
  return out.sort((a, b) => (a.last_at < b.last_at ? 1 : -1));
});
localRpc('answer_talk', async ({ talk, yes }, { db, me }) => {
  const t = await db.one('talks', { id: talk, kind: 'direct' }); if (!t) throw new DbError('no_talk');
  await db.update('talk_members', { talk_id: talk, profile_id: me() }, { accepted: yes });
  const both = (await db.list('talk_members', { where: { talk_id: talk } })).every((m) => m.accepted), next: Row<'talks'>['state'] = !yes ? 'closed' : both ? 'open' : t.state === 'closed' ? 'closed' : 'asked';
  await db.update('talks', { id: talk }, { state: next });
  if (next === 'open' && t.state === 'asked' && t.created_by && t.created_by !== me()) await db.insert('notices', { owner_id: t.created_by, kind: 'talk_open', from_id: me(), thing_id: t.thing_id, data: { talk } });
  return null;
});
afterInsert('messages', async (m, { db }) => {
  const t = await db.one('talks', { id: m.talk_id, kind: 'direct', state: 'open' }); if (!t) return;
  for (const x of await db.list('talk_members', { where: { talk_id: t.id, profile_id: { neq: m.author_id } } })) {
    const had = await db.list('notices', { where: { owner_id: x.profile_id, kind: 'message', seen_at: null } });
    if (!had.some((n) => (n.data as { talk?: string }).talk === t.id)) await db.insert('notices', { owner_id: x.profile_id, kind: 'message', from_id: m.author_id, data: { talk: t.id } });
  }
});
