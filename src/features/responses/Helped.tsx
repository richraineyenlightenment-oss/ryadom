import { useRpc } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import { Glass, T } from '@/core/ui';
import { useT } from './words';

/** «Отклики помогли 12 раз». Нечего показать: не показываем ничего. */
export function Helped({ profile }: { profile: { id: string } }) {
  const t = useT(), me = useMe(), n = useRpc('helped_times', { person: profile.id }, { enabled: !!me, tables: ['replies', 'blocks'] }).data;
  return n ? <Glass style={{ paddingVertical: 12 }}><T look="lead">{t.helped(n)}</T></Glass> : null;
}
