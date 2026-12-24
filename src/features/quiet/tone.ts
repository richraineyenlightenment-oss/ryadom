// Бинауральный тон: в левом ухе 200 Гц, в правом чуть больше, и слышна разница. Поэтому без наушников его нет. Файлы на 10 секунд идут по кругу.
import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { useEffect, useState } from 'react';
import { say } from '@/core/ui';
import { beforeMusic, pauseMusic } from '@/features/music';

export const TONES = [{ id: 'alpha', hz: 10 }, { id: 'theta', hz: 6 }] as const;
export type ToneId = (typeof TONES)[number]['id'];
export function useTone(fail: string) {
  const alpha = useAudioPlayer(require('../../../assets/quiet/alpha.wav')), theta = useAudioPlayer(require('../../../assets/quiet/theta.wav')), [on, setOn] = useState<ToneId | null>(null);
  // Музыка и тон вместе не играют: включил одно, другое замолчало.
  useEffect(() => beforeMusic(() => setOn(null)), []);
  useEffect(() => {
    const all = { alpha, theta }; for (const x of TONES) { all[x.id].loop = true; if (x.id !== on) all[x.id].pause(); }
    if (!on) return; pauseMusic(); setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'doNotMix' }).then(() => { all[on].volume = 0.5; all[on].play(); }).catch(() => { setOn(null); say(fail); });
  }, [on, alpha, theta, fail]);
  return [on, setOn] as const;
}
