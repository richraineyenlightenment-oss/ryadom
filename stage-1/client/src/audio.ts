import { useEffect, useState, useSyncExternalStore } from 'react';
import { api, messageOf } from './api.ts';

const BARS = 160;

export interface Media { id: string; url: string; peaks: number[] | null }

/** Настоящая форма волны из файла. Не получилось декодировать — null, и рисуем просто шкалу. */
async function readPeaks(blob: Blob): Promise<number[] | null> {
  try {
    const audio = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(await blob.arrayBuffer());
    const data = audio.getChannelData(0);
    const step = data.length / BARS;
    const peaks = Array.from({ length: BARS }, (_, bar) => {
      let peak = 0;
      const end = Math.floor((bar + 1) * step);
      for (let i = Math.floor(bar * step); i < end; i++) peak = Math.max(peak, Math.abs(data[i]!));
      return peak;
    });
    const top = Math.max(...peaks);
    return peaks.map((peak) => (top ? peak / top : 0));
  } catch {
    return null;
  }
}

const makeMedia = async (id: string, blob: Blob): Promise<Media> =>
  ({ id, url: URL.createObjectURL(blob), peaks: await readPeaks(blob) });

// Файлы скачиваются с правами текущего участника и живут, пока он не сменился.
const cache = new Map<string, Promise<Media>>();

function loadAsset(assetId: string): Promise<Media> {
  let media = cache.get(assetId);
  if (!media) {
    media = api.blob(`/assets/${assetId}`).then((blob) => makeMedia(assetId, blob));
    cache.set(assetId, media);
    media.catch(() => cache.delete(assetId));
  }
  return media;
}

export function forgetMedia() {
  player.stop();
  for (const media of cache.values()) media.then((m) => URL.revokeObjectURL(m.url), () => {});
  cache.clear();
}

export function useMedia(source: string | File | null) {
  const [state, setState] = useState<{ source: typeof source; media: Media | null; error: string | null }>({ source, media: null, error: null });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!source) return;
    let live = true;
    const pending = typeof source === 'string' ? loadAsset(source) : makeMedia(`draft-${crypto.randomUUID()}`, source);
    pending.then(
      (media) => live && setState({ source, media, error: null }),
      (error) => live && setState({ source, media: null, error: messageOf(error) }),
    );
    return () => {
      live = false;
      if (typeof source !== 'string') pending.then((media) => URL.revokeObjectURL(media.url), () => {});
    };
  }, [source, attempt]);
  const fresh = state.source === source;
  return {
    media: fresh ? state.media : null,
    error: fresh ? state.error : null,
    retry: () => { setState({ source, media: null, error: null }); setAttempt((n) => n + 1); },
  };
}

interface PlayerState { owner: string | null; mediaId: string | null; playing: boolean; ms: number; error: string | null }

/** Один элемент audio на всю страницу: два источника одновременно звучать не могут. */
class Player {
  private audio = new Audio();
  private state: PlayerState = { owner: null, mediaId: null, playing: false, ms: 0, error: null };
  private listeners = new Set<() => void>();
  private ticket = 0;
  private loading = false;

  constructor() {
    this.audio.preload = 'auto';
    this.audio.addEventListener('ended', () => {
      if (!this.loading) this.set({ playing: false, ms: this.audio.duration * 1000 });
    });
    this.audio.addEventListener('pause', () => {
      if (!this.loading && this.state.playing) this.set({ playing: false, ms: this.audio.currentTime * 1000 });
    });
  }

  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  snapshot = () => this.state;

  private set(patch: Partial<PlayerState>) {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener();
  }

  /** Текущее место: во время загрузки — то, куда идём, иначе реальное время элемента. */
  position() {
    return this.loading || !this.state.playing ? this.state.ms : this.audio.currentTime * 1000;
  }

  private tick = () => {
    if (!this.state.playing) return;
    if (!this.loading) this.set({ ms: this.audio.currentTime * 1000 });
    requestAnimationFrame(this.tick);
  };

  async open(owner: string, media: Media, ms: number, play: boolean) {
    const ticket = ++this.ticket;
    this.loading = true;
    this.audio.pause();
    const wasPlaying = this.state.playing;
    this.set({ owner, mediaId: media.id, ms, playing: play, error: null });
    if (play && !wasPlaying) requestAnimationFrame(this.tick);
    try {
      if (this.audio.src !== media.url) {
        await new Promise<void>((done, fail) => {
          this.audio.onloadedmetadata = () => done();
          this.audio.onerror = () => fail(new Error('media'));
          this.audio.src = media.url;
        });
      }
      if (ticket !== this.ticket) return;
      this.audio.currentTime = ms / 1000;
      const atEnd = ms / 1000 >= this.audio.duration - 0.01;
      if (play && !atEnd) await this.audio.play();
      if (ticket !== this.ticket) return;
      this.loading = false;
      if (play && atEnd) this.set({ playing: false });
    } catch {
      if (ticket !== this.ticket) return;
      this.loading = false;
      this.set({ playing: false, error: 'Браузер не смог воспроизвести эту запись.' });
    }
  }

  pause() {
    const ms = this.position();
    this.ticket++;
    this.loading = false;
    this.set({ playing: false, ms });
    this.audio.pause();
  }

  stop(owner?: string) {
    if (owner && this.state.owner !== owner) return;
    this.pause();
    this.set({ owner: null, mediaId: null, ms: 0, error: null });
  }
}

export const player = new Player();
export const usePlayer = () => useSyncExternalStore(player.subscribe, player.snapshot);
