import { useRows } from '@/core/data/query';
import { Dot } from '@/core/ui';
import { useMe } from '@/core/data/who';

/** Точка: есть непрочитанное в «Что нового». */
export function FreshNews() { const me = useMe(); return useRows('notices', { where: { owner_id: me ?? undefined, seen_at: null } }, { live: true }).data?.length ? <Dot /> : null; }
