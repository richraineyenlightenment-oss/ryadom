// Бинауральный тон: в левом ухе 200 Гц, в правом чуть больше, и слышна разница. Поэтому без наушников его нет. Файлы на 10 секунд идут по кругу.
import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '@/core/design/theme';
import { words } from '@/core/i18n';
import { Clear, Gel, Glass, T, say } from '@/core/ui';
import { beforeMusic, pauseMusic } from '@/features/music';

const useT = words({
  uk: { ears: 'Потрібні навушники. У кожне вухо йде свій тон, а чутно різницю між ними. Через динамік її не буде.', alpha: 'Альфа', theta: 'Тета', hz: (n: number) => `Різниця ${n} Гц`, play: (n: string) => `Увімкнути: ${n}`, stop: 'Вимкнути', soft: 'Почни з малої гучності. Це просто звук для тиші, а не лікування.', soon: 'Далі тут будуть дощ, шум, голос і тиші від авторів.', fail: 'Звук не відкрився. Спробуй ще раз' },
  ru: { ears: 'Нужны наушники. В каждое ухо идёт свой тон, а слышна разница между ними. Через динамик её не будет.', alpha: 'Альфа', theta: 'Тета', hz: (n: number) => `Разница ${n} Гц`, play: (n: string) => `Включить: ${n}`, stop: 'Выключить', soft: 'Начни с малой громкости. Это просто звук для тишины, а не лечение.', soon: 'Дальше здесь будут дождь, шум, голос и тишина от авторов.', fail: 'Звук не открылся. Попробуй ещё раз' },
});
const TONES = [{ id: 'alpha', hz: 10 }, { id: 'theta', hz: 6 }] as const;
type Id = (typeof TONES)[number]['id'];
export function Tone() {
  const t = useT(), c = useTheme(), alpha = useAudioPlayer(require('../../../assets/quiet/alpha.wav')), theta = useAudioPlayer(require('../../../assets/quiet/theta.wav')), [on, setOn] = useState<Id | null>(null);
  // Музыка и тон вместе не играют: включил одно, другое замолчало.
  useEffect(() => beforeMusic(() => setOn(null)), []);
  useEffect(() => {
    const all = { alpha, theta }; for (const x of TONES) { all[x.id].loop = true; if (x.id !== on) all[x.id].pause(); }
    if (!on) return; pauseMusic(); setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'doNotMix' }).then(() => { all[on].volume = 0.5; all[on].play(); }).catch(() => { setOn(null); say(t.fail); });
  }, [on, alpha, theta, t]);
  return (
    <View style={{ gap: 16 }}>
      <T>{t.ears}</T>
      {TONES.map((x) => <Glass key={x.id} style={{ gap: 12 }}><View><T look="title">{t[x.id]}</T><T color={c.soft}>{t.hz(x.hz)}</T></View>{on === x.id ? <Clear title={t.stop} onPress={() => setOn(null)} /> : <Gel title={t.play(t[x.id])} onPress={() => setOn(x.id)} />}</Glass>)}
      <T color={c.soft}>{t.soft}</T><T color={c.soft}>{t.soon}</T>
    </View>
  );
}
