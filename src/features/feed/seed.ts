// Примеры ленты: цвета картинок посчитаны tone.ts, метки и отметки придуманы для показа.
import type { Data } from '@/core/db/local';
import { PEOPLE, THINGS, minutesAgo, row } from '@/core/data/seed';

export const LOOKS: Record<string, { tones: string[]; print: string }> = {
  'things/beat': { tones: ['green', 'yellow'], print: '070737634b535307' },
  'photos/jacket-cut': { tones: ['brown', 'dark'], print: '1f090d4d4d4d0f0f' },
  'photos/sketch': { tones: ['light'], print: '0c2949252323232a' },
  'photos/jacket2': { tones: ['brown', 'light'], print: '0446260404040411' },
  'photos/moth': { tones: ['green'], print: '00c0c0c008080808' },
  'photos/dog': { tones: ['brown', 'dark'], print: '00000010040c3070' },
  'photos/dusk': { tones: ['orange', 'brown'], print: '00008494b6940400' },
  'things/film': { tones: ['dark', 'blue', 'pink'], print: '0749494949515107' },
  'things/window': { tones: ['brown', 'light', 'orange'], print: '0113313961711907' },
  'things/hum': { tones: ['dark', 'light'], print: '01c0a28e8e617101' },
  'things/shroom': { tones: ['pink', 'light'], print: '00075353070c060e' },
  'things/patch': { tones: ['blue', 'green'], print: '0f0f176969230f0f' },
  'things/cup': { tones: ['orange', 'brown'], print: '1f1f06060e070c1c' },
};
export const STAGES: Record<string, string> = { shroom: 'praised', window: 'praised', hum: 'rising', door: 'rising', jacket: 'rising', beat: 'plain', sketch: 'plain', detail: 'plain', moth: 'plain', dog: 'plain', dusk: 'plain', patch: 'plain', pad: 'plain', puddle: 'plain' };

/** «Три кадра» делали вдвоём с Матвеем: на ней видно, как автор видит свою цифру. */
export const seed = (): Data => ({
  feed_hooks: [PEOPLE.mykyta, PEOPLE.lev, PEOPLE.sonya].map((owner_id, i) => row('feed_hooks', { owner_id, thing_id: THINGS.film, created_at: minutesAgo(300 + i * 90) })),
  feed_scores: [row('feed_scores', { root: THINGS.film, author_id: PEOPLE.anya, new_seen: 5, new_hooked: 3 })],
});
