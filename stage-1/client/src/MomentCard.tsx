import { useEffect, useRef, useState, type FormEvent } from 'react';
import { LIMITS, type Moment, type Outcome, type Person, type Reply } from '../../shared/types.ts';
import { api, messageOf, RequestError } from './api.ts';
import type { Task } from './Composer.tsx';
import { Compare, Sound, type Version } from './Sound.tsx';

export interface Focus { momentId: string; replyId?: string; outcome?: boolean; stamp: number }
export interface Removal { path: string; title: string; text: string }

const when = (iso: string) => {
  const date = new Date(iso);
  const time = date.toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' });
  return date.toDateString() === new Date().toDateString() ? time : `${date.toLocaleDateString('ru', { day: 'numeric', month: 'long' })}, ${time}`;
};

const Byline = ({ item, me }: { item: Outcome; me: Person }) => (
  <p className="byline"><b>{item.author.id === me.id ? 'Ты' : item.author.name}</b> · <time dateTime={item.createdAt}>{when(item.createdAt)}</time></p>
);

const version = (role: Version['role'], name: string, item: Moment | Outcome): Version | null =>
  item.asset && { role, name, author: item.author.name, asset: item.asset, anchorMs: item.anchorMs };

function Variant({ moment, reply, me, focus, onTask, onRemove }: {
  moment: Moment; reply: Reply; me: Person; focus: Focus | null; onTask: (task: Task) => void; onRemove: (removal: Removal) => void;
}) {
  const ref = useRef<HTMLElement>(null);
  const focused = focus?.replyId === reply.id;
  useEffect(() => {
    if (focused) { ref.current?.scrollIntoView({ block: 'start' }); ref.current?.focus({ preventScroll: true }); }
  }, [focused, focus?.stamp]);

  const { outcome } = reply;
  const source = version('source', 'Исходник', moment);
  const variant = version('variant', 'Вариант', reply);
  const result = outcome && version('outcome', 'Итог', outcome);
  const texts = moment.type === 'text' && !reply.asset && !outcome?.asset;

  return (
    <section className="variant" ref={ref} tabIndex={-1} aria-label={`Вариант: ${reply.author.name}`}>
      <Byline item={reply} me={me} />
      {reply.caption && <p className="caption">{reply.caption}</p>}
      {source && variant ? (
        <Compare owner={`compare-${reply.id}`} source={source} variant={variant} outcome={result} showOutcome={focused && focus?.outcome ? focus.stamp : 0} />
      ) : (
        <div className={texts ? 'texts' : undefined}>
          {texts && <div className="sheet"><h4>Исходник · {moment.author.name}</h4><p className="prose">{moment.caption}</p></div>}
          <div className="sheet"><h4>Вариант · {reply.author.name}</h4>
            {reply.asset ? <Sound owner={`reply-${reply.id}`} asset={reply.asset} anchorMs={reply.anchorMs} label={`Вариант, ${reply.author.name}`} /> : <p className="prose">{reply.body}</p>}
          </div>
        </div>
      )}
      {outcome && (
        <div className="outcome">
          <h4>Что получилось</h4>
          <Byline item={outcome} me={me} />
          <p className="caption">{outcome.caption}</p>
          {outcome.body && <p className="prose">{outcome.body}</p>}
          {outcome.asset && !(source && variant) && <Sound owner={`outcome-${outcome.id}`} asset={outcome.asset} anchorMs={outcome.anchorMs} label={`Итог, ${outcome.author.name}`} />}
          {outcome.author.id === me.id && (
            <button type="button" className="link faint" onClick={() => onRemove({
              path: `/outcomes/${outcome.id}`, title: 'Удалить итог?', text: 'Он исчезнет у вас обоих вместе с файлом. Вернуть его не получится.',
            })}>Удалить итог</button>
          )}
        </div>
      )}
      <div className="actions">
        {!outcome && moment.author.id === me.id && reply.author.id !== me.id && (
          <button type="button" className="solid" onClick={() => onTask({
            mode: 'outcome', replyId: reply.id, type: reply.asset ? 'audio' : 'text', anchorMs: moment.anchorMs,
          })}>Что получилось</button>
        )}
        {reply.author.id === me.id && (
          <button type="button" className="link faint" onClick={() => onRemove({
            path: `/replies/${reply.id}`, title: 'Удалить вариант?',
            text: outcome ? 'Вариант и его файл удалятся, а итог на него скроется у вас обоих. Вернуть их не получится.' : 'Вариант и его файл исчезнут у вас обоих. Вернуть их не получится.',
          })}>Удалить вариант</button>
        )}
      </div>
    </section>
  );
}

