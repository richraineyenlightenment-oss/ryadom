// Один звук на экран разговора: включил второе голосовое, первое замолчало.
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { files } from '@/core/data/files';
import { say } from '@/core/ui';
import { hush } from './hush';
import { pipe } from './pipe';
import { useT } from './words';

interface Sound { key: string | null; at: number; length: number; playing: boolean; toggle(key: string, src: { from: 'things' | 'talks'; path: string }, at?: number): void; stop(): void }
const Ctx = createContext<Sound>({ key: null, at: 0, length: 0, playing: false, toggle() {}, stop() {} });
export const useSound = () => useContext(Ctx);

export function SoundRoom({ children }: { children: ReactNode }) {
  const player = useAudioPlayer(null, { updateInterval: 200 }), st = useAudioPlayerStatus(player), [key, setKey] = useState<string | null>(null), turn = useRef(0), tr = useT();
  const stop = useCallback(() => { turn.current++; try { player.pause(); } catch { /* экран уже закрыт */ } }, [player]);
  useEffect(() => hush.onMusic(stop), [stop]);
  const toggle = useCallback<Sound['toggle']>(async (next, src, at) => {
    if (next === key && at === undefined && st.playing) return stop();
    const mine = ++turn.current; hush.music();
    try {
      if (next !== key) {
        setKey(next); const uri = src.from === 'talks' ? await pipe.url(src.path) : await files.url('things', src.path); if (mine !== turn.current) return;
        await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false }); player.replace({ uri });
        for (let i = 0; i < 80 && !player.isLoaded; i++) await new Promise((r) => setTimeout(r, 100));
        if (mine !== turn.current) return; if (!player.isLoaded) throw new Error('no_sound');
      }
      const over = player.duration > 0 && player.currentTime >= player.duration - 0.05;
      if (at !== undefined) await player.seekTo(at); else if (over) await player.seekTo(0);
      if (mine === turn.current) player.play();
    } catch { if (mine === turn.current) { setKey(null); say(tr.noFile); } }
  }, [key, player, st.playing, stop, tr]);
  const value = useMemo(() => ({ key, at: st.currentTime || 0, length: Number.isFinite(st.duration) ? st.duration : 0, playing: st.playing, toggle, stop }), [key, st.currentTime, st.duration, st.playing, toggle, stop]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
