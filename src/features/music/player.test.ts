import { beforeEach, expect, it, vi } from 'vitest';

type Status = Record<string, unknown>;
const h = vi.hoisted(() => ({ calls: [] as string[], on: (_: Record<string, unknown>) => {}, address: async (_b: string, p: string) => `https://x/${p}`, said: [] as string[] }));
vi.mock('expo-audio', () => ({
  setAudioModeAsync: async () => {},
  createAudioPlayer: () => ({ loop: false, addListener: (_: string, f: typeof h.on) => { h.on = f; }, play: () => h.calls.push('play'), pause: () => h.calls.push('pause'), replace: (s: { uri: string }) => h.calls.push(`replace ${s.uri}`), seekTo: async (t: number) => { h.calls.push(`seek ${t}`); }, setActiveForLockScreen: () => {}, clearLockScreenControls: () => {} }),
}));
vi.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
vi.mock('@/core/data/files', () => ({ assetOf: () => null, files: { url: (b: string, p: string) => h.address(b, p) } }));
vi.mock('@/core/i18n', () => ({ words: (d: { uk: object }) => Object.assign(() => d.uk, { now: () => d.uk }) }));
vi.mock('@/core/ui/toast', () => ({ say: (t: string) => h.said.push(t) }));
vi.mock('./apple', () => ({ preview: async () => 'https://apple/p' }));
vi.stubGlobal('__DEV__', false);
const p = await import('./player'), { useSession } = await import('@/core/data/who');

const track = (key: string) => ({ key, title: key, by: 'Аня', bucket: 'things' as const, path: key, seconds: 30 }), tick = () => new Promise((r) => setTimeout(r, 0)), s = () => p.usePlayer.getState();
const status = (x: Status = {}) => h.on({ isLoaded: true, playing: true, currentTime: 1, duration: 30, didJustFinish: false, isBuffering: false, error: null, ...x }), last = (w: string) => h.calls.filter((c) => c.startsWith(w)).at(-1);
beforeEach(() => { p.stop(); h.calls.length = 0; h.said.length = 0; h.address = async (_b, path) => `https://x/${path}`; });

it('быстрое переключение: звучит последний, опоздавшая ссылка первого не перебивает', async () => {
  const late: Record<string, (v: string) => void> = {}; h.address = (_b, path) => new Promise((r) => { late[path] = r; });
  p.play([track('a')]); await tick(); p.play([track('b')]); await tick(); late.b('https://x/b'); await tick(); late.a('https://x/a'); await tick();
  expect(h.calls.filter((c) => c.startsWith('replace'))).toEqual(['replace https://x/b']);
});
it('пауза во время загрузки остаётся паузой', async () => { p.play([track('a')]); p.toggle(); await tick(); expect(h.calls).not.toContain('play'); expect(s().playing).toBe(false); });
it('события прошлого трека не путают новый', async () => {
  p.play([track('a'), track('b')]); await tick(); status(); p.skip(1); status({ playing: false, currentTime: 9 }); status({ didJustFinish: true });
  expect(s().at).toBe(1); expect(s().playing).toBe(true); await tick(); expect(last('replace')).toBe('replace https://x/b');
});
it('конец включает следующий один раз, последний останавливается в начале', async () => {
  p.play([track('a'), track('b'), track('c')]); await tick(); status(); status({ didJustFinish: true }); status({ didJustFinish: true }); await tick(); expect(s().at).toBe(1);
  p.jumpTo(2); await tick(); status(); status({ didJustFinish: true }); expect(s()).toMatchObject({ at: 2, playing: false, time: 0 }); expect(last('seek')).toBe('seek 0');
});
it('версия меняется на той же секунде и не сбивает очередь', async () => {
  p.play([track('a'), track('b')]); await tick(); status({ currentTime: 12 }); p.swap(track('a2')); await tick(); status({ currentTime: 0 });
  expect(last('seek')).toBe('seek 12'); expect(s().list.map((x) => x.key)).toEqual(['a2', 'b']);
});
it('версия сразу после включения: «не играю» во время разгона это не пауза', async () => {
  p.play([track('a')]); await tick(); status({ playing: false, currentTime: 0 }); expect(s().playing).toBe(true);
  p.swap(track('a2')); await tick(); expect(last('replace')).toBe('replace https://x/a2'); expect(h.calls.at(-1)).toBe('play');
  status(); p.seek(0); status({ playing: false, currentTime: 0 }); expect(s().playing).toBe(true);
});
it('паузу снаружи (звонок, наушники, замок) видно, и включить можно снова', async () => {
  p.play([track('a')]); await tick(); status(); status({ playing: false, currentTime: 5 }); expect(s().playing).toBe(false);
  status({ currentTime: 6 }); expect(s().playing).toBe(true);
});
it('истёкшая ссылка: один тихий повтор с того же места, потом слова', async () => {
  p.play([track('a')]); await tick(); status({ currentTime: 7 }); h.calls.length = 0; status({ error: '403' }); await tick();
  expect(h.calls).toContain('replace https://x/a'); expect(h.said).toEqual([]); status(); expect(last('seek')).toBe('seek 7');
  h.address = async () => { throw new Error('нет'); }; p.play([track('z')]); await tick(); await tick(); await tick(); expect(h.said).toHaveLength(1); expect(s().playing).toBe(false);
});
it('отрывок чужой песни не попадает в очередь', async () => {
  const song = { key: 'https://m', title: 'Time', by: 'ONUKA', song: { url: 'https://m', id: '1', country: 'us', cover: '' } };
  p.play([track('a'), song, track('b')]); expect(s().list.map((x) => x.key)).toEqual(['a', 'b']); p.play([track('a'), song], 1); await tick(); expect(s().list).toHaveLength(1); expect(last('replace')).toBe('replace https://apple/p');
});
it('голосовое и музыка уступают друг другу, выход из аккаунта глушит', async () => {
  const voice = vi.fn(), off = p.beforeMusic(voice); p.play([track('a')]); expect(voice).toHaveBeenCalledTimes(1); await tick(); status(); p.pauseMusic(); expect(s().playing).toBe(false); off(); p.toggle(); expect(voice).toHaveBeenCalledTimes(1);
  useSession.setState({ ready: true, id: 'x' }); useSession.setState({ id: null }); expect(s().list).toEqual([]);
});
