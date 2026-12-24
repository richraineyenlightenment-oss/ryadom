import { fillSlot } from '@/core/slots';
import { PersonMenu, ThingMenu } from './Block';
import { Keeper } from './Hold';
import './local';
import { MySection } from './queue';

fillSlot('thing.menu', 'safety', ThingMenu, { order: 90 });
fillSlot('world.menu', 'safety', PersonMenu, { order: 90 });
fillSlot('me.sections', 'safety', MySection, { order: 10, when: (p) => p.part === 'top' });
fillSlot('app.overlay', 'safety', Keeper, { order: 99 });

export { Block, Blocked } from './Block';
export { Consent, useConsent } from './Consent';
export { LabelPicker, Veil, saveLabels, type Label } from './Labels';
export { Leave, Take } from './Leave';
export { News, noticeText } from './News';
export { Report } from './Report';
export { Review } from './Review';
export { Notify, Privacy, Settings } from './Settings';
export { ChildPage, DeletePage, PrivacyPage, RulesPage, TermsPage, TextPage } from './TextPage';
