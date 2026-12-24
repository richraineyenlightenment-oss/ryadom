// Подставной сервер: то же, что делает миграция …_ties.sql. Точные правила прав и пределов проверяет supabase/tests/ties.test.ts.
import { afterInsert, localHide, localRpc, type LocalLook, type LocalTools } from '@/core/db/local';
import { DbError, type Row } from '@/core/db/types';

export type TieKind = 'friend' | 'inspires' | 'learn' | 'teach' | 'together';
export type Match = 'learn' | 'teach' | 'together';
export interface Person { person: string; /** yes: согласны оба, sent: позвал я, asked: зовут меня. */ friend: 'yes' | 'sent' | 'asked' | null; inspires: boolean; told: boolean; learn: boolean; teach: boolean; together: boolean; /** Что совпало с двух сторон. */ matched: Match[]; /** Общая команда или подтверждённая общая вещь. */ crew: boolean }
declare module '@/core/db/types' {
  interface Rpcs {
    set_tie: { args: { person: string; kind: TieKind; yes: boolean; told?: boolean }; result: 'off' | 'set' | 'both' };
    my_people: { args: Record<string, never>; result: Person[] };
    my_audience: { args: Record<string, never>; result: { total: number; told: string[] }[] };
    start_crew: { args: { name: string; thing?: string | null }; result: string };
    ask_crew: { args: { crew: string; person: string }; result: null };
    answer_crew: { args: { crew: string; yes: boolean }; result: null };
    leave_crew: { args: { crew: string; person?: string | null }; result: null };
  }
}
export const CREW_MAX = 12;
type Rows = LocalLook['rows'];
const BACK: Record<TieKind, TieKind> = { friend: 'friend', inspires: 'inspires', learn: 'teach', teach: 'learn', together: 'together' };
const blocked = (rows: Rows, a: string, b: string) => rows('blocks').some((x) => (x.owner_id === a && x.blocked_id === b) || (x.owner_id === b && x.blocked_id === a));
const member = (rows: Rows, id: string) => rows('profiles').some((p) => p.id === id && p.status === 'member');
const has = (rows: Rows, a: string, b: string, kind: TieKind) => rows('ties').some((t) => t.owner_id === a && t.person_id === b && t.kind === kind);
const inCrew = (rows: Rows, crew: string, who: string | null) => rows('crew_members').some((m) => m.crew_id === crew && m.profile_id === who && m.ok);

localHide('ties', (t, { me }) => t.owner_id !== me);
localHide('crews', (c, { rows, me }) => !rows('crew_members').some((m) => m.crew_id === c.id && m.profile_id === me));
localHide('crew_members', (m, { rows, me }) => !rows('crew_members').some((x) => x.crew_id === m.crew_id && x.profile_id === me));
localHide('thing_authors', (a, { rows, me }) => !a.ok && a.profile_id !== me && !rows('things').some((t) => t.id === a.thing_id && t.author_id === me));

/** На кого подписан тот, кто вошёл: вдохновляют и у кого учусь. В SQL это private.feed_followed(me). */
export const followed = ({ rows, me }: LocalTools) => [...new Set(rows('ties').filter((t) => t.owner_id === me() && (t.kind === 'inspires' || t.kind === 'learn')).map((t) => t.person_id))];
/** Дружба, подтверждённая с двух сторон. В SQL это private.friends(). */
export const friends = ({ rows, me }: LocalTools) => rows('ties').filter((t) => t.owner_id === me() && t.kind === 'friend' && has(rows, t.person_id, me(), 'friend') && !blocked(rows, me(), t.person_id)).map((t) => t.person_id);
/** Делал эту вещь: автор или подтвердивший соавтор. В SQL это private.on_team(вещь, кто). */
export const onTeam = (rows: Rows, thing: string, who: string) => rows('things').some((t) => t.id === thing && t.author_id === who) || rows('thing_authors').some((a) => a.thing_id === thing && a.profile_id === who && a.ok);

