// Раздел «Отклики» под вещью: пожелание автора, отклики, форма. Стоит в месте thing.sections, экран вещи о нём не знает.
import { View } from 'react-native';
import { useProfile } from '@/core/data/query';
import { outbox } from '@/core/data/sending';
import { useMe } from '@/core/data/who';
import { useTheme } from '@/core/design/theme';
import { errorText } from '@/core/i18n';
import type { Slots } from '@/core/slots';
import { Clear, Glass, T } from '@/core/ui';
import { Compose } from './Compose';
import { EchoLine } from './Line';
import { Place } from './Place';
import { readSpot } from './place';
import { openEcho, useDraft, useReplies } from './use';
import { useT } from './words';

export function Responses({ thing, files }: Slots['thing.sections']) {
  const t = useT(), c = useTheme(), me = useMe(), my = useProfile(), { list, waiting, points } = useReplies(thing), open = useDraft((s) => s.thing === thing.id), mine = me === thing.author_id, shut = thing.ear === 'share';
  if (!me) return <Glass><T look="title">{t.title}</T><T look="soft">{shut ? t.share : t.enter}</T></Glass>;
  // Свой старый отклик у закрывшегося автора человек видит и может убрать.
  const wish = shut ? (mine ? t.shareMine : t.share) : [thing.ear === 'answer' ? t.answer : thing.ear === 'read' ? t.read : '', thing.hope === 'hit' ? t.wantHit : thing.hope === 'weak' ? t.wantWeak : ''].filter(Boolean).join('. ');
  return (
    <Glass style={{ gap: 14 }}>
      <View><T look="title">{t.title}</T>{wish ? <T look="soft">{wish}</T> : null}</View>
      {!list.length && !waiting.length && !mine && !shut ? <T look="soft">{t.none}</T> : null}
      {list.map((r) => <EchoLine key={r.id} reply={r} thing={thing} files={files} n={points.length > 1 ? points.findIndex((p) => p.id === r.id) + 1 : 0} />)}
      {waiting.map((w) => (
        <View key={w.row.id} style={{ paddingLeft: 54, gap: 4 }}><Place thing={thing} files={files} spot={readSpot(w.row.anchor)} /><T>{w.row.body}</T>
          {w.error ? <><T look="small" color={c.danger}>{errorText({ code: w.error })}</T><View style={{ flexDirection: 'row', gap: 8 }}><Clear title={t.again} onPress={() => void outbox.retry(w.row.id)} /><Clear title={t.forget} onPress={() => void outbox.drop(w.row.id)} /></View></> : w.tries ? <T look="small">{t.waiting}</T> : null}</View>
      ))}
      {mine || shut ? null : my?.status !== 'member' ? <T look="soft">{t.member}</T> : open ? <Compose thing={thing} files={files} /> : <Clear title={t.open} icon="edit" onPress={() => openEcho(thing.id)} />}
    </Glass>
  );
}
