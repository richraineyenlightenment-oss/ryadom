// Миры живут в чужих экранах: фон за содержимым и кромка поверх окна.
import { fillSlot } from '@/core/slots';
import { Back } from './fx/Back';
import { Front } from './fx/Front';

fillSlot('world.back', 'worlds', Back);
fillSlot('app.overlay', 'worlds', Front, { order: 5 });

export { Bring } from './Bring';
export { Enter } from './Enter';
export { Invite } from './Invite';
export { LookAround } from './LookAround';
export { Me } from './Me';
export { Wait } from './Wait';
export { WorldEditor } from './WorldEditor';
export { WorldPage } from './WorldPage';
