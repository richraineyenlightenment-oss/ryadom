import { createAudioPlayer } from 'expo-audio';
import { bytes } from '@/core/data/blobs';
import { measure, type Measured } from './measure';

/** Телефон: волна из байтов, длину остальных форматов спрашиваем у проигрывателя. */
export async function decode(uri: string): Promise<Measured> {
  const m = measure(await bytes(uri)); if (m.seconds) return m;
  const p = createAudioPlayer({ uri });
  try { for (let i = 0; i < 50 && !(p.isLoaded && p.duration > 0); i++) await new Promise((r) => setTimeout(r, 100)); return { ...m, seconds: p.duration > 0 ? p.duration : null }; } finally { p.remove(); }
}