export function MomentCard({ moment, me, focus, onTask, onRemove, onChanged }: {
  moment: Moment; me: Person; focus: Focus | null; onTask: (task: Task) => void; onRemove: (removal: Removal) => void; onChanged: () => Promise<void>;
}) {
  const ref = useRef<HTMLElement>(null);
  const [writing, setWriting] = useState(false);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = useRef<string>(crypto.randomUUID());
  const mine = moment.author.id === me.id;
  // Главное действие, только пока на вопрос ещё не показан свой вариант.
  const asked = moment.intent === 'try' && !mine && !moment.replies.some((r) => r.kind === 'variant' && r.author.id === me.id);
  const focused = focus?.momentId === moment.id && !focus.replyId;

  useEffect(() => {
    if (focused) { ref.current?.scrollIntoView({ block: 'start' }); ref.current?.focus({ preventScroll: true }); }
  }, [focused, focus?.stamp]);

  const reply = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || !draft.trim()) return;
    const form = new FormData();
    form.append('kind', 'message');
    form.append('caption', draft);
    setBusy(true);
    setError(null);
    try {
      await api.form(`/moments/${moment.id}/replies`, form, key.current);
      key.current = crypto.randomUUID();
      setDraft('');
      setWriting(false);
      await onChanged();
    } catch (reason) {
      setError(reason instanceof RequestError && reason.status === 0 ? 'Связь прервалась. Ответ остался здесь.' : messageOf(reason));
    } finally {
      setBusy(false);
    }
  };
  const save = async () => {
    setError(null);
    try {
      await (moment.saved ? api.del(`/saves/${moment.id}`) : api.put(`/saves/${moment.id}`));
      await onChanged();
    } catch (reason) { setError(messageOf(reason)); }
  };

  return (
    <article className="moment" ref={ref} tabIndex={-1} aria-label={moment.title || `Момент: ${moment.author.name}`} data-moment={moment.id}>
      {moment.title && <h3>{moment.title}</h3>}
      {moment.asset ? <Sound owner={`moment-${moment.id}`} asset={moment.asset} anchorMs={moment.anchorMs} label={moment.title || 'запись'} />
        : <p className="prose big">{moment.caption}</p>}
      <Byline item={{ ...moment, body: '' }} me={me} />
      {moment.question && <p className="question">{moment.question}</p>}
      {moment.asset && moment.caption && <p className="caption">{moment.caption}</p>}

      {moment.replies.map((item) => item.kind === 'variant'
        ? <Variant key={item.id} moment={moment} reply={item} me={me} focus={focus} onTask={onTask} onRemove={onRemove} />
        : (
          <div key={item.id} className="message">
            <Byline item={item} me={me} />
            <p>{item.caption}</p>
            {item.author.id === me.id && <button type="button" className="link faint" onClick={() => onRemove({
              path: `/replies/${item.id}`, title: 'Удалить ответ?', text: 'Он исчезнет у вас обоих. Вернуть его не получится.',
            })}>Удалить</button>}
          </div>
        ))}

      {writing && (
        <form className="reply" onSubmit={reply}>
          <label className="field">Ответ
            <textarea rows={2} autoFocus maxLength={LIMITS.text} value={draft}
              onChange={(e) => { setDraft(e.target.value); key.current = crypto.randomUUID(); }} />
          </label>
          <div className="row end">
            <button type="button" className="quiet" onClick={() => { setWriting(false); setError(null); }}>Свернуть</button>
            <button type="submit" className="solid" disabled={busy || !draft.trim()}>{busy ? 'Отправляю…' : 'Отправить'}</button>
          </div>
        </form>
      )}
      {error && <p className="problem" role="alert">{error}</p>}
      <div className="actions">
        {!writing && <button type="button" className="quiet" onClick={() => setWriting(true)}>Ответить</button>}
        <button type="button" className={asked ? 'solid' : 'quiet'}
          onClick={() => onTask({ mode: 'variant', momentId: moment.id, type: moment.type, anchorMs: moment.anchorMs })}>Показать вариант</button>
        <button type="button" className="quiet" aria-pressed={moment.saved} onClick={save}>{moment.saved ? 'Сохранено' : 'Сохранить себе'}</button>
        {mine && <button type="button" className="link faint" onClick={() => onRemove({
          path: `/moments/${moment.id}`, title: 'Удалить момент?',
          text: 'Момент, его файл и вся ветка под ним исчезнут у вас обоих и из сохранённого. Файлы, приложенные к ответам, останутся у своих авторов в «Моих файлах». Вернуть момент не получится.',
        })}>Удалить</button>}
      </div>
    </article>
  );
}
