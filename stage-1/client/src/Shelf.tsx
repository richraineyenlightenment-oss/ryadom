import { useCallback, useEffect, useState } from 'react';
import { formatTime } from '../../shared/playback.ts';
import type { Moment, MyFile } from '../../shared/types.ts';
import { api, messageOf } from './api.ts';
import { Confirm, Dialog } from './Dialog.tsx';

function useList<T>(path: string) {
  const [items, setItems] = useState<T[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    setError(null);
    api.get<T[]>(path).then(setItems, (reason) => setError(messageOf(reason)));
  }, [path]);
  useEffect(load, [load]);
  const status = error ? <p className="problem" role="alert">{error} <button type="button" className="link" onClick={load}>Повторить</button></p>
    : !items ? <p className="hint">Загружаю…</p> : null;
  return { items: items ?? [], ready: !!items && !error, status, load };
}

export function Saved({ onOpen, onClose }: { onOpen: (momentId: string) => void; onClose: () => void }) {
  const { items, ready, status } = useList<Moment>('/saves');
  return (
    <Dialog title="Сохранённое" onClose={onClose}>
      {status}
      {ready && !items.length && <p className="hint">Здесь появится то, что ты сохранишь. Другие этого не видят.</p>}
      <ul className="shelf">
        {items.map((m) => <li key={m.id}><button type="button" onClick={() => onOpen(m.id)}><b>{m.title || m.caption || m.question || 'Запись'}</b><span>{m.author.name}</span></button></li>)}
      </ul>
    </Dialog>
  );
}

export function Files({ onClose }: { onClose: () => void }) {
  const { items, ready, status, load } = useList<MyFile>('/files');
  const [removing, setRemoving] = useState<MyFile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const download = async (file: MyFile) => {
    setError(null);
    try {
      const url = URL.createObjectURL(await api.blob(`/assets/${file.id}`));
      Object.assign(document.createElement('a'), { href: url, download: file.name }).click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (reason) { setError(messageOf(reason)); }
  };
  const remove = async () => {
    try {
      await api.del(`/assets/${removing!.id}`);
      setRemoving(null);
      load();
    } catch (reason) { setError(messageOf(reason)); setRemoving(null); }
  };
  return (
    <Dialog title="Мои файлы" onClose={onClose}>
      {status}
      {error && <p className="problem" role="alert">{error}</p>}
      {ready && !items.length && <p className="hint">Файлов пока нет.</p>}
      <ul className="shelf">
        {items.map((f) => (
          <li key={f.id}>
            <div><b>{f.name}</b><span>{formatTime(f.durationMs)} · {(f.size / 1024 / 1024).toFixed(1).replace('.', ',')} МБ · {f.inUse ? 'стоит в карточке' : 'только у тебя'}</span></div>
            <div className="row">
              <button type="button" className="link" onClick={() => download(f)}>Скачать</button>
              {!f.inUse && <button type="button" className="link faint" onClick={() => setRemoving(f)}>Удалить</button>}
            </div>
          </li>
        ))}
      </ul>
      {removing && <Confirm title="Удалить файл?" text={`«${removing.name}» удалится насовсем.`} action="Удалить" onYes={remove} onNo={() => setRemoving(null)} />}
    </Dialog>
  );
}
