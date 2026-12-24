import { expect, it } from 'vitest';
import { songRef } from './links';

it('узнаёт песню и убирает хвосты', () => {
  expect(songRef('слушай https://music.apple.com/us/album/time/1650328135?i=1650328610&at=1l3v')).toEqual({ service: 'apple', url: 'https://music.apple.com/us/song/1650328610', apple: { id: '1650328610', country: 'us' } });
  expect(songRef('https://music.apple.com/ua/song/guma/1569399613')?.apple).toEqual({ id: '1569399613', country: 'ua' });
  expect(songRef('(https://open.spotify.com/intl-uk/track/4cOdK2wGLETKBW3PvgPWqT?si=abc).')?.url).toBe('https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT');
  expect(songRef('https://youtu.be/dQw4w9WgXcQ?si=1')?.url).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  expect(songRef('https://music.youtube.com/watch?v=dQw4w9WgXcQ&list=x')?.url).toBe('https://music.youtube.com/watch?v=dQw4w9WgXcQ');
  expect(songRef('https://onuka.bandcamp.com/track/time?from=x')?.service).toBe('bandcamp');
  expect(songRef('https://soundcloud.com/a/b?utm_source=x')?.url).toBe('https://soundcloud.com/a/b');
  expect(songRef('https://www.deezer.com/en/track/3135556')?.url).toBe('https://www.deezer.com/track/3135556');
});
it('не путает с чужими адресами, альбомами и списками', () => {
  for (const s of ['привет', 'https://music.apple.com.evil.com/song/1', 'https://evil.com/?u=open.spotify.com/track/1', 'https://open.spotify.com/playlist/37i9', 'https://music.apple.com/us/album/x/123', 'https://soundcloud.com/a', 'https://x.bandcamp.com/album/y', 'https://www.youtube.com/@a']) expect(songRef(s), s).toBeNull();
  expect(songRef('https://ya.ru и https://youtu.be/dQw4w9WgXcQ')?.service).toBe('youtube');
});
