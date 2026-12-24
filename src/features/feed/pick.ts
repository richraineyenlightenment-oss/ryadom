// Порции ленты. Повторяет функцию feed_more() из миграции 20261225040100_feed_stream.sql, их сверяет supabase/tests/feed.test.ts.
// Сигналы только осознанные: связь, разговор, след, ответ, сохранение, темы. Время просмотра сюда не попадает, его нигде нет.
import { afterInsert, localRpc, type LocalTools } from '@/core/db/local';
import { DbError, type Row } from '@/core/db/types';
import { followed, friends, onTeam } from '@/features/ties/local';
import { linkRoot, rootOf } from './twins';

export type Why = 'follow' | 'known' | 'mark' | 'wrote' | 'kept' | 'topic' | 'asks' | 'first' | 'far' | 'new' | 'rising' | 'praised' | 'again';
export type Stage = 'new' | 'rising' | 'praised' | 'plain';
export interface Pick { why: Why; topic: string | null }
export interface Kin { person: string; topics: string[]; things: string[] }
export interface Score { hooks: number; shown: number; /** Та же вещь, выложенная раньше: счёт общий. */ twin: string | null }
declare module '@/core/db/types' {
  interface Rpcs {
    feed_more: { args: { anew: boolean; upto: number }; result: number };
    hook: { args: { thing: string }; result: boolean };
    thing_score: { args: { thing: string }; result: Score[] };
    fresh_names: { args: Record<string, never>; result: string[] };
    vibe: { args: { tone: string | null; topics: string[] }; result: string[] };
    kin: { args: { topic: string | null }; result: Kin[] };
    publish: { args: { thing: string }; result: null };
  }
}

export const PORTION = 8, PER_DAY = 3, HOOKS = 20;
/** Свои, новое, набирает, признано, близкая тема, неожиданное. */
const SHARES = [[3, 2, 1, 1, 0, 1], [2, 2, 1, 1, 1, 1], [1, 2, 1, 1, 0, 3]];
const at = (iso: string | null) => (iso ? Date.parse(iso) : 0);
const newer = (a: { id: string; live_at: string | null }, b: { id: string; live_at: string | null }) => at(b.live_at) - at(a.live_at) || (a.id < b.id ? -1 : 1);

async function myTopics({ db, me }: LocalTools) {
  const own = await db.list('things', { where: { author_id: me(), state: 'live' } });
  return new Set([...(await db.list('profile_topics', { where: { profile_id: me() } })), ...(await db.list('thing_topics', { where: { thing_id: { in: own.map((t) => t.id) } } }))].map((x) => x.topic_id));
}
async function hidden({ db, me }: LocalTools) {
  const b = await db.list('blocks'); return new Set(b.filter((x) => x.owner_id === me() || x.blocked_id === me()).map((x) => (x.owner_id === me() ? x.blocked_id : x.owner_id)));
}
const members = async ({ db }: LocalTools) => new Set((await db.list('profiles', { where: { status: 'member' } })).map((p) => p.id));

