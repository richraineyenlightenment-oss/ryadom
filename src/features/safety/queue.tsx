import type { Slots } from '@/core/slots';
import { useMe } from '@/core/data/who';
import { NewsRow } from './News';
import { useIsModerator, useQueue } from './settings';

/** Блок в «Я»: что нового и очередь модератора. */
export function MySection({ profile }: Slots['me.sections']) { const me = useMe(), mod = useIsModerator(), q = useQueue(mod); return profile.id === me ? <NewsRow mod={mod} waiting={q.total} /> : null; }
