// Подставной сервер: то же, что делает миграция …_responses.sql. Права проверяет supabase/tests/responses.test.ts.
import { beforeInsert, localHide, localRpc } from '@/core/db/local';
import { DbError } from '@/core/db/types';
import { onTeam } from '@/features/ties';
import { PER_DAY, PER_THING, refusal } from './place';

declare module '@/core/db/types' {
  interface Rpcs {
    /** Ответ автора вещи: «да, реально» и слова. Пустые слова убирают ответ. */
    heed: { args: { reply: string; yes: boolean; words: string }; result: null };
    /** Автор вещи показывает всем отклик «Только автору» или снова закрывает. */
    show_reply: { args: { reply: string; yes: boolean }; result: null };
    /** Скольким вещам помогли отклики человека. */
    helped_times: { args: { person: string }; result: number };
  }
}
beforeInsert('replies', (r, { rows, now }) => {
  const thing = rows('things').find((t) => t.id === r.thing_id); if (!thing) throw new DbError('no_thing');
  const why = refusal(r, thing, rows('thing_files').filter((f) => f.thing_id === thing.id)); if (why) throw new DbError(why);
  const since = new Date(Date.parse(now()) - 86_400_000).toISOString(), mine = rows('replies').filter((x) => x.author_id === r.author_id && x.created_at > since);
  if (mine.length >= PER_DAY || mine.filter((x) => x.thing_id === r.thing_id).length >= PER_THING) throw new DbError('too_many');
});
localHide('replies', (r, { rows, me }) => {
  if (r.author_id === me) return false;
  const t = rows('things').find((x) => x.id === r.thing_id); if (!t || t.author_id === me) return false;
  return t.ear === 'share' || (r.tone === 'weak' && !r.shown);
});
localRpc('heed', async ({ reply, yes, words }, { db, me, rows, now }) => {
  const r = rows('replies').find((x) => x.id === reply), t = r && rows('things').find((x) => x.id === r.thing_id), said = words.trim() || null;
  if (!r || !t || t.author_id !== me() || r.author_id === me() || rows('held').some((h) => h.kind === 'reply' && h.target_id === r.id) || !(await db.one('replies', { id: reply }))) throw new DbError('no_reply');
  const fresh = (yes && !r.helped) || (!!said && said !== r.answer), old = rows('notices').filter((n) => n.kind === 'echo' && !n.seen_at && (n.data as { reply?: string }).reply === r.id).map((n) => n.id);
  await db.update('replies', { id: r.id }, { helped: yes, answer: said, answered_at: !said ? null : said === r.answer ? r.answered_at : now() });
  if (old.length && (fresh || (!said && !yes))) await db.remove('notices', { id: { in: old } });
  if (fresh) await db.insert('notices', { owner_id: r.author_id, kind: 'echo', from_id: me(), thing_id: t.id, data: { reply: r.id, yes, words: said ?? '' } });
  return null;
});
localRpc('show_reply', async ({ reply, yes }, { db, me, rows }) => {
  const r = rows('replies').find((x) => x.id === reply), t = r && rows('things').find((x) => x.id === r.thing_id);
  if (!r || !t || r.tone !== 'weak' || t.author_id !== me() || r.author_id === me() || rows('held').some((h) => h.kind === 'reply' && h.target_id === r.id) || !(await db.one('replies', { id: reply }))) throw new DbError('no_reply');
  await db.update('replies', { id: r.id }, { shown: yes }); return null;
});
localRpc('helped_times', async ({ person }, { db, rows }) => {
  if (!(await db.one('profiles', { id: person, status: 'member' }))) return 0;
  return new Set(rows('replies').filter((r) => r.author_id === person && r.helped && !onTeam(rows, r.thing_id, person) && rows('things').some((t) => t.id === r.thing_id && t.state === 'live') && !rows('held').some((h) => h.kind === 'reply' && h.target_id === r.id)).map((r) => r.thing_id)).size;
});
