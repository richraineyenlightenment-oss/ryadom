// Личные настройки человека: лежат в accounts.settings, их слушает сервер.
import { db } from '@/core/data/client';
import { useAct, useRow, useRows } from '@/core/data/query';
import { useMe, useSession } from '@/core/data/who';
import type { Json, Row } from '@/core/db/types';

export interface Settings {
  /** on: общее. Остальные ключи совпадают с поводами из notices, false значит не напоминать. */
  notify: { on?: boolean; [kind: string]: boolean | undefined };
  /** guests: мой мир виден без аккаунта. talks: новые люди могут начать разговор. labels: показывать вещи с пометкой сразу. */
  privacy: { guests?: boolean; talks?: boolean; labels?: boolean };
}
const read = (a: Row<'accounts'> | null | undefined): Settings => { const s = (a?.settings ?? {}) as unknown as Partial<Settings>; return { notify: s.notify ?? {}, privacy: s.privacy ?? {} }; };
export function useSettings() {
  const me = useMe(), account = useRow('accounts', { id: me ?? undefined }).data ?? null, now = read(account);
  const save = useAct(async <G extends keyof Settings>(group: G, patch: Settings[G]) => {
    // Читаем заново: другие ключи мог поменять другой экран.
    const id = useSession.getState().id!, fresh = await db.one('accounts', { id }), all = (fresh?.settings ?? {}) as Record<string, Json>;
    await db.update('accounts', { id }, { settings: { ...all, [group]: { ...(all[group] as object | undefined), ...patch } } as Json });
  });
  return { account, ...now, set: save.run };
}
export const useIsModerator = () => { const me = useMe(); return !!useRow('moderators', { id: me ?? undefined }).data; };
/** Сколько ждёт модератора: новые люди, жалобы, обжалования. */
export function useQueue(on = true) {
  const people = useRows('profiles', { where: { status: 'applied' }, order: [['created_at', 'asc']] }, { enabled: on }).data ?? [];
  const reports = useRows('reports', { where: { state: 'open' }, order: [['urgency', 'asc'], ['created_at', 'asc']] }, { enabled: on }).data ?? [];
  const appeals = (useRows('decisions', { where: { appeal_done_at: null, appeal_at: { gte: '2026-01-01' } }, order: [['appeal_at', 'asc']] }, { enabled: on }).data ?? []);
  return { people, reports, appeals, total: people.length + reports.length + appeals.length };
}
