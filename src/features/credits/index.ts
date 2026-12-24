// Титры и изнанка: кто делал вещь и как она шла к себе.
import { fillSlot } from '@/core/slots';
import { noticeText } from '@/features/safety';
import { CreditsBlock, Joint, MyJoint } from './Credits';
import './local';
import { PathButton } from './Path';
import { useT } from './words';

fillSlot('thing.actions', 'path', PathButton, { order: 20 });
fillSlot('thing.sections', 'credits', CreditsBlock, { order: 20 });
fillSlot('world.sections', 'credits', Joint, { order: 10 });
fillSlot('me.sections', 'credits', MyJoint, { order: 30, when: (p) => p.part === 'mine' });

noticeText('credit_ask', (n, { name, thing }) => ({ title: useT.now().askTitle(name), text: thing, to: `/credits/${n.thing_id}` }));
noticeText('credit_yes', (n, { name, thing }) => ({ title: useT.now().nYes(name), text: thing, to: `/thing/${n.thing_id}` }));
noticeText('credit', (n, { name, thing }) => ({ title: useT.now().nWrote(name), text: thing, to: `/credits/${n.thing_id}` }));

export { CreditsPage } from './Credits';
export { PathPage } from './Path';
