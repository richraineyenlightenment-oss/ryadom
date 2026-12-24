import { fillSlot } from '@/core/slots';
import { LessMenu } from './Less';
import { KinBlock } from './Kin';
import './pick';
import { ScoreCard } from './Hook';
import { Shelf } from './Shelf';
import { MarksSync } from './use';

export { Today } from './Today';
export { ThingPage } from './ThingPage';
export { Make } from './Make';
export { Day } from './Day';
export { FollowPage, FreshPage, VibePage } from './Sections';
export { KinPage } from './Kin';
export { Tile, Tiles } from './Tile';
export { photoMeta, pickPhotos, uploadPhoto, type Photo } from './photo';
export { TakeMark } from './TakeMark';
export { useMarksSync } from './use';
/** Карте: что лента учитывает о вошедшем человеке и какие вещи из-за чего пришли. */
export { useFeedRoots } from './roots';
export type { Root } from './rootsOf';

fillSlot('app.overlay', 'feed-marks', MarksSync, { order: 1 });
fillSlot('thing.menu', 'feed-less', LessMenu, { order: 20 });
fillSlot('circles.top', 'feed-kin', KinBlock, { order: 20 });
fillSlot('thing.sections', 'feed-score', ScoreCard, { order: 10, when: (p) => p.thing.state === 'live' });
fillSlot('me.sections', 'feed-shelf', Shelf, { order: 20, when: (p) => p.part !== 'top' });
