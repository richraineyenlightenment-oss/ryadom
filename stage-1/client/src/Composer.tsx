import { useEffect, useRef, useState, type FormEvent } from 'react';
import { formatTime } from '../../shared/playback.ts';
import { LIMITS, type Intent, type MaterialType } from '../../shared/types.ts';
import { api, messageOf, RequestError } from './api.ts';
import { player, useMedia, usePlayer } from './audio.ts';
import { Confirm, Dialog } from './Dialog.tsx';
import { Track } from './Sound.tsx';

export type Task =
  | { mode: 'moment'; roomId: string }
  | { mode: 'variant'; momentId: string; type: MaterialType; anchorMs: number | null }
  | { mode: 'outcome'; replyId: string; type: MaterialType; anchorMs: number | null };

const TITLES = { moment: 'Поделиться', variant: 'Показать вариант', outcome: 'Что получилось' };
const OWNER = 'composer';

/** Черновик живёт только в этой форме. До «Отправить» его никто не видит. */
export function Composer({ task, to, onSent, onClose }: {
  task: Task; to: string; onSent: (momentId: string) => void; onClose: () => void;
}) {
  const [type, setType] = useState<MaterialType>(task.mode === 'moment' ? 'audio' : task.type);
  const [intent, setIntent] = useState<Intent>('share');
  const [file, setFile] = useState<File | null>(null);
  const [durationMs, setDurationMs] = useState(0);
  const [anchorMs, setAnchorMs] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [question, setQuestion] = useState('');
  const [caption, setCaption] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const key = useRef<string>(crypto.randomUUID());
  const loaded = useMedia(type === 'audio' ? file : null);
  const state = usePlayer();

  // Повтор той же отправки идёт с тем же ключом, изменённый черновик — уже другая отправка.
  useEffect(() => { key.current = crypto.randomUUID(); }, [type, intent, file, anchorMs, title, question, caption, body]);
  useEffect(() => () => player.stop(OWNER), []);

  const url = loaded.media?.url;
  useEffect(() => {
    if (!url) return;
    let live = true;
    const probe = new Audio(url);
    probe.onloadedmetadata = () => {
      if (!live) return;
      const duration = Math.round(probe.duration * 1000);
      setDurationMs(duration);
      if (task.mode !== 'moment' && task.anchorMs !== null) setAnchorMs(Math.min(task.anchorMs, duration));
    };
    return () => { live = false; probe.src = ''; };
    // eslint-disable-next-line
  }, [url]);

  const pick = (next: File | undefined) => {
    if (!next) return;
    if (next.size > LIMITS.fileBytes) { setError('Файл больше 12 МБ. Выбери фрагмент покороче.'); return; }
    player.stop(OWNER);
    setError(null);
    setDurationMs(0);
    setAnchorMs(null);
    setFile(next);
  };

  const material = type === 'audio' ? !!file : !!(task.mode === 'moment' ? caption : body).trim();
  const ready = material
    && (task.mode !== 'moment' || intent === 'share' || !!question.trim())
    && (task.mode !== 'outcome' || !!caption.trim());
  const dirty = !!(file || title || question || caption || body);
  const close = () => (dirty && !sending ? setLeaving(true) : !sending && onClose());

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (sending || !ready) return;
    const form = new FormData();
    if (task.mode === 'moment') {
      form.append('intent', intent);
      form.append('title', title);
      if (intent === 'try') form.append('question', question);
    }
    if (task.mode === 'variant') form.append('kind', 'variant');
    form.append('caption', caption);
    if (type === 'text' && task.mode !== 'moment') form.append('body', body);
    if (type === 'audio' && anchorMs !== null) form.append('anchorMs', String(anchorMs));
    if (type === 'audio' && file) form.append('file', file);
    const path = task.mode === 'moment' ? `/rooms/${task.roomId}/moments`
      : task.mode === 'variant' ? `/moments/${task.momentId}/replies` : `/replies/${task.replyId}/outcome`;
    setSending(true);
    setError(null);
    try {
      const { momentId } = await api.form<{ momentId: string }>(path, form, key.current);
      onSent(momentId);
    } catch (reason) {
      setError(reason instanceof RequestError && reason.status === 0
        ? 'Связь прервалась. Черновик остался здесь.' : messageOf(reason));
      setSending(false);
    }
  };

  const here = Math.round((state.owner === OWNER ? state.ms : 0) / 100) * 100;

  return (
    <Dialog title={TITLES[task.mode]} onClose={close}>
      <form onSubmit={submit} className="composer">
        <fieldset disabled={sending}>
          <div className="choice" role="group" aria-label="Материал">
            <button type="button" aria-pressed={type === 'audio'} onClick={() => setType('audio')}>Звук</button>
            <button type="button" aria-pressed={type === 'text'} onClick={() => { player.stop(OWNER); setType('text'); }}>Текст</button>
          </div>

          {type === 'audio' ? (
            <div className="material">
              <input ref={input} type="file" accept=".wav,audio/wav,audio/x-wav" className="visually-hidden" tabIndex={-1} aria-label="Файл WAV"
                onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
              {!file && (
                <button type="button" className="drop" onClick={() => input.current?.click()}
                  onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]); }}>
                  <b>Выбрать WAV</b><span>До 60 секунд и 12 МБ, 16 или 24 бита</span>
                </button>
              )}
              {file && (
                <>
                  <div className="row between">
                    <span className="filename">{file.name}</span>
                    <span className="row">
                      <button type="button" className="link" onClick={() => input.current?.click()}>Заменить</button>
                      <button type="button" className="link" onClick={() => { player.stop(OWNER); setFile(null); setAnchorMs(null); setDurationMs(0); }}>Убрать</button>
                    </span>
                  </div>
                  {durationMs > 0 ? (
                    <>
                      <Track owner={OWNER} {...loaded} durationMs={durationMs} anchorMs={anchorMs} label="Твоя запись" />
                      <div className="row between">
                        <span className="hint">{anchorMs === null ? 'Найди место на волне и поставь метку, если нужно.' : `Метка на ${(anchorMs / 1000).toFixed(1).replace('.', ',')} с`}</span>
                        <span className="row">
                          <button type="button" className="quiet" onClick={() => setAnchorMs(Math.min(here, durationMs))}>Метка на {formatTime(here)}</button>
                          {anchorMs !== null && <button type="button" className="link" onClick={() => setAnchorMs(null)}>Убрать метку</button>}
                        </span>
                      </div>
                    </>
                  ) : <p className="hint">Читаю файл… Если это не WAV, отправка объяснит, что не так.</p>}
                </>
              )}
            </div>
          ) : task.mode !== 'moment' && (
            <label className="field">{task.mode === 'variant' ? 'Твой вариант' : 'Что вышло'}
              <textarea className="prose" rows={5} maxLength={LIMITS.text} value={body} onChange={(e) => setBody(e.target.value)} />
            </label>
          )}

          {task.mode === 'moment' && type === 'text' && (
            <label className="field">Мысль, наблюдение, отрывок
              <textarea className="prose" rows={5} maxLength={LIMITS.text} value={caption} onChange={(e) => setCaption(e.target.value)}
                placeholder={`Оставь здесь то, что хочется показать. Увидит только ${to}`} />
            </label>
          )}
          {task.mode === 'moment' && (
            <label className="field">Название, если хочется
              <input type="text" maxLength={LIMITS.title} value={title} onChange={(e) => setTitle(e.target.value)} />
            </label>
          )}
          {!(task.mode === 'moment' && type === 'text') && (
            <label className="field">{task.mode === 'outcome' ? 'Что изменилось и почему' : 'Подпись, если нужна'}
              <textarea rows={2} maxLength={LIMITS.text} value={caption} onChange={(e) => setCaption(e.target.value)} />
            </label>
          )}

          {task.mode === 'moment' && (
            <>
              <div className="choice" role="group" aria-label="Как поделиться">
                <button type="button" aria-pressed={intent === 'share'} onClick={() => setIntent('share')}>Просто делюсь</button>
                <button type="button" aria-pressed={intent === 'try'} onClick={() => setIntent('try')}>Хочу твой взгляд</button>
              </div>
              {intent === 'try' ? (
                <label className="field">Короткий вопрос
                  <textarea rows={2} maxLength={LIMITS.question} value={question} onChange={(e) => setQuestion(e.target.value)} />
                  <span className="hint">{question.length} / {LIMITS.question}</span>
                </label>
              ) : <p className="hint">Отвечать на это необязательно.</p>}
            </>
          )}
        </fieldset>

        <footer>
          {error && <p className="problem" role="alert">{error}</p>}
          <div className="row between">
            <span className="to">Увидит только <b>{to}</b></span>
            <button type="submit" className="solid" disabled={!ready || sending}>
              {sending ? 'Отправляю…' : error ? 'Отправить ещё раз' : 'Отправить'}
            </button>
          </div>
        </footer>
      </form>
      {leaving && <Confirm title="Закрыть черновик?" text="Он ещё не отправлен и не сохранится." action="Закрыть"
        onYes={onClose} onNo={() => setLeaving(false)} />}
    </Dialog>
  );
}
