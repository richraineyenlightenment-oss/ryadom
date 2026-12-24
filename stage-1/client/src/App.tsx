import { useCallback, useEffect, useState } from 'react';
import type { Person, Room } from '../../shared/types.ts';
import { api, messageOf, RequestError, session } from './api.ts';
import { forgetMedia } from './audio.ts';
import { RoomView } from './RoomView.tsx';

export function App() {
  const [people, setPeople] = useState<Person[]>([]);
  const [me, setMe] = useState<Person | null>(null);
  const [rooms, setRooms] = useState<Room[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const leave = useCallback(() => { forgetMedia(); session.clear(); setMe(null); setRooms(null); }, []);

  const enter = useCallback(async () => {
    const user = await api.get<Person>('/me');
    const list = await api.get<Room[]>('/rooms');
    setRooms(list);
    setMe(user);
  }, []);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const list = await api.get<Person[]>('/demo/users');
        if (live) { setPeople(list); setError(null); }
        if (session.get()) await enter();
      } catch (reason) {
        if (!live) return;
        if (reason instanceof RequestError && reason.status === 401) leave();
        else setError(messageOf(reason));
      }
    })();
    return () => { live = false; };
  }, [attempt, enter, leave]);

  const choose = async (userId: string) => {
    if (userId === me?.id) return;
    try {
      const { token } = await api.json<{ token: string }>('/demo/session', { userId });
      forgetMedia();
      setMe(null);
      session.set(token);
      await enter();
      setError(null);
    } catch (reason) { setError(messageOf(reason)); }
  };

  return (
    <>
      <header className="top">
        <span className="brand">Рядом</span>
        <div className="demo" role="group" aria-label="Демо: кто ты в этом окне">
          <span>Демо</span>
          {people.map((p) => <button key={p.id} type="button" aria-pressed={p.id === me?.id} onClick={() => choose(p.id)}>{p.name}</button>)}
        </div>
      </header>
      {error && <p className="problem page" role="alert">{error} <button type="button" className="link" onClick={() => setAttempt((n) => n + 1)}>Повторить</button></p>}
      {!me && !error && people.length > 0 && !session.get() && <p className="empty page">Выбери вверху, кто ты в этом окне.</p>}
      {me && rooms?.[0] && <RoomView key={me.id} me={me} room={rooms[0]} onLost={leave} />}
      {me && rooms?.length === 0 && <p className="empty page">У тебя пока нет комнат.</p>}
    </>
  );
}
