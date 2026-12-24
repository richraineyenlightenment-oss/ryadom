import { fillSlot } from '@/core/slots';
import { WriteAbout } from './WriteAbout';
import './local';
import { keepTalking } from './pipe';

export { Talks } from './Talks';
export { TalkPage } from './TalkPage';

keepTalking();
fillSlot('thing.actions', 'messenger', WriteAbout, { order: 40, when: (p) => p.thing.state === 'live' });
