// Подбор дня. Повторяет функцию today() из миграции ленты, их сверяет supabase/tests/feed.test.ts.
// Сигналы только осознанные: разговор, след, ответ, сохранение, темы. Время просмотра сюда не попадает, его нигде нет.
import { afterInsert, localRpc, type LocalTools } from '@/core/db/local';
import { DbError, type Row } from '@/core/db/types';

export type Why = 'known' | 'mark' | 'wrote' | 'kept' | 'topic' | 'asks' | 'first' | 'far';
export interface Pick { thing: string; why: Why; topic: string | null }
export interface Kin { person: string; topics: string[]; things: string[] }
declare module '@/core/db/types' {
  interface Rpcs {
    today: { args: Record<string, never>; result: Pick[] };
    kin: { args: { topic: string | null }; result: Kin[] };
    publish: { args: { thing: string }; result: null };
  }
}

export const DAY = 8, PER_DAY = 3;
const QUOTA = [[5, 2, 1], [3, 3, 2], [1, 2, 5]];
const at = (iso: string | null) => (iso ? Date.parse(iso) : 0);
const newer = (a: { id: string; live_at: string | null }, b: { id: string; live_at: string | null }) => at(b.live_at) - at(a.live_at) || (a.id < b.id ? -1 : 1);

/** Новый день начинается в шесть утра по часам человека. */
export function dayOf(iso: string, zone: string) {
  const moved = new Date(Date.parse(iso) - 6 * 3_600_000), day = (z: string) => new Intl.DateTimeFormat('en-CA', { timeZone: z, year: 'numeric', month: '2-digit', day: '2-digit' }).format(moved);
  try { return day(zone); } catch { return day('Europe/Kyiv'); }
}

async function myTopics({ db, me }: LocalTools) {
  const own = await db.list('things', { where: { author_id: me(), state: 'live' } });
  return new Set([...(await db.list('profile_topics', { where: { profile_id: me() } })), ...(await db.list('thing_topics', { where: { thing_id: { in: own.map((t) => t.id) } } }))].map((x) => x.topic_id));
}
async function hidden({ db, me }: LocalTools) {
  const b = await db.list('blocks'); return new Set(b.filter((x) => x.owner_id === me() || x.blocked_id === me()).map((x) => (x.owner_id === me() ? x.blocked_id : x.owner_id)));
}
const members = async ({ db }: LocalTools) => new Set((await db.list('profiles', { where: { status: 'member' } })).map((p) => p.id));

