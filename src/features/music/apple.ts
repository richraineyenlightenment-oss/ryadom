// Поиск песни и тридцатисекундный отрывок из открытого поиска iTunes. Условия Apple: отрывок только слушать, не сохранять,
// показывать рядом с кнопкой в Apple Music и подписью, откуда он. Поэтому адрес отрывка берём в момент нажатия и никуда не пишем.
// https://performance-partners.apple.com/search-api
import { DbError } from '@/core/db/types';

const HOST = 'https://itunes.apple.com';
export interface Found { id: string; country: string; title: string; artist: string; cover: string; preview: string | null }
type Raw = { kind?: string; trackId?: number; trackName?: string; artistName?: string; artworkUrl100?: string; previewUrl?: string };

async function ask(path: string, country: string): Promise<Found[]> {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 8000);
  try {
    const r = await fetch(HOST + path, { signal: stop.signal }); if (!r.ok) throw new Error(`iTunes ${r.status}`);
    const { results = [] } = JSON.parse(await r.text()) as { results?: Raw[] };
    return results.filter((x) => x.kind === 'song' && x.trackId && x.trackName).map((x) => ({
      id: String(x.trackId), country, title: x.trackName!.slice(0, 160), artist: (x.artistName ?? '').slice(0, 160),
      cover: /^https:\/\/[a-z0-9-]+\.mzstatic\.com\//.test(x.artworkUrl100 ?? '') ? x.artworkUrl100!.replace('100x100', '300x300') : '',
      preview: /^https:\/\/[a-z0-9.-]+\.apple\.com\//.test(x.previewUrl ?? '') ? x.previewUrl! : null,
    }));
  } catch (e) { throw new DbError('offline', String(e)); } finally { clearTimeout(timer); }
}
export const search = (term: string, country = 'ua') => ask(`/search?media=music&entity=song&limit=6&country=${country}&term=${encodeURIComponent(term)}`, country);
export const lookup = async (id: string, country: string) => (await ask(`/lookup?id=${id}&country=${country}`, country))[0] ?? null;
export async function preview(s: { id: string; country: string }) {
  const found = await lookup(s.id, s.country) ?? (s.country === 'us' ? null : await lookup(s.id, 'us'));
  if (!found?.preview) throw new DbError('no_file'); return found.preview;
}
