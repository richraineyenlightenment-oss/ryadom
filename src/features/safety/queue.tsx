import type { Slots } from '@/core/slots';
import { useRows } from '@/core/data/query';
import { Dot } from '@/core/ui';
import { useMe } from '@/core/data/who';
import { NewsRow } from './News';
import { useIsModerator, useQueue } from './settings';

/** Блок в «Я»: что нового и очередь модератора. */
export function MySection({ profile }: Slots['me.sections']) { const me = useMe(), mod = useIsModerator(), q = useQueue(mod); return profile.id === me ? <NewsRow mod={mod} waiting={q.total} /> : null; }
/** Точка: есть непрочитанное в «Что нового». */
export function FreshNews() { const me = useMe(); return useRows('notices', { where: { owner_id: me ?? undefined, seen_at: null } }, { live: true }).data?.length ? <Dot /> : null; }
