import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, View } from 'react-native';
import { db } from '@/core/data/client';
import { useAct, useRow } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import type { ReportReason } from '@/core/db/types';
import { useTheme } from '@/core/design/theme';
import { words } from '@/core/i18n';
import { Clear, Empty, Field, Gel, Glass, Icon, Line, Press, Rule, Screen, T } from '@/core/ui';
import { KINDS, REASONS, hidesAtOnce, useReasons, type Kind } from './model';

const useT = words({
  uk: { title: 'Поскаржитися', what: 'Що не так?', more: 'Розкажи більше, якщо хочеш', send: 'Надіслати', thanks: 'Дякуємо', done: 'Подивимося протягом 24 годин і напишемо, що вирішили. Автор не дізнається, хто поскаржився.', hid: 'Поки розбираємося, цього ніхто не бачить.', block: (n: string) => `Заблокувати: ${n}`, back: 'Готово', gone: 'Нема на що скаржитися', goneText: 'Цього вже немає, або це твоє.', harm: 'Якщо людині зараз дуже погано: Lifeline Ukraine, 7333, цілодобово.', call: 'Подзвонити 7333', child: 'Якщо дитині загрожує небезпека зараз, телефонуй 102.', call102: 'Подзвонити 102' },
  ru: { title: 'Пожаловаться', what: 'Что не так?', more: 'Расскажи больше, если хочешь', send: 'Отправить', thanks: 'Спасибо', done: 'Посмотрим в течение 24 часов и напишем, что решили. Автор не узнает, кто пожаловался.', hid: 'Пока разбираемся, этого никто не видит.', block: (n: string) => `Заблокировать: ${n}`, back: 'Готово', gone: 'Не на что жаловаться', goneText: 'Этого уже нет, или это твоё.', harm: 'Если человеку сейчас очень плохо: Lifeline Ukraine, 7333, круглосуточно.', call: 'Позвонить 7333', child: 'Если ребёнку угрожает опасность сейчас, звони 102.', call102: 'Позвонить 102' },
});
/** Кто автор того, на что жалуются. */
function useAbout(kind: Kind | undefined, id: string | undefined) {
  const thing = useRow('things', { id: kind === 'thing' ? id : undefined }).data, reply = useRow('replies', { id: kind === 'reply' ? id : undefined }).data, credit = useRow('credits', { id: kind === 'credit' ? id : undefined }).data, step = useRow('thing_steps', { id: kind === 'step' ? id : undefined }).data, message = useRow('messages', { id: kind === 'message' ? id : undefined }).data;
  const who = kind === 'person' || kind === 'beside' ? id : (thing?.author_id ?? reply?.author_id ?? credit?.by_id ?? step?.by_id ?? message?.author_id);
  return useRow('profiles', { id: who }).data ?? null;
}
/** /report?kind=thing|person|reply|message|circle|meet|beside|credit|step&id=… и wave для «рядом». */
export function Report() {
  const p = useLocalSearchParams<{ kind: string; id: string; wave?: string }>(), kind = KINDS.find((k) => k === p.kind), t = useT(), names = useReasons(), theme = useTheme(), me = useMe();
  // Автора запоминаем при открытии: после отправки вещь может спрятаться.
  const about = useAbout(kind, p.id), [reason, setReason] = useState<ReportReason | null>(null), [text, setText] = useState(''), [sent, setSent] = useState<{ id: string; name: string } | true | null>(null);
  const send = useAct(() => db.rpc('report', { kind: kind!, target: p.id, reason: reason!, words: text.trim(), ...(p.wave ? { extra: p.wave } : {}) }), () => setSent(about ? { id: about.id, name: about.name } : true));
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  if (!kind || !p.id || (about && about.id === me)) return <Screen title={t.title} back><Empty title={t.gone} text={t.goneText} action={t.back} onPress={leave} /></Screen>;
  if (sent) return (
    <Screen title={t.title} back>
      <Glass style={{ gap: 14 }}>
        <T look="title" accessibilityLiveRegion="polite">{t.thanks}</T><T>{t.done}</T>
        {reason && hidesAtOnce(reason) && kind !== 'person' && kind !== 'circle' ? <T look="soft">{t.hid}</T> : null}
        {reason === 'harm' ? <><T>{t.harm}</T><Clear title={t.call} icon="call" onPress={() => Linking.openURL('tel:7333')} /></> : null}
        {sent !== true ? <Clear title={t.block(sent.name)} icon="lock" onPress={() => router.replace(`/block?id=${sent.id}`)} /> : null}
        <Gel title={t.back} onPress={leave} />
      </Glass>
    </Screen>
  );
  return (
    <Screen title={t.title} back footer={<Gel title={t.send} busy={send.busy} disabled={!reason} onPress={() => send.run()} />}>
      <Glass style={{ gap: 4 }}>
        <T look="title">{t.what}</T>
        <View accessibilityRole="radiogroup" accessibilityLabel={t.what}>
          {REASONS.map((r, i) => (
            <View key={r}>{i ? <Rule /> : null}
              <Press accessibilityRole="radio" aria-checked={r === reason} label={names[r]} onPress={() => setReason(r)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingVertical: 6 }}>
                <T look={r === reason ? 'bold' : 'body'} style={{ flex: 1 }}>{names[r]}</T><View style={{ width: 22 }}>{r === reason ? <Icon name="check" size={22} color={theme.ink} /> : null}</View>
              </Press>
            </View>
          ))}
        </View>
      </Glass>
      {reason === 'child' ? <Glass style={{ gap: 10 }}><T look="bold">{t.child}</T><Line title={t.call102} onPress={() => Linking.openURL('tel:102')} /></Glass> : null}
      <Glass><Field label={t.more} value={text} onChangeText={setText} multiline maxLength={1000} /></Glass>
    </Screen>
  );
}
