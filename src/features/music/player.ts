// Общий плеер: один на всё приложение и живёт вне экранов, поэтому переходы его не обрывают.
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer, type AudioStatus } from 'expo-audio';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { assetOf, files, type Bucket } from '@/core/data/files';
import { useSession } from '@/core/data/who';
import { words } from '@/core/i18n';
import { say } from '@/core/ui/toast';
import { preview } from './apple';

export interface Track {
  /** Номер файла или песни. По нему экран узнаёт, что играет именно он. */
  key: string; title: string; by: string;
  /** Свой звук лежит в хранилище. */
  bucket?: Bucket; path?: string;
  thingId?: string; authorId?: string; label?: string; seconds?: number | null; wave?: number[] | null;
  /** Чужая песня: отрывок у Apple и ссылка туда. */
  song?: { url: string; id: string; country: string; cover: string };
}
interface Now { list: Track[]; at: number; playing: boolean; loading: boolean; time: number; duration: number; repeat: boolean }
const EMPTY: Now = { list: [], at: 0, playing: false, loading: false, time: 0, duration: 0, repeat: false };
export const usePlayer = create<Now>(() => EMPTY);
export const useTrack = () => usePlayer((s) => s.list[s.at] ?? null);
const now = usePlayer.getState, set = usePlayer.setState;

const t = words({ uk: { fail: 'Звук не відкрився. Спробуй ще раз', song: 'Уривок не відкрився. Послухай у сервісі за кнопкою' }, ru: { fail: 'Звук не открылся. Попробуй ещё раз', song: 'Отрывок не открылся. Послушай в сервисе по кнопке' } });
/** Временная ссылка на закрытый файл живёт час, берём новую чуть раньше. */
const FRESH = 50 * 60_000;

let player: AudioPlayer | null = null, turn = 0, /** Источник уже новый: до этого состояния приходят ещё от прошлого трека. */ ready = false, live = false, /** Звук после команды «играть» уже пошёл: только теперь отчёту о паузе можно верить. */ sounding = false, ended = false, retried = false, jump = 0, openedAt = 0;
const before = new Set<() => void>();
/** Что остановить, когда включают музыку: голосовое, запись, видео. Возвращает отписку. */
export function beforeMusic(stop: () => void) { before.add(stop); return () => { before.delete(stop); }; }
const quiet = () => before.forEach((f) => f());
const mode = () => setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: 'doNotMix', allowsRecording: false });

function engine() {
  if (player) return player;
  player = createAudioPlayer(null, { updateInterval: 250 }); player.addListener('playbackStatusUpdate', onStatus);
  return player;
}
async function load(track: Track, at = 0, play = true) {
  const my = ++turn; ready = false; live = false; sounding = false; ended = false; jump = at;
  if (play) quiet();
  player?.pause(); set({ playing: play, loading: true, time: at, duration: track.seconds ?? 0 });
  try {
    await mode();
    const asset = track.path ? assetOf(track.path) : null, uri = asset ? null : track.song ? await preview(track.song) : await files.url(track.bucket!, track.path!);
    if (my !== turn) return;
    const p = engine(); p.replace(asset ?? { uri: uri! }); ready = true; p.loop = now().repeat; openedAt = Date.now();
    const next = () => skip(1), prior = () => skip(-1);
    // На замке телефона у expo-audio есть только перемотка, а в браузере работают и клавиши «дальше» и «назад».
    if (Platform.OS === 'web') Object.assign(p, { next, previous: prior });
    const many = Platform.OS === 'web' && now().list.length > 1;
    p.setActiveForLockScreen(true, { title: track.title, artist: track.by, ...(track.song?.cover ? { artworkUrl: track.song.cover } : {}) }, { showSeekForward: true, showSeekBackward: true, showNextTrack: many, showPreviousTrack: many });
    if (now().playing) p.play();
  } catch (e) { if (my === turn) broken(e); }
}
function broken(e?: unknown) {
  const track = now().list[now().at]; if (!track) return;
  if (__DEV__) console.warn('Плеер:', e);
  // Первый раз берём свежую ссылку молча: старая могла истечь.
  if (!retried && !track.song) { retried = true; void load(track, now().time, now().playing); return; }
  turn++; ready = false; live = false; player?.pause(); set({ playing: false, loading: false }); say(track.song ? t.now().song : t.now().fail);
}
function onStatus(s: AudioStatus) {
  if (!ready || !now().list.length) return;
  if (s.error) { ready = false; broken(s.error); return; }
  if (!s.isLoaded) return;
  if (!live) {
    if (s.didJustFinish) return; // хвост прошлого трека
    live = true; retried = false;
    if (jump > 0) { void player!.seekTo(jump); jump = 0; set({ loading: false, duration: s.duration || now().duration }); return; }
  }
  if (s.didJustFinish) {
    if (ended) return; ended = true;
    const { list, at } = now();
    if (at + 1 < list.length) start(at + 1); else { player!.pause(); void player!.seekTo(0); set({ playing: false, time: 0 }); }
    return;
  }
  // Пока звук разгоняется или перематывается, проигрыватель сообщает «не играю». Это не пауза: верим ей (звонок, наушники, замок), только когда звук уже шёл.
  const on = Platform.OS === 'web' ? !player!.paused : s.playing;
  if (on) { sounding = true; ended = false; }
  set({ loading: false, time: s.currentTime, duration: s.duration || now().duration, playing: on || (now().playing && (!sounding || s.isBuffering)) });
}
const start = (at: number, time = 0) => { retried = false; set({ at }); void load(now().list[at], time); };

