// Поле в «Положить»: открывать ли отклики и чего хочет автор. Все три ответа равны.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { db } from '@/core/data/client';
import { useRows } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import type { Slots } from '@/core/slots';
import { Choice, Glass, T } from '@/core/ui';
import type { Ear, Hope } from './place';
import { useT } from './words';

export function EarField({ thing, save }: Slots['make.fields']) {
  const t = useT(), me = useMe(), last = useRows('things', { where: { author_id: me ?? undefined, id: { neq: thing?.id ?? '00000000-0000-0000-0000-000000000000' } }, order: [['created_at', 'desc']], limit: 1 }, { enabled: !thing || (thing.state === 'draft' && !thing.ear) }).data?.[0];
  const [picked, setPicked] = useState<{ ear?: Ear; hope?: Hope }>({}), base = thing && (thing.state !== 'draft' || thing.ear) ? thing : last;
  const ear = picked.ear ?? ((base?.ear ?? null) as Ear | null), hope = picked.hope ?? ((thing?.hope !== 'any' && thing?.hope ? thing.hope : 'any') as Hope);
  useEffect(() => {
    save('responses', async (id) => {
      const row = await db.one('things', { id });
      // «Просто делюсь» и «услышать мнение» спорят: верим более строгому.
      await db.update('things', { id }, { ear, hope: ear === 'share' ? 'any' : hope, ...(ear === 'share' && row?.want === 'look' ? { want: 'show' as const, question: '' } : {}) });
    });
    return () => save('responses', null);
  }, [ear, hope, save]);
  return (
    <Glass style={{ gap: 12 }}>
      <View><T look="title">{t.ear}</T><T look="soft">{t.earText}</T></View>
      <Choice label={t.ear} value={(ear ?? '') as Ear} options={[{ id: 'answer', name: t.earAnswer }, { id: 'read', name: t.earRead }, { id: 'share', name: t.earShare }]} onChange={(v) => setPicked((p) => ({ ...p, ear: v }))} />
      {ear === 'share' ? null : <><T look="bold" size={15}>{t.hope}</T><Choice label={t.hope} value={hope} options={[{ id: 'any', name: t.any }, { id: 'hit', name: t.hopeHit }, { id: 'weak', name: t.hopeWeak }]} onChange={(v) => setPicked((p) => ({ ...p, hope: v }))} /></>}
    </Glass>
  );
}
