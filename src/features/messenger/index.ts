import { fillSlot } from '@/core/slots';
import { useCircleOfTalk } from '@/features/circles';
import { beforeMusic, pauseMusic } from '@/features/music';
import { useCrewOfTalk } from '@/features/ties';
import { circleOfTalk } from './circle';
import { WriteAbout } from './WriteAbout';
import { hush } from './hush';
import './local';
import { keepTalking } from './pipe';

import { FreshTalk } from './Talks';

export { Talks } from './Talks';
export { TalkPage } from './TalkPage';

circleOfTalk.use = (talk) => { const circle = useCircleOfTalk(talk), crew = useCrewOfTalk(talk); return circle ? { ...circle, to: `/circle/${circle.id}` } : crew ? { ...crew, to: `/crew/${crew.id}` } : null; };
hush.wire(pauseMusic, beforeMusic);
keepTalking();
fillSlot('tab.mark', 'messenger', FreshTalk, { when: (p) => p.tab === 'people' });
fillSlot('thing.actions', 'messenger', WriteAbout, { order: 40, when: (p) => p.thing.state === 'live' });
