// Ссылка на чужую песню: узнать сервис, убрать хвосты слежки, достать номер песни у Apple.
export const SERVICES = { apple: 'Apple Music', spotify: 'Spotify', youtube: 'YouTube Music', soundcloud: 'SoundCloud', bandcamp: 'Bandcamp', deezer: 'Deezer' } as const;
export type Service = keyof typeof SERVICES;
export interface SongRef { service: Service; url: string; /** Номер песни и страна магазина, только у Apple: по ним ищется отрывок. */ apple?: { id: string; country: string } }

const LINK = /https?:\/\/[^\s<>"'«»]+/gi;

/** Первая ссылка на песню в тексте или null. */
export function songRef(text: string): SongRef | null {
  for (const raw of text.match(LINK) ?? []) { const r = one(raw.replace(/[).,;!?]+$/, '')); if (r) return r; }
  return null;
}
export const songUrl = (text: string) => songRef(text)?.url ?? null;

function one(raw: string): SongRef | null {
  let u: URL; try { u = new URL(raw); } catch { return null; }
  const host = u.hostname.toLowerCase().replace(/^(www|m)\./, ''), path = u.pathname.replace(/\/+$/, ''), part = path.split('/').filter(Boolean);
  if (host === 'music.apple.com' || host === 'itunes.apple.com') {
    const country = /^[a-z]{2}$/i.test(part[0] ?? '') ? part[0].toLowerCase() : 'us', kind = part.find((p) => p === 'album' || p === 'song');
    const id = u.searchParams.get('i') ?? (kind === 'song' ? part.at(-1) : null);
    // Альбомы и списки целиком не берём: карточка про одну песню.
    return id && /^\d{1,20}$/.test(id) ? { service: 'apple', url: `https://music.apple.com/${country}/song/${id}`, apple: { id, country } } : null;
  }
  if (host === 'open.spotify.com') { const i = part.indexOf('track'), id = part[i + 1]; return i >= 0 && /^[A-Za-z0-9]+$/.test(id ?? '') ? { service: 'spotify', url: `https://open.spotify.com/track/${id}` } : null; }
  if (host === 'spotify.link') return part[0] ? { service: 'spotify', url: `https://spotify.link/${part[0]}` } : null;
  if (host === 'youtu.be' || host === 'youtube.com' || host === 'music.youtube.com') {
    const id = host === 'youtu.be' ? part[0] : u.searchParams.get('v');
    return id && /^[\w-]{6,20}$/.test(id) ? { service: 'youtube', url: `https://${host === 'music.youtube.com' ? 'music' : 'www'}.youtube.com/watch?v=${id}` } : null;
  }
  if (host === 'soundcloud.com') return part.length === 2 && part[1] !== 'sets' ? { service: 'soundcloud', url: `https://soundcloud.com${path}` } : null;
  if (host === 'on.soundcloud.com') return part[0] ? { service: 'soundcloud', url: `https://on.soundcloud.com/${part[0]}` } : null;
  if (/^[a-z0-9-]+\.bandcamp\.com$/.test(host)) return part[0] === 'track' && part[1] ? { service: 'bandcamp', url: `https://${host}${path}` } : null;
  if (host === 'deezer.com') { const i = part.indexOf('track'), id = part[i + 1]; return i >= 0 && /^\d+$/.test(id ?? '') ? { service: 'deezer', url: `https://www.deezer.com/track/${id}` } : null; }
  if (host === 'link.deezer.com') return part.length ? { service: 'deezer', url: `https://link.deezer.com${path}` } : null;
  return null;
}
