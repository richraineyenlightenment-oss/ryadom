import { useEffect, useId, useState } from 'react';
import { formatTime, leadIn, mapPosition } from '../../shared/playback.ts';
import type { AssetRef } from '../../shared/types.ts';
import { player, useMedia, usePlayer, type Media } from './audio.ts';

interface TrackProps {
  owner: string;
  media: Media | null;
  error: string | null;
  retry: () => void;
  durationMs: number;
  anchorMs: number | null;
  label: string;
  /** Где стоит дорожка, пока её не включали. */
  idleMs?: number;
  onMove?: (ms: number) => void;
}

/** Волна, метка и управление одной дорожкой. Звук начинается только по нажатию. */
export function Track({ owner, media, error, retry, durationMs, anchorMs, label, idleMs = 0, onMove }: TrackProps) {
  const state = usePlayer();
  const mine = state.owner === owner;
  const ms = mine ? state.ms : idleMs;
  const playing = mine && state.playing;
  const part = durationMs ? Math.min(1, ms / durationMs) : 0;
  const go = (at: number, play: boolean) => { if (media) { void player.open(owner, media, at, play); onMove?.(at); } };

  const toggle = () => {
    if (playing) { player.pause(); onMove?.(player.position()); return; }
    go(ms >= durationMs - 50 ? 0 : ms, true);
  };

  return (
    <div className="track">
      {anchorMs !== null && (
        <div className="mark-row">
          <button type="button" className="mark" style={{ left: `${(anchorMs / durationMs) * 100}%` }} disabled={!media}
            onClick={() => go(leadIn({ durationMs, anchorMs }), true)}
            aria-label={`Метка ${formatTime(anchorMs)}. Слушать с ${formatTime(leadIn({ durationMs, anchorMs }))}`}>
            {formatTime(anchorMs)}
          </button>
        </div>
      )}
      <div className="wave">
        {media?.peaks ? (
          <svg viewBox={`0 0 ${media.peaks.length} 100`} preserveAspectRatio="none" aria-hidden="true">
            {media.peaks.map((peak, i) => {
              const height = Math.max(2, peak * 96);
              return <rect key={i} x={i + 0.18} width={0.64} y={50 - height / 2} height={height}
                className={i / media.peaks!.length < part ? 'played' : undefined} />;
            })}
          </svg>
        ) : <div className="wave-plain" aria-hidden="true"><i style={{ width: `${part * 100}%` }} /></div>}
        {anchorMs !== null && <span className="mark-line" style={{ left: `${(anchorMs / durationMs) * 100}%` }} aria-hidden="true" />}
        <input type="range" min={0} max={durationMs} step={100} value={Math.round(ms)} disabled={!media}
          aria-label={`Позиция: ${label}`} aria-valuetext={`${formatTime(ms)} из ${formatTime(durationMs)}`}
          onChange={(e) => go(Number(e.target.value), playing)} />
      </div>
      <div className="track-controls">
        <button type="button" className="play" onClick={toggle} disabled={!media} aria-label={`${playing ? 'Пауза' : 'Слушать'}: ${label}`}>
          <svg viewBox="0 0 24 24" aria-hidden="true">{playing ? <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" /> : <path d="M8 5l11 7-11 7z" />}</svg>
        </button>
        <span className="time">{formatTime(ms)} / {formatTime(durationMs)}</span>
        {!media && !error && <span className="hint">Загружаю запись…</span>}
        {media && !media.peaks && <span className="hint">Волну нарисовать не вышло, звук можно включить.</span>}
      </div>
      {error && <p className="problem" role="alert">{error} <button type="button" className="link" onClick={retry}>Повторить</button></p>}
      {mine && state.error && <p className="problem" role="alert">{state.error}</p>}
    </div>
  );
}

export function Sound({ owner, asset, anchorMs, label }: { owner: string; asset: AssetRef; anchorMs: number | null; label: string }) {
  const loaded = useMedia(asset.id);
  useEffect(() => () => player.stop(owner), [owner]);
  return <Track owner={owner} {...loaded} durationMs={asset.durationMs} anchorMs={anchorMs} label={label} />;
}

export interface Version { role: 'source' | 'variant' | 'outcome'; name: string; author: string; asset: AssetRef; anchorMs: number | null }

/** Две версии на одной шкале. Переключение сохраняет место и то, играло или стояло. */
export function Compare({ owner, source, variant, outcome, showOutcome }: {
  owner: string; source: Version; variant: Version; outcome: Version | null; showOutcome: number;
}) {
  const [role, setRole] = useState<Version['role']>(outcome && showOutcome ? 'outcome' : 'variant');
  const [other, setOther] = useState<'variant' | 'outcome'>(outcome && showOutcome ? 'outcome' : 'variant');
  const versions = { source, variant, outcome };
  const active = versions[role] ?? variant;
  const second = versions[other] ?? variant;
  const timing = (v: Version) => ({ durationMs: v.asset.durationMs, anchorMs: v.anchorMs });
  const [idleMs, setIdleMs] = useState(() => leadIn(timing(active)));
  const media = { source: useMedia(source.asset.id), variant: useMedia(variant.asset.id), outcome: useMedia(outcome?.asset.id ?? null) };
  const state = usePlayer();
  const tabs = useId();

  useEffect(() => () => player.stop(owner), [owner]);

  const show = (next: Version) => {
    if (next.role === active.role) return;
    const mine = state.owner === owner;
    const at = mapPosition(mine ? player.position() : idleMs, timing(active), timing(next));
    const file = media[next.role].media;
    setRole(next.role);
    setIdleMs(at);
    if (mine && file) void player.open(owner, file, at, state.playing);
    else if (mine) player.stop(owner);
  };
  const pair = (next: 'variant' | 'outcome') => {
    const target = versions[next];
    if (!target) return;
    setOther(next);
    if (role !== 'source') show(target);
  };

  // Переход из уведомления «вот что получилось» сразу открывает нужную пару.
  useEffect(() => {
    if (showOutcome && outcome) { setOther('outcome'); show(outcome); }
    // eslint-disable-next-line
  }, [showOutcome]);

  const loaded = media[active.role];
  return (
    <div className="compare">
      {outcome && (
        <div className="pairs" role="group" aria-label="Что сравнить">
          <button type="button" aria-pressed={other === 'variant'} onClick={() => pair('variant')}>Исходник / Вариант</button>
          <button type="button" aria-pressed={other === 'outcome'} onClick={() => pair('outcome')}>Исходник / Итог</button>
        </div>
      )}
      <div className="tabs" role="group" aria-label="Версия">
        {[source, second].map((v) => (
          <button key={v.role} id={`${tabs}-${v.role}`} type="button" aria-pressed={v.role === active.role} onClick={() => show(v)}>
            <b>{v.name}</b><span>{v.author}</span>
          </button>
        ))}
      </div>
      <Track owner={owner} {...loaded} durationMs={active.asset.durationMs} anchorMs={active.anchorMs}
        label={`${active.name}, ${active.author}`} idleMs={idleMs} onMove={setIdleMs} />
      {active.anchorMs !== null && (
        <button type="button" className="link" disabled={!loaded.media}
          onClick={() => loaded.media && void player.open(owner, loaded.media, leadIn(timing(active)), true)}>
          Повторить с {formatTime(leadIn(timing(active)))}
        </button>
      )}
    </div>
  );
}