function check({ rows, me }: LocalTools, person: string, asks: boolean) {
  if (!member(rows, me())) throw new DbError('not_member');
  if (person === me() || blocked(rows, me(), person) || !member(rows, person)) throw new DbError('no_person');
  if (!asks || has(rows, person, me(), 'friend')) return;
  const shut = (rows('accounts').find((a) => a.id === person)?.settings as { privacy?: { talks?: boolean } } | undefined)?.privacy?.talks === false;
  if (shut && direct(rows, me(), person)?.state !== 'open') throw new DbError('talks_closed');
}
const direct = (rows: Rows, a: string, b: string) => rows('talks').find((t) => t.kind === 'direct' && [a, b].every((x) => rows('talk_members').some((m) => m.talk_id === t.id && m.profile_id === x)));
async function openTalk({ db, rows, me }: LocalTools, person: string) {
  const t = direct(rows, me(), person);
  if (!t) { const made = await db.insert('talks', { state: 'open' }); for (const profile_id of [me(), person]) await db.insert('talk_members', { talk_id: made.id, profile_id, accepted: true }); return; }
  if (t.state === 'asked' || (t.state === 'closed' && rows('talk_members').some((m) => m.talk_id === t.id && m.profile_id === person && m.accepted))) { await db.update('talk_members', { talk_id: t.id }, { accepted: true }); await db.update('talks', { id: t.id }, { state: 'open' }); }
}
const tell = async ({ db, me }: LocalTools, owner_id: string | null, kind: string, data: Row<'notices'>['data'] = {}) => { if (owner_id && owner_id !== me()) await db.insert('notices', { owner_id, kind, from_id: me(), data }); };

localRpc('set_tie', async ({ person, kind, yes, told = false }, tools) => {
  const { db, rows, me } = tools, my = me(), mine = has(rows, my, person, kind), theirs = kind !== 'inspires' && has(rows, person, my, BACK[kind]);
  if (!yes) {
    // Здесь «не сейчас» просто убирает просьбу. На сервере просивший об этом не узнаёт.
    if (kind === 'friend' && theirs) { await db.remove('ties', { owner_id: person, person_id: my, kind }); await db.remove('notices', { owner_id: my, from_id: person, kind: 'friend_ask' }); }
    await db.remove('ties', { owner_id: my, person_id: person, kind });
    if (kind === 'friend' || kind === 'inspires') await db.remove('notices', { owner_id: person, from_id: my, kind: kind === 'friend' ? 'friend_ask' : 'inspires' });
    return 'off';
  }
  check(tools, person, kind === 'friend');
  const was = rows('ties').find((t) => t.owner_id === my && t.person_id === person && t.kind === kind)?.told ?? false;
  await db.put('ties', { owner_id: my, person_id: person, kind, told: kind === 'inspires' && told });
  if (kind === 'inspires') { if (told && !was) await tell(tools, person, 'inspires'); if (!told) await db.remove('notices', { owner_id: person, from_id: my, kind: 'inspires' }); return 'set'; }
  if (mine) return theirs ? 'both' : 'set';
  if (!theirs) { if (kind === 'friend') await tell(tools, person, 'friend_ask'); return 'set'; }
  if (kind === 'friend') await db.remove('notices', { owner_id: my, from_id: person, kind: 'friend_ask' });
  await openTalk(tools, person); await tell(tools, person, kind === 'friend' ? 'friend_yes' : 'match', kind === 'friend' ? {} : { tie: BACK[kind] });
  return 'both';
});
localRpc('my_people', (_, { rows, me }) => {
  const my = me(); if (!member(rows, my)) return [];
  const crews = rows('crew_members').filter((m) => m.profile_id === my && m.ok).map((m) => m.crew_id), works = [...new Set([...rows('things').filter((t) => t.author_id === my).map((t) => t.id), ...rows('thing_authors').filter((a) => a.profile_id === my && a.ok).map((a) => a.thing_id)])];
  const made = new Set([...rows('crew_members').filter((m) => m.ok && crews.includes(m.crew_id)).map((m) => m.profile_id), ...rows('thing_authors').filter((a) => a.ok && works.includes(a.thing_id)).map((a) => a.profile_id), ...rows('thing_authors').filter((a) => a.ok && a.profile_id === my).flatMap((a) => rows('things').find((t) => t.id === a.thing_id)?.author_id ?? [])]);
  const ids = new Set([...rows('ties').flatMap((t) => (t.owner_id === my ? t.person_id : t.person_id === my && t.kind === 'friend' ? t.owner_id : [])), ...made]);
  const name = (id: string) => rows('profiles').find((p) => p.id === id)?.name ?? '';
  return [...ids].filter((id) => id !== my && member(rows, id) && !blocked(rows, my, id)).sort((a, b) => name(a).localeCompare(name(b)) || (a < b ? -1 : 1)).map((person): Person => {
    const on = (k: TieKind) => has(rows, my, person, k), back = has(rows, person, my, 'friend');
    return { person, friend: on('friend') ? (back ? 'yes' : 'sent') : back ? 'asked' : null, inspires: on('inspires'), told: rows('ties').some((t) => t.owner_id === my && t.person_id === person && t.told), learn: on('learn'), teach: on('teach'), together: on('together'), matched: (['learn', 'teach', 'together'] as const).filter((k) => on(k) && has(rows, person, my, BACK[k])), crew: made.has(person) };
  });
});
localRpc('my_audience', (_, { rows, me }) => { const all = rows('ties').filter((t) => t.person_id === me() && t.kind === 'inspires' && member(rows, t.owner_id) && !blocked(rows, me(), t.owner_id)); return [{ total: all.length, told: all.filter((t) => t.told).map((t) => t.owner_id) }]; });

