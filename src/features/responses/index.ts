// Отклики: человек показывает кусок вещи и говорит, что сильно или слабо, а автор решает, слушать ли, и отвечает. ИИ ничего не оценивает.
import { fillSlot } from '@/core/slots';
import { noticeText } from '@/features/safety';
import { EarField } from './Ear';
import { Helped } from './Helped';
import './local';
import { Responses } from './Responses';
import { useT } from './words';

fillSlot('thing.sections', 'responses', Responses, { order: 50, when: (p) => p.thing.state === 'live' });
fillSlot('make.fields', 'responses', EarField, { order: 10 });
fillSlot('world.sections', 'responses', Helped, { order: 30 });
fillSlot('me.sections', 'responses', Helped, { order: 10, when: (p) => p.part === 'mine' });
noticeText('echo', (n, { name, data }) => ({ title: data.yes ? useT.now().echoYes(name) : useT.now().echoSaid(name), text: data.words || undefined, to: n.thing_id ? `/thing/${n.thing_id}` : null }));

/** Экрану вещи: картинка с точками, точки откликов и открыть форму, можно сразу с местом. */
export { Look } from './Look';
export { openEcho, setSpot, useDraft, useReplies } from './use';
export { isImage } from './place';
export { Responses } from './Responses';