interface Chosen { id: string; why: Why; topic: string | null; cup: 'fans' | 'strangers' | null }
async function choose(tools: LocalTools, reach: number): Promise<Chosen[]> {
  const { db, me, rows } = tools, my = me(), all = await db.list('things', { where: { state: 'live' } }), author = new Map(all.map((t) => [t.id, t.author_id])), root = (id: string) => rootOf(rows, id);
  const [replies, saves, marks, shown, less, joint, topics, on, known, block, member, mineAll] = await Promise.all([
    db.list('replies'), db.list('saves', { where: { owner_id: my } }), db.list('marks', { where: { owner_id: my } }), db.list('feed_picks', { where: { owner_id: my } }), db.list('feed_less', { where: { owner_id: my } }),
    db.list('thing_authors', { where: { profile_id: my, ok: true } }), db.list('topics'), db.list('thing_topics'), db.rpc('known_people', {}), hidden(tools), members(tools), myTopics(tools)]);
  const follow = new Set(followed(tools)), pals = new Set(friends(tools)), hooks = rows('feed_hooks').filter((h) => h.owner_id === my), scores = new Map(rows('feed_scores').map((s) => [s.root, s]));
  const lessTopic = new Set(less.flatMap((l) => l.topic_id ?? [])), lessWho = new Set(less.flatMap((l) => l.person_id ?? [])), mine = new Set([...mineAll].filter((x) => !lessTopic.has(x)));
  const skip = new Set([...shown, ...saves, ...hooks, ...replies.filter((r) => r.author_id === my), ...joint].map((x) => root(x.thing_id)));
  const wrote = new Set(replies.filter((r) => r.author_id === my).map((r) => author.get(r.thing_id))), kept = new Set(saves.map((s) => author.get(s.thing_id))), marked = new Set(marks.map((m) => m.from_id)), answered = new Set(rows('replies').map((r) => r.thing_id));
  const order = new Map([...topics].sort((a, b) => a.sort - b.sort || (a.id < b.id ? -1 : 1)).map((t, i) => [t.id, i])), topicsOf = new Map<string, string[]>();
  for (const x of on) topicsOf.set(x.thing_id, [...(topicsOf.get(x.thing_id) ?? []), x.topic_id]);
  const works = (id: string) => all.filter((t) => t.author_id === id).length, had = (id: string) => shown.filter((s) => s.current && author.get(s.thing_id) === id).length;
  const latest = (t: Row<'things'>) => !all.some((o) => o.id !== t.id && root(o.id) === root(t.id) && (at(o.live_at) - at(t.live_at) || (o.id > t.id ? 1 : -1)) > 0);
  const byPal = new Set(rows('thing_authors').filter((a) => a.ok && pals.has(a.profile_id)).map((a) => a.thing_id));

  const named = all.filter((t) => t.author_id !== my && member.has(t.author_id) && !block.has(t.author_id) && !lessWho.has(t.author_id) && !skip.has(root(t.id)) && latest(t)).map((t) => {
    const its = topicsOf.get(t.id) ?? [], shared = its.filter((x) => mine.has(x)).sort((a, b) => order.get(a)! - order.get(b)!)[0] ?? null, asks = (t.want === 'look' || t.want === 'together') && !answered.has(t.id), who = t.author_id, stage = (t.stage ?? 'new') as Stage;
    const own: Why | null = follow.has(who) ? 'follow' : known.includes(who) || pals.has(who) ? 'known' : marked.has(who) ? 'mark' : wrote.has(who) ? 'wrote' : kept.has(who) ? 'kept' : null;
    const why: Why = own ?? (stage === 'new' ? (works(who) === 1 ? 'first' : 'new') : stage !== 'plain' ? stage : shared ? 'topic' : asks ? 'asks' : 'far');
    const cup: Chosen['cup'] = pals.has(who) || byPal.has(t.id) || onTeam(rows, t.id, my) ? null : follow.has(who) ? 'fans' : 'strangers';
    return { id: t.id, live_at: t.live_at, who, why, shared, cup, seen: scores.get(root(t.id))?.new_seen ?? 0, had: had(who), lessened: its.some((x) => lessTopic.has(x)), lane: own ? 0 : stage === 'new' ? 1 : stage === 'rising' ? 2 : stage === 'praised' ? 3 : shared ? 4 : 5, byAuthor: 0, n: 0 };
  });
  type N = (typeof named)[number];
  const count = new Map<string, number>(); let lessened = 0;
  // Внутри ряда оценка вверх не двигает. Новое идёт от того, что показали меньше.
  const lined = [...named].sort(newer).filter((x) => { x.byAuthor = (count.get(x.who) ?? 0) + 1; count.set(x.who, x.byAuthor); return !x.lessened || ++lessened === 1; }).sort((a, b) => a.byAuthor - b.byAuthor || a.had - b.had || (a.lane === 1 && b.lane === 1 ? a.seen - b.seen : 0) || newer(a, b));
  const size = [0, 0, 0, 0, 0, 0]; lined.forEach((x) => { x.n = ++size[x.lane]; });
  const fits = (x: N) => x.n <= SHARES[reach][x.lane];
  // Вторая вещь одного человека идёт только после первых вещей всех остальных: много работ не даёт больше места.
  return lined.sort((a, b) => a.byAuthor - b.byAuthor || Number(fits(b)) - Number(fits(a)) || (reach === 2 ? b.lane - a.lane : a.lane - b.lane) || a.n - b.n).slice(0, PORTION).sort((a, b) => a.n - b.n || a.lane - b.lane).map((x) => ({ id: x.id, why: x.why, topic: x.why === 'topic' ? x.shared : null, cup: x.cup }));
}