/** Включить. list это очередь, дальше заиграет следующий. Отрывки чужих песен играют только по одному. */
export function play(list: Track[], at = 0, time = 0) {
  if (!list[at]) return;
  const line = list[at].song ? [list[at]] : list.filter((x) => !x.song), i = line.findIndex((x) => x.key === list[at].key);
  set({ list: line, at: i }); start(i, time);
}
/** Звук вне вещей, например файл из переписки. */
export const playFile = (f: { bucket: Bucket; path: string; title: string; by: string; seconds?: number | null }) => { if (now().list[now().at]?.key === f.path) toggle(); else play([{ ...f, key: f.path }]); };
export function toggle() {
  const s = now(), track = s.list[s.at]; if (!track) return;
  if (s.playing) { player?.pause(); set({ playing: false }); return; }
  if (s.loading) { quiet(); set({ playing: true }); return; }
  if (!live || (!track.song && Date.now() - openedAt > FRESH)) { retried = false; void load(track, s.time); return; }
  quiet(); ended = false; sounding = false; set({ playing: true }); void mode().catch(() => {}).then(() => { if (now().playing) player?.play(); });
}
/** Замолчать: голосовое, запись, звонок. Место в треке остаётся. */
export function pauseMusic() { if (now().playing) toggle(); }
export function seek(time: number) {
  const s = now(), to = Math.max(0, Math.min(time, (s.duration || time) - 0.05));
  set({ time: to }); ended = false; sounding = false; if (live) void player?.seekTo(to); else jump = to;
}
/** Соседний трек. Назад после третьей секунды возвращает в начало, как все привыкли. */
export function skip(by: 1 | -1) {
  const s = now(); if (by < 0 && (s.time > 3 || s.at === 0)) { seek(0); return; }
  if (s.list[s.at + by]) start(s.at + by);
}
export const jumpTo = (at: number) => { if (now().list[at]) start(at); };
/** Другая версия того же трека: место в очереди и секунда сохраняются. */
export function swap(track: Track) {
  const s = now(); if (!s.list[s.at] || s.list[s.at].key === track.key) return;
  retried = false; set({ list: s.list.map((x, i) => (i === s.at ? track : x)) }); void load(track, Math.min(s.time, Math.max(0, (track.seconds ?? Infinity) - 1)), s.playing);
}
export function setRepeat(repeat: boolean) { set({ repeat }); if (player) player.loop = repeat; }
export function stop() { turn++; ready = false; live = false; player?.pause(); player?.clearLockScreenControls(); set({ ...EMPTY, repeat: now().repeat }); }

// Сменился человек: чужая музыка не продолжает играть.
useSession.subscribe((s, was) => { if (was.ready && s.id !== was.id) stop(); });
export const clock = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