localRpc('start_crew', async ({ name, thing = null }, { db, rows, me }) => {
  if (!member(rows, me())) throw new DbError('not_member'); if (!name.trim()) throw new DbError('need_words');
  const talk = await db.insert('talks', { kind: 'circle', state: 'open', thing_id: thing }), crew = await db.insert('crews', { name: name.trim(), thing_id: thing, talk_id: talk.id, created_by: me() });
  await db.insert('crew_members', { crew_id: crew.id, profile_id: me(), ok: true }); await db.insert('talk_members', { talk_id: talk.id, profile_id: me(), accepted: true });
  return crew.id;
});
localRpc('ask_crew', async ({ crew, person }, tools) => {
  const { db, rows, me } = tools; if (!inCrew(rows, crew, me())) throw new DbError('no_crew'); check(tools, person, true);
  const all = rows('crew_members').filter((m) => m.crew_id === crew); if (all.some((m) => m.profile_id === person)) return null; if (all.length >= CREW_MAX) throw new DbError('crew_full');
  await db.insert('crew_members', { crew_id: crew, profile_id: person, asked_by: me() }); await tell(tools, person, 'crew_ask', { crew, title: rows('crews').find((c) => c.id === crew)!.name });
  return null;
});
const dropAsk = async ({ db, rows }: LocalTools, owner: string, crew: string) => { for (const n of rows('notices').filter((x) => x.owner_id === owner && x.kind === 'crew_ask' && (x.data as { crew?: string }).crew === crew)) await db.remove('notices', { id: n.id }); };
localRpc('answer_crew', async ({ crew, yes }, tools) => {
  const { db, rows, me } = tools, my = me(), ask = rows('crew_members').find((m) => m.crew_id === crew && m.profile_id === my && !m.ok), c = rows('crews').find((x) => x.id === crew); if (!ask || !c) throw new DbError('no_crew');
  await dropAsk(tools, my, crew);
  if (!yes) { await db.remove('crew_members', { crew_id: crew, profile_id: my }); return null; }
  await db.update('crew_members', { crew_id: crew, profile_id: my }, { ok: true }); await db.put('talk_members', { talk_id: c.talk_id, profile_id: my, accepted: true }); await tell(tools, ask.asked_by, 'crew_yes', { crew, title: c.name });
  return null;
});
localRpc('leave_crew', async ({ crew, person }, tools) => {
  const { db, rows, me } = tools, who = person ?? me(), c = rows('crews').find((x) => x.id === crew), m = rows('crew_members').find((x) => x.crew_id === crew && x.profile_id === who);
  if (!c || !m || (who !== me() && !(inCrew(rows, crew, me()) && ((!m.ok && m.asked_by === me()) || c.created_by === me())))) throw new DbError('no_crew');
  await dropAsk(tools, who, crew); await db.remove('crew_members', { crew_id: crew, profile_id: who }); await db.remove('talk_members', { talk_id: c.talk_id, profile_id: who });
  const left = rows('crew_members').filter((x) => x.crew_id === crew && x.ok).sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
  if (!left.length) { for (const x of rows('crew_members').filter((y) => y.crew_id === crew)) { await dropAsk(tools, x.profile_id, crew); await db.remove('crew_members', { crew_id: crew, profile_id: x.profile_id }); } await db.remove('crews', { id: crew }); await db.remove('talks', { id: c.talk_id }); }
  else if (c.created_by === who) await db.update('crews', { id: crew }, { created_by: left[0].profile_id });
  return null;
});
afterInsert('blocks', async (b, { db }) => {
  for (const [x, y] of [[b.owner_id, b.blocked_id], [b.blocked_id, b.owner_id]]) { await db.remove('ties', { owner_id: x, person_id: y }); await db.remove('crew_members', { profile_id: x, asked_by: y, ok: false }); await db.remove('notices', { owner_id: x, from_id: y, kind: { in: ['friend_ask', 'friend_yes', 'inspires', 'match', 'crew_ask', 'crew_yes'] } }); }
});
afterInsert('messages', async (m, { db, rows }) => {
  const c = rows('crews').find((x) => x.talk_id === m.talk_id); if (!c) return;
  for (const x of rows('crew_members').filter((y) => y.crew_id === c.id && y.ok && y.profile_id !== m.author_id)) if (!rows('notices').some((n) => n.owner_id === x.profile_id && n.kind === 'message' && !n.seen_at && (n.data as { talk?: string }).talk === m.talk_id)) await db.insert('notices', { owner_id: x.profile_id, kind: 'message', from_id: m.author_id, data: { talk: m.talk_id } });
});