/** Счёт вещи без сервера только копится. Метку по нему ставит настоящая база: для неё нужны десятки людей. */
async function score({ db, rows }: LocalTools, thing: string, cup: string | null, seen: number, hooked: number) {
  if (!cup) return; const root = rootOf(rows, thing), s = rows('feed_scores').find((x) => x.root === root) ?? (await db.insert('feed_scores', { root, author_id: rows('things').find((t) => t.id === thing)!.author_id }));
  await db.update('feed_scores', { root }, cup === 'fans' ? { fans_seen: s.fans_seen + seen, fans_hooked: Math.max(0, s.fans_hooked + hooked) } : { new_seen: s.new_seen + seen, new_hooked: Math.max(0, s.new_hooked + hooked) });
}
// Экран может попросить порцию дважды подряд. Вторая ждёт первую, иначе вещи придут два раза.
let turn: Promise<unknown> = Promise.resolve();
const queue = <T>(run: () => Promise<T>): Promise<T> => { const mine = turn.then(run, run); turn = mine.catch(() => {}); return mine; };
localRpc('feed_more', ({ anew, upto }, tools) => queue(async () => {
  const { db, me } = tools, my = me(), taste = (await db.one('feed_tastes', { owner_id: my })) ?? (await db.insert('feed_tastes', { owner_id: my }));
  for (const p of await db.list('feed_picks', { where: { owner_id: my, current: true, counted: false, place: { lte: upto } } })) { await db.update('feed_picks', { owner_id: my, thing_id: p.thing_id }, { counted: true }); await score(tools, p.thing_id, p.cup, 1, 0); }
  const last = Math.max(0, ...(await db.list('feed_picks', { where: { owner_id: my } })).map((p) => p.place));
  if (anew) { await db.remove('feed_picks', { owner_id: my, current: true, counted: false }); await db.update('feed_picks', { owner_id: my, current: true }, { current: false }); }
  const list = await choose(tools, taste.reach);
  for (const [i, x] of list.entries()) await db.insert('feed_picks', { owner_id: my, thing_id: x.id, place: last + i + 1, why: x.why, topic_id: x.topic, cup: x.cup });
  if (list.length === PORTION) return PORTION;
  // Новое кончилось: дальше то, что было показано раньше всего. В оценку второй раз не идёт.
  const block = await hidden(tools), member = await members(tools), less = await db.list('feed_less', { where: { owner_id: my } }), on = await db.list('thing_topics'), live = new Map((await db.list('things', { where: { state: 'live' } })).map((t) => [t.id, t]));
  const was = (await db.list('feed_picks', { where: { owner_id: my, current: false }, order: [['place', 'asc'], ['thing_id', 'asc']] })).filter((p) => { const t = live.get(p.thing_id); return t && member.has(t.author_id) && !block.has(t.author_id) && !less.some((l) => l.person_id === t.author_id || on.some((o) => o.thing_id === t.id && o.topic_id === l.topic_id)); }).slice(0, PORTION - list.length);
  for (const [i, p] of was.entries()) await db.update('feed_picks', { owner_id: my, thing_id: p.thing_id }, { current: true, place: last + list.length + i + 1, why: 'again', topic_id: null });
  return list.length + was.length;
}));

localRpc('hook', ({ thing }, tools) => queue(async () => {
  const { db, me, now, rows } = tools, my = me(); if ((await db.one('profiles', { id: my }))?.status !== 'member') throw new DbError('not_member');
  if (!(await db.one('things', { id: thing, state: 'live' }))) throw new DbError('no_thing'); if (onTeam(rows, thing, my)) throw new DbError('own_thing');
  const had = rows('feed_hooks').some((h) => h.owner_id === my && h.thing_id === thing), since = new Date(Date.parse(now()) - 86_400_000).toISOString();
  if (!had && rows('feed_hooks').filter((h) => h.owner_id === my && h.created_at > since).length >= HOOKS) throw new DbError('too_many_hooks');
  if (had) await db.remove('feed_hooks', { owner_id: my, thing_id: thing }); else await db.insert('feed_hooks', { thing_id: thing });
  const p = await db.one('feed_picks', { owner_id: my, thing_id: thing }); if (p?.cup) { if (!p.counted) await db.update('feed_picks', { owner_id: my, thing_id: thing }, { counted: true }); await score(tools, thing, p.cup, p.counted ? 0 : 1, had ? -1 : 1); }
  return !had;
}));
localRpc('thing_score', ({ thing }, { rows, me }) => {
  if (!onTeam(rows, thing, me())) return [];
  const root = rootOf(rows, thing), same = rows('things').filter((t) => rootOf(rows, t.id) === root), s = rows('feed_scores').find((x) => x.root === root);
  return [{ hooks: new Set(rows('feed_hooks').filter((h) => same.some((t) => t.id === h.thing_id)).map((h) => h.owner_id)).size, shown: (s?.fans_seen ?? 0) + (s?.new_seen ?? 0), twin: same.filter((t) => t.id !== thing && t.state === 'live').sort(newer).at(-1)?.id ?? null }];
});

