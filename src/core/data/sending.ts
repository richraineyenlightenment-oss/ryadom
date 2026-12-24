import { onlineManager } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { fits, uuid } from '../db/local';
import type { Row, Table, Where } from '../db/types';
import { disk } from '../store';
import { db } from './client';
import { createOutbox, type Waiting } from './outbox';
import { useSession } from './who';

/** Отправка, которая не теряется без связи: outbox.send('messages', { talk_id, body }). */
export const outbox = createOutbox({ db, uuid, me: () => useSession.getState().id, box: { load: () => disk.get('outbox'), save: (t) => disk.set('outbox', t) } });

/** Что ещё не дошло. Показывай после строк с сервера, error значит «не ушло, повторить?». */
export function useWaiting<T extends Table>(table: T, where: Where<T> = {}): (Waiting<T> & { row: Row<T> })[] {
  const all = useSyncExternalStore(outbox.subscribe, outbox.all, outbox.all);
  return all.filter((w) => w.table === table && fits(w.row, where)) as (Waiting<T> & { row: Row<T> })[];
}
/** Повторяем, когда вернулась связь, открыли приложение или прошло полминуты. */
export function keepSending() {
  const go = () => { if (outbox.all().some((w) => !w.error)) void outbox.flush(); };
  const offline = onlineManager.subscribe(go), app = AppState.addEventListener('change', (s) => { if (s === 'active') go(); }), timer = setInterval(go, 30_000), who = useSession.subscribe(go);
  void outbox.flush();
  return () => { offline(); app.remove(); clearInterval(timer); who(); };
}
