import { useCallback, useEffect, useRef, useState } from 'react';
import type { Moment, Person, Room, RoomEvent } from '../../shared/types.ts';
import { api, messageOf, RequestError } from './api.ts';
import { Composer, type Task } from './Composer.tsx';
import { Confirm } from './Dialog.tsx';
import { MomentCard, type Focus, type Removal } from './MomentCard.tsx';
import { Files, Saved } from './Shelf.tsx';

const POLL_MS = 4000;
const EVENT_TEXT = { message: 'ответ', variant: 'новый вариант', outcome: 'вот что получилось' };
interface Page { moments: Moment[]; hasMore: boolean }

const linked = () => /^#m\/([\w-]+)$/.exec(location.hash)?.[1];

export function RoomView({ me, room, onLost }: { me: Person; room: Room; onLost: () => void }) {
  const [page, setPage] = useState<Page | null>(null);
  const [events, setEvents] = useState<RoomEvent[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [task, setTask] = useState<Task | null>(null);
  const [shelf, setShelf] = useState<'saved' | 'files' | null>(null);
  const [removal, setRemoval] = useState<Removal | null>(null);
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [focus, setFocus] = useState<Focus | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const oldest = useRef<number | null>(null);
  const turn = useRef(0);
  const path = `/rooms/${room.id}/moments`;

  const refresh = useCallback(async () => {
    const ticket = ++turn.current;
    try {
      const [next, list] = await Promise.all([
        api.get<Page>(oldest.current === null ? path : `${path}?since=${oldest.current}`),
        api.get<RoomEvent[]>('/events'),
      ]);
      if (ticket !== turn.current) return;
      oldest.current ??= next.moments.at(-1)?.seq ?? null;
      setPage(next);
      setEvents(list.filter((event) => !event.read));
      setProblem(null);
    } catch (reason) {
      if (ticket !== turn.current) return;
      if (reason instanceof RequestError && reason.status === 401) onLost();
      else setProblem(messageOf(reason));
    }
  }, [path, onLost]);

  useEffect(() => {
    void refresh();
    const poll = () => { if (document.visibilityState === 'visible') void refresh(); };
    const timer = setInterval(poll, POLL_MS);
    window.addEventListener('focus', poll);
    document.addEventListener('visibilitychange', poll);
    return () => {
      turn.current++;
      clearInterval(timer);
      window.removeEventListener('focus', poll);
      document.removeEventListener('visibilitychange', poll);
    };
  }, [refresh]);

  const open = useCallback(async (momentId: string, replyId?: string, outcome?: boolean) => {
    setNotice(null);
    try {
      const { seq } = await api.get<Moment>(`/moments/${momentId}`);
      if (oldest.current === null || seq < oldest.current) oldest.current = seq;
      await refresh();
      setFocus({ momentId, replyId, outcome, stamp: Date.now() });
    } catch (reason) { setNotice(messageOf(reason)); }
  }, [refresh]);

  useEffect(() => {
    const follow = () => { const id = linked(); if (id) void open(id); };
    follow();
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, [open]);

  const markRead = async (event: RoomEvent) => {
    setEvents((list) => list.filter((item) => item.id !== event.id));
    try { await api.patch(`/events/${event.id}/read`); } catch { /* вернётся при следующем обновлении */ }
  };
  const older = async () => {
    setLoadingMore(true);
    try {
      const next = await api.get<Page>(`${path}?before=${oldest.current}`);
      oldest.current = next.moments.at(-1)?.seq ?? oldest.current;
      await refresh();
    } catch (reason) { setProblem(messageOf(reason)); } finally { setLoadingMore(false); }
  };
  const remove = async () => {
    setRemoving(true);
    setRemoveError(null);
    try {
      await api.del(removal!.path);
      setRemoval(null);
      await refresh();
    } catch (reason) { setRemoveError(messageOf(reason)); } finally { setRemoving(false); }
  };

  return (
    <div className="room">
      <aside>
        <h1>{room.other.name}</h1>
        <p className="hint">Комната на двоих</p>
        <nav aria-label="Личное">
          <button type="button" className="quiet" onClick={() => setShelf('saved')}>Сохранённое</button>
          <button type="button" className="quiet" onClick={() => setShelf('files')}>Мои файлы</button>
        </nav>
      </aside>
      <main>
        <div aria-live="polite">
          {events.map((event) => (
            <div className="event" key={event.id}>
              <button type="button" onClick={() => { void markRead(event); void open(event.momentId, event.replyId, event.kind === 'outcome'); }}>
                <b>{event.actor.name}: {EVENT_TEXT[event.kind]}</b>{event.momentTitle && <span>{event.momentTitle}</span>}
              </button>
              <button type="button" className="close" aria-label="Скрыть уведомление" onClick={() => markRead(event)}>×</button>
            </div>
          ))}
        </div>
        {notice && <p className="problem" role="alert">{notice}</p>}
        {problem && <p className="problem" role="alert">{problem} <button type="button" className="link" onClick={() => refresh()}>Повторить</button></p>}
        {!page && !problem && <p className="hint">Открываю комнату…</p>}
        {page && !page.moments.length && <p className="empty">Здесь пока тихо. Оставь то, что хочется показать.</p>}
        {page?.moments.map((moment) => (
          <MomentCard key={moment.id} moment={moment} me={me} focus={focus} onTask={setTask} onChanged={refresh}
            onRemove={(next) => { setRemoveError(null); setRemoval(next); }} />
        ))}
        {page?.hasMore && <button type="button" className="quiet wide" onClick={older} disabled={loadingMore}>{loadingMore ? 'Загружаю…' : 'Показать раньше'}</button>}
      </main>
      <div className="share"><button type="button" className="solid" onClick={() => setTask({ mode: 'moment', roomId: room.id })}>Поделиться</button></div>

      {task && <Composer task={task} to={room.other.name} onClose={() => setTask(null)}
        onSent={(momentId) => { const replyId = task.mode === 'outcome' ? task.replyId : undefined; setTask(null); void open(momentId, replyId, !!replyId); }} />}
      {shelf === 'saved' && <Saved onClose={() => setShelf(null)} onOpen={(id) => { setShelf(null); void open(id); }} />}
      {shelf === 'files' && <Files onClose={() => setShelf(null)} />}
      {removal && <Confirm title={removal.title} text={removal.text} action="Удалить" busy={removing} error={removeError}
        onYes={remove} onNo={() => setRemoval(null)} />}
    </div>
  );
}
