// Музыка живёт в чужих экранах: плеер в вещи, пометки под ней, полка в мире и в «Я», мини-плеер поверх всего.
import { fillSlot } from '@/core/slots';
import { Mini } from './Mini';
import { Notes } from './notes';
import { MyMusic, WorldMusic } from './shelf';
import { SoundBody } from './sound';

const sounds = (p: { files: { kind: string }[] }) => p.files.some((f) => f.kind === 'audio');
fillSlot('thing.body', 'music', SoundBody, { order: 10, when: sounds });
fillSlot('thing.sections', 'music', Notes, { order: 10, when: sounds });
fillSlot('world.sections', 'music', WorldMusic, { order: 40 });
fillSlot('me.sections', 'music', MyMusic, { order: 40, when: (p) => p.part === 'kept' });
fillSlot('app.overlay', 'music', Mini);

export { Listen } from './Listen';
export { Music } from './Music';
export { SongLink } from './song';
export { songUrl } from './links';
export { isSoundNote } from './notes';
export { beforeMusic, pauseMusic, playFile } from './player';
export { PlayButton } from './sound';
export { pickSound, playThing, soundFile, useIsOn, type PickedSound } from './tracks';
