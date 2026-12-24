import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { db } from '@/core/data/client';
import { useAct, useRow } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import type { Row } from '@/core/db/types';
import { useTheme } from '@/core/design/theme';
import { ago } from '@/core/i18n';
import { Buddy, Clear, Field, Gel, IconButton, Line, Press, Rule, T, useWorld, type Thing, type ThingFile } from '@/core/ui';
import { Place } from './Place';
import { readSpot } from './place';
import { useT } from './words';

/** Один отклик. n: номер точки на картинке. */
export function EchoLine({ reply: r, thing, files, n }: { reply: Row<'replies'>; thing: Thing; files: ThingFile[]; n?: number }) {
  const t = useT(), c = useTheme(), me = useMe(), who = useRow('profiles', { id: r.author_id }).data, world = useWorld(r.author_id), author = me === thing.author_id, own = me === r.author_id, name = own ? t.you : (who?.name ?? '');
  const [menu, setMenu] = useState(false), [text, setText] = useState<string | null>(null), quiet = r.tone === 'weak';
  const yes = useAct(() => db.rpc('heed', { reply: r.id, yes: !r.helped, words: r.answer ?? '' })), show = useAct(() => db.rpc('show_reply', { reply: r.id, yes: !r.shown })), say = useAct((words: string) => db.rpc('heed', { reply: r.id, yes: r.helped, words }), () => setText(null)), del = useAct(() => db.remove('replies', { id: r.id }));
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <Press label={name} disabled={!who} onPress={() => router.push(`/world/${who!.handle}`)}><Buddy color={world.edge} size={44} /></Press>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}><T look="bold" size={15}>{name}</T><T look="small">{[n ? t.point(n) : '', ago(r.created_at)].filter(Boolean).join(', ')}</T></View>
          <IconButton name="more" label={`${t.more}: ${name}`} size={46} on={menu} onPress={() => setMenu(!menu)} />
        </View>
        <Place thing={thing} files={files} spot={readSpot(r.anchor)} />
        <T>{r.body}</T>
        {quiet && (own || author) ? <T look="small">{own ? (r.shown ? t.shownOwn : t.secret) : r.shown ? t.shownMine : t.secretMine}</T> : null}
        {r.helped && !author ? <T look="bold" size={15}>✓ {t.yes}</T> : null}
        {r.answer && text === null ? <View style={{ borderLeftWidth: 3, borderLeftColor: c.line, paddingLeft: 10, marginTop: 4 }}><T look="small">{author ? t.yourAnswer : t.authorSays}</T><T>{r.answer}</T></View> : null}
        {author && !own ? (text === null ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingTop: 6 }}><Clear title={r.helped ? `✓ ${t.yes}` : t.yes} label={r.helped ? t.unyes : t.yes} busy={yes.busy} onPress={() => yes.run()} /><Clear title={r.answer ? t.fix : t.reply} onPress={() => setText(r.answer ?? '')} />{quiet ? <Clear title={r.shown ? t.unshow : t.show} busy={show.busy} onPress={() => show.run()} /> : null}</View>
        ) : (
          <View style={{ gap: 8, paddingTop: 6 }}><Field label={t.yourAnswer} hint={r.answer ? t.clearHint : undefined} value={text} onChangeText={setText} multiline maxLength={500} autoFocus /><View style={{ flexDirection: 'row', gap: 8 }}><Clear title={t.cancel} onPress={() => setText(null)} style={{ flex: 1 }} /><Gel title={r.answer ? t.save : t.reply} busy={say.busy} disabled={!text.trim() && !r.answer} onPress={() => say.run(text.trim())} style={{ flex: 1 }} /></View></View>
        )) : null}
        {menu ? <View>
          {own || author ? <Line title={t.del} onPress={() => del.run()} /> : null}
          {!own ? <>{author ? <Rule /> : null}<Line title={t.report} onPress={() => router.push(`/report?kind=reply&id=${r.id}`)} /><Rule /><Line title={t.block} onPress={() => router.push(`/block?id=${r.author_id}`)} /></> : null}
          {own && r.answer && !author ? <><Rule /><Line title={t.reportAnswer} onPress={() => router.push(`/report?kind=person&id=${thing.author_id}`)} /></> : null}
        </View> : null}
      </View>
    </View>
  );
}
