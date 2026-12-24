// Ответы словами. Точка ставит ответ на место в картинке. Пометки на секундах звука показывает музыка.
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { TextInput, View } from 'react-native';
import { db } from '@/core/data/client';
import { useAct, useProfile, useRow, useRows } from '@/core/data/query';
import { outbox, useWaiting } from '@/core/data/sending';
import { useMe } from '@/core/data/who';
import type { Row } from '@/core/db/types';
import { useTheme } from '@/core/design/theme';
import { FONT, MARK } from '@/core/design/tokens';
import { ago, errorText, words } from '@/core/i18n';
import { Gel, Glass, IconButton, Press, T, type Thing } from '@/core/ui';
import { Face } from './Plate';

export interface Point { file: string; x: number; y: number }
type Anchor = { file?: string; t?: number; x?: number; y?: number } | null;
const useT = words({
  uk: { title: 'Відповіді', none: 'Поки ніхто не відповів. Одне конкретне речення вже допоможе.', write: 'Що ти тут бачиш?', send: 'Відповісти', helped: 'Допомогло', mark: 'Позначити: допомогло', unmark: 'Зняти «допомогло»', del: 'Прибрати відповідь', report: 'Поскаржитися на відповідь', enter: 'Відповіді видно тим, хто увійшов.', member: 'Відповідати можна, коли приймуть твою першу річ.', waiting: 'Піде, коли зʼявиться звʼязок', again: 'Надіслати ще раз', point: (n: number) => `точка ${n}`, placed: 'Точку поставлено. Напиши, що в ній.', unplace: 'Прибрати точку', you: 'Ти' },
  ru: { title: 'Ответы', none: 'Пока никто не ответил. Одно конкретное предложение уже поможет.', write: 'Что ты здесь видишь?', send: 'Ответить', helped: 'Помогло', mark: 'Отметить: помогло', unmark: 'Снять «помогло»', del: 'Убрать ответ', report: 'Пожаловаться на ответ', enter: 'Ответы видны тем, кто вошёл.', member: 'Отвечать можно, когда примут твою первую вещь.', waiting: 'Уйдёт, когда появится связь', again: 'Отправить ещё раз', point: (n: number) => `точка ${n}`, placed: 'Точка поставлена. Напиши, что в ней.', unplace: 'Убрать точку', you: 'Ты' },
});

export function useReplies(thing: Thing) {
  const me = useMe(), q = useRows('replies', { where: { thing_id: thing.id }, order: [['created_at', 'asc']] }, { live: true, enabled: !!me }), waiting = useWaiting('replies', { thing_id: thing.id });
  const own = (r: Row<'replies'>) => !(thing.kind === 'sound' && typeof (r.anchor as Anchor)?.t === 'number'), list = (q.data ?? []).filter(own);
  const points = list.flatMap((r) => { const a = r.anchor as Anchor; return a?.file && typeof a.x === 'number' && typeof a.y === 'number' ? [{ id: r.id, file: a.file, x: a.x, y: a.y }] : []; });
  return { list, waiting: waiting.filter((w) => own(w.row) && !list.some((r) => r.id === w.row.id)), points };
}

export function Replies({ thing, point, setPoint, focus }: { thing: Thing; point: Point | null; setPoint: (p: Point | null) => void; focus?: number }) {
  const t = useT(), c = useTheme(), me = useMe(), my = useProfile(), { list, waiting, points } = useReplies(thing), [text, setText] = useState(''), input = useRef<ComponentRef<typeof TextInput>>(null);
  const people = useRows('profiles', { where: { id: { in: [...new Set(list.map((r) => r.author_id))].sort() } } }, { enabled: list.length > 0 }).data ?? [];
  const send = useAct(async () => { await outbox.send('replies', { thing_id: thing.id, body: text.trim(), ...(point ? { anchor: { ...point } } : {}) }); setText(''); setPoint(null); });
  const help = useAct((r: Row<'replies'>) => db.update('replies', { id: r.id }, { helped: !r.helped })), del = useAct((id: string) => db.remove('replies', { id }));
  useEffect(() => { if (focus) input.current?.focus(); }, [focus]);
  if (!me) return <Glass><T look="title">{t.title}</T><T look="soft">{t.enter}</T></Glass>;
  return (
    <Glass style={{ gap: 14 }}>
      <T look="title">{t.title}</T>
      {!list.length && !waiting.length && thing.author_id !== me ? <T look="soft">{t.none}</T> : null}
      {list.map((r) => {
        const n = points.findIndex((p) => p.id === r.id) + 1, name = r.author_id === me ? t.you : (people.find((p) => p.id === r.author_id)?.name ?? '');
        return (
          <View key={r.id} style={{ flexDirection: 'row', gap: 10 }}>
            <Person id={r.author_id} name={name} />
            <View style={{ flex: 1, gap: 2 }}>
              <T look="small">{[name, ago(r.created_at), n ? t.point(n) : ''].filter(Boolean).join(', ')}</T><T>{r.body}</T>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                {thing.author_id === me && r.author_id !== me ? <Press label={r.helped ? t.unmark : t.mark} aria-pressed={r.helped} onPress={() => help.run(r)} style={{ minHeight: 46, justifyContent: 'center', paddingRight: 12 }}><T look="bold" size={15} style={{ textDecorationLine: r.helped ? 'none' : 'underline' }}>{r.helped ? `✓ ${t.helped}` : t.mark}</T></Press> : r.helped ? <T look="bold" size={15}>✓ {t.helped}</T> : null}
                <View style={{ flex: 1 }} />
                {r.author_id === me || thing.author_id === me ? <IconButton name="trash" label={t.del} size={46} onPress={() => del.run(r.id)} /> : null}
                {r.author_id !== me ? <IconButton name="flag" label={t.report} size={46} onPress={() => router.push(`/report?kind=reply&id=${r.id}`)} /> : null}
              </View>
            </View>
          </View>
        );
      })}
      {waiting.map((w) => <View key={w.row.id} style={{ paddingLeft: 54, gap: 2 }}><T>{w.row.body}</T>{w.error ? <Press label={t.again} onPress={() => void outbox.retry(w.row.id)} style={{ minHeight: 46, justifyContent: 'center' }}><T look="small" color={c.danger}>{errorText({ code: w.error })}. {t.again}</T></Press> : w.tries ? <T look="small">{t.waiting}</T> : null}</View>)}
      {my?.status !== 'member' ? <T look="soft">{t.member}</T> : (
        <View style={{ gap: 8 }}>
          {point ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: MARK }} /><T look="bold" size={15} style={{ flex: 1 }}>{t.placed}</T><IconButton name="close" label={t.unplace} size={46} onPress={() => setPoint(null)} /></View> : null}
          <TextInput ref={input} accessibilityLabel={t.write} placeholder={t.write} placeholderTextColor={c.soft} value={text} onChangeText={setText} multiline maxLength={1000} style={{ fontFamily: FONT.ui, fontSize: 17, color: c.ink, backgroundColor: c.field, borderRadius: Math.min(16, c.radius), borderWidth: 1, borderColor: c.line, padding: 14, minHeight: 64, textAlignVertical: 'top' }} />
          {text.trim() ? <Gel title={t.send} icon="send" busy={send.busy} onPress={() => send.run()} /> : null}
        </View>
      )}
    </Glass>
  );
}
function Person({ id, name }: { id: string; name: string }) { const p = useRow('profiles', { id }).data; return <Press label={name} disabled={!p} onPress={() => router.push(`/world/${p!.handle}`)}><Face id={id} size={44} /></Press>; }
