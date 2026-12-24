import { bytes } from '@/core/data/blobs';
import { BARS, bars, measure, type Measured } from './measure';

export async function decode(uri: string): Promise<Measured> {
  const data = await bytes(uri);
  try {
    const a = await new OfflineAudioContext(1, 1, 22050).decodeAudioData(data.slice(0)), s = a.getChannelData(0), n = BARS * 20, step = Math.max(1, Math.floor(s.length / n / 60));
    const loud = Float32Array.from({ length: n }, (_, i) => { let sum = 0, k = 0; for (let f = Math.floor((i * s.length) / n); f < Math.floor(((i + 1) * s.length) / n); f += step, k++) sum += s[f] ** 2; return Math.sqrt(sum / Math.max(1, k)); });
    return { seconds: a.duration, wave: bars(loud) };
  } catch { return measure(data); }
}