async function choose(tools: LocalTools, reach: number): Promise<{ id: string; why: Why; topic: string | null }[]> {
  const { db, me } = tools, my = me(), all = await db.list('things', { where: { state: 'live' } }), author = new Map(all.map((t) => [t.id, t.author_id]));
  const [replies, saves, marks, shown, less, joint, topics, on, known, block, member, mineAll] = await Promise.all([
    db.list('replies'), db.list('saves', { where: { owner_id: my } }), db.list('marks', { where: { owner_id: my } }), db.list('feed_picks', { where: { owner_id: my } }), db.list('feed_less', { where: { owner_id: my } }),
    db.list('thing_authors', { where: { profile_id: my } }), db.list('topics'), db.list('thing_topics'), db.rpc('known_people', {}), hidden(tools), members(tools), myTopics(tools)]);
  const lessTopic = new Set(less.flatMap((l) => l.topic_id ?? [])), lessWho = new Set(less.flatMap((l) => l.person_id ?? [])), mine = new Set([...mineAll].filter((x) => !lessTopic.has(x)));
  const skip = new Set([...shown.map((s) => s.thing_id), ...saves.map((s) => s.thing_id), ...replies.filter((r) => r.author_id === my).map((r) => r.thing_id), ...joint.map((j) => j.thing_id)]);
  const wrote = new Set(replies.filter((r) => r.author_id === my).map((r) => author.get(r.thing_id))), kept = new Set(saves.map((s) => author.get(s.thing_id))), marked = new Set(marks.map((m) => m.from_id)), answered = new Set(tools.rows('replies').map((r) => r.thing_id));
  const order = new Map([...topics].sort((a, b) => a.sort - b.sort || (a.id < b.id ? -1 : 1)).map((t, i) => [t.id, i])), topicsOf = new Map<string, string[]>();
  for (const x of on) topicsOf.set(x.thing_id, [...(topicsOf.get(x.thing_id) ?? []), x.topic_id]);
  const works = (id: string) => all.filter((t) => t.author_id === id).length;

  const named = all.filter((t) => t.author_id !== my && member.has(t.author_id) && !block.has(t.author_id) && !lessWho.has(t.author_id) && !skip.has(t.id)).sort(newer).slice(0, 500).map((t) => {
    const its = topicsOf.get(t.id) ?? [], shared = its.filter((x) => mine.has(x)).sort((a, b) => order.get(a)! - order.get(b)!)[0] ?? null, asks = (t.want === 'look' || t.want === 'together') && !answered.has(t.id), who = t.author_id;
    const own: Why | null = known.includes(who) ? 'known' : marked.has(who) ? 'mark' : wrote.has(who) ? 'wrote' : kept.has(who) ? 'kept' : null;
    const why: Why = own ?? (shared ? 'topic' : asks ? 'asks' : works(who) === 1 ? 'first' : 'far');
    return { id: t.id, live_at: t.live_at, who, asks, why, shared, lessened: its.some((x) => lessTopic.has(x)), grp: own ? 0 : shared ? 1 : 2, byAuthor: 0, n: 0 };
  });
  type N = (typeof named)[number];
  const first = (a: N, b: N) => Number(b.asks) - Number(a.asks) || newer(a, b), count = new Map<string, number>(); let lessened = 0;
  const lined = [...named].sort(first).filter((x) => { x.byAuthor = (count.get(x.who) ?? 0) + 1; count.set(x.who, x.byAuthor); return (!x.lessened || ++lessened === 1) && x.byAuthor <= 2; }).sort((a, b) => a.byAuthor - b.byAuthor || first(a, b));
  const size = [0, 0, 0]; lined.forEach((x) => { x.n = ++size[x.grp]; });
  const fits = (x: N) => x.n <= QUOTA[reach][x.grp];
  // Вторая вещь одного человека идёт только после первых вещей всех остальных: много работ не даёт больше места.
  return lined.sort((a, b) => a.byAuthor - b.byAuthor || Number(fits(b)) - Number(fits(a)) || (reach === 2 ? b.grp - a.grp : a.grp - b.grp) || a.n - b.n).slice(0, DAY).sort((a, b) => a.grp - b.grp || a.n - b.n).map((x) => ({ id: x.id, why: x.why, topic: x.why === 'topic' ? x.shared : null }));
}

// Экран может спросить день дважды подряд. Второй ждёт первого, иначе день соберётся два раза.
let turn: Promise<unknown> = Promise.resolve();
localRpc('today', (_, tools) => {
  const run = async (): Promise<Pick[]> => {
    const { db, me, now } = tools, my = me(), taste = (await db.one('feed_tastes', { owner_id: my })) ?? (await db.insert('feed_tastes', { owner_id: my }));
    const day = dayOf(now(), (await db.one('accounts', { id: my }))?.timezone ?? 'Europe/Kyiv'), kept = await db.list('feed_picks', { where: { owner_id: my, current: true } });
    if (!taste.day || taste.day < day || !kept.length) {
      const list = await choose(tools, taste.reach);
      if (kept.length) await db.update('feed_picks', { owner_id: my, current: true }, { current: false });
      if (taste.day !== day) await db.update('feed_tastes', { owner_id: my }, { day });
      for (const [i, x] of list.entries()) await db.insert('feed_picks', { owner_id: my, thing_id: x.id, place: i + 1, why: x.why, topic_id: x.topic });
    }
    const picks = await db.list('feed_picks', { where: { owner_id: my, current: true }, order: [['place', 'asc']] }), live = new Map((await db.list('things', { where: { id: { in: picks.map((p) => p.thing_id) }, state: 'live' } })).map((t) => [t.id, t])), block = await hidden(tools), member = await members(tools);
    return picks.filter((p) => { const t = live.get(p.thing_id); return t && member.has(t.author_id) && !block.has(t.author_id); }).map((p) => ({ thing: p.thing_id, why: p.why as Why, topic: p.topic_id }));
  };
  const mine = turn.then(run, run); turn = mine.catch(() => {}); return mine;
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
  return null;
});
