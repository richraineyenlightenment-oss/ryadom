/** За сколько до метки начинать отрывок. */
export const LEAD_MS = 2000;

export interface TrackTiming { durationMs: number; anchorMs: number | null }

const clamp = (ms: number, max: number) => Math.min(Math.max(0, ms), max);

/** Метка 0:06 запускает звук с 0:04, у начала файла — с нуля. */
export function leadIn(track: TrackTiming): number {
  return track.anchorMs === null ? 0 : clamp(track.anchorMs - LEAD_MS, track.durationMs);
}

/**
 * Позиция во второй версии при переключении: то же смещение относительно
 * собственной метки. Если метки нет хотя бы у одной — то же время от начала.
 */
export function mapPosition(ms: number, from: TrackTiming, to: TrackTiming): number {
  const shift = from.anchorMs === null || to.anchorMs === null ? 0 : to.anchorMs - from.anchorMs;
  return clamp(ms + shift, to.durationMs);
}

export function formatTime(ms: number): string {
  const seconds = Math.floor(ms / 1000 + 1e-6);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