/** Чужие живые вещи, новые первыми: общий вход для «Новых имён» и «По вайбу». */
async function others(tools: LocalTools) {
  const { db, me } = tools, my = me(), block = await hidden(tools), member = await members(tools), less = new Set((await db.list('feed_less', { where: { owner_id: my } })).map((l) => l.person_id));
  return (await db.list('things', { where: { state: 'live' } })).filter((t) => t.author_id !== my && member.has(t.author_id) && !block.has(t.author_id) && !less.has(t.author_id)).sort(newer);
}
localRpc('fresh_names', async (_, tools) => { const all = await others(tools); return all.filter((t, i) => all.findIndex((x) => x.author_id === t.author_id) === i && all.filter((x) => x.author_id === t.author_id).length < 3).slice(0, 60).map((t) => t.id); });
localRpc('vibe', async ({ tone, topics }, tools) => {
  if (!tone && !topics.length) return []; const files = await tools.db.list('thing_files', { where: { kind: 'image' }, order: [['sort', 'asc'], ['id', 'asc']] }), on = await tools.db.list('thing_topics'), n = new Map<string, number>();
  const tones = (id: string) => (files.find((f) => f.thing_id === id)?.meta as { tones?: string[] } | undefined)?.tones ?? [];
  return (await others(tools)).filter((t) => (!tone || tones(t.id).includes(tone)) && (!topics.length || on.some((o) => o.thing_id === t.id && topics.includes(o.topic_id)))).map((t) => { const by = (n.get(t.author_id) ?? 0) + 1; n.set(t.author_id, by); return { ...t, by }; }).sort((a, b) => a.by - b.by || newer(a, b)).slice(0, 60).map((t) => t.id);
});

localRpc('kin', async ({ topic }, tools) => {
  const { db, me } = tools, wanted = topic ? new Set([topic]) : await myTopics(tools), block = await hidden(tools), member = await members(tools), known = topic ? [] : await db.rpc('known_people', {});
  const less = new Set((await db.list('feed_less', { where: { owner_id: me() } })).map((l) => l.person_id)), every = await db.list('thing_topics'), on = every.filter((x) => wanted.has(x.topic_id));
  const things = (await db.list('things', { where: { state: 'live', id: { in: on.map((x) => x.thing_id) } } })).filter((t) => t.author_id !== me() && member.has(t.author_id) && !block.has(t.author_id) && !less.has(t.author_id) && !known.includes(t.author_id)).sort(newer);
  const live = await db.list('things', { where: { state: 'live' } }), all = (who: string) => { const ids = new Set(live.filter((t) => t.author_id === who).map((t) => t.id)); return new Set(every.filter((x) => ids.has(x.thing_id)).map((x) => x.topic_id)).size; };
  const near = (p: { person: string; topics: string[] }) => p.topics.length / all(p.person); // доля общих тем, а не их число
  const people = [...new Set(things.map((t) => t.author_id))].map((person) => { const own = things.filter((t) => t.author_id === person), ids = own.map((t) => t.id); return { person, last: own[0].live_at, topics: [...new Set(on.filter((x) => ids.includes(x.thing_id)).map((x) => x.topic_id))].sort(), things: ids.slice(0, 3) }; });
  return people.sort((a, b) => near(b) - near(a) || newer({ id: a.person, live_at: a.last }, { id: b.person, live_at: b.last })).slice(0, 24).map(({ person, topics, things: t }) => ({ person, topics, things: t }));
});

const grown = async (t: Row<'things'>, { db }: LocalTools) => {
  const from = t.state === 'live' && t.from_thing_id ? await db.one('things', { id: t.from_thing_id }) : null;
  if (from && from.author_id !== t.author_id) await db.insert('notices', { owner_id: from.author_id, kind: 'grown', from_id: t.author_id, thing_id: t.id, data: { from: from.id } });
};
afterInsert('things', grown);
localRpc('publish', async ({ thing }, tools) => {
  const { db, me, now } = tools, t = await db.one('things', { id: thing, author_id: me(), state: 'draft' }); if (!t) throw new DbError('no_thing');
  if ((await db.one('profiles', { id: me() }))?.status !== 'member') throw new DbError('not_member');
  const since = new Date(Date.parse(now()) - 86_400_000).toISOString(), recent = await db.list('things', { where: { author_id: me(), live_at: { gt: since } } });
  if (!t.live_at && recent.filter((x) => x.id !== thing).length >= PER_DAY) throw new DbError('too_many_today');
  const [out] = await db.update('things', { id: thing }, { state: 'live' }); if (!t.live_at) await grown(out, tools);
  await linkRoot(out, tools);
  return null;
});
