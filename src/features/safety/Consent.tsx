import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { db } from '@/core/data/client';
import { useAct, useRow } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import type { Json } from '@/core/db/types';
import { words } from '@/core/i18n';
import { disk } from '@/core/store';
import { Clear, Field, Gel, Glass, Line, Rule, T, Toggle } from '@/core/ui';
import { isOldEnough, realDate } from './age';
import { VERSION } from './model';

const useT = words({
  uk: { title: 'Коли ти народився чи народилася?', why: 'Саму дату не зберігаємо, лише те, що вік підходить.', day: 'День', month: 'Місяць', year: 'Рік', bad: 'Такої дати немає', agree: 'Приймаю правила й умови', rules: 'Правила спільноти', terms: 'Умови', privacy: 'Приватність', go: 'Далі', young: 'Поки що зарано', youngText: 'Викладати речі тут можна з 16 років. Дивитися чужі світи можна вже зараз.', look: 'Дивитися' },
  ru: { title: 'Когда ты родился или родилась?', why: 'Саму дату не храним, только то, что возраст подходит.', day: 'День', month: 'Месяц', year: 'Год', bad: 'Такой даты нет', agree: 'Принимаю правила и условия', rules: 'Правила сообщества', terms: 'Условия', privacy: 'Приватность', go: 'Дальше', young: 'Пока рано', youngText: 'Выкладывать вещи здесь можно с 16 лет. Смотреть чужие миры можно уже сейчас.', look: 'Смотреть' },
});
/** Дал ли человек согласие. undefined, пока не знаем. */
export function useConsent(): boolean | undefined { const me = useMe(), q = useRow('accounts', { id: me ?? undefined }); return q.data === undefined ? undefined : !!(q.data?.age_ok_at && q.data.rules_ok_at); }

/** Возраст и правила. Стоит перед первой вещью. Возраст спрашиваем нейтрально: порог до ответа не называем. */
export function Consent({ onDone }: { onDone?: () => void }) {
  const t = useT(), me = useMe(), [d, setD] = useState(''), [m, setM] = useState(''), [y, setY] = useState(''), [ok, setOk] = useState(false), [young, setYoung] = useState(false);
  // Кто уже ответил, что младше, не подбирает дату заново на этом телефоне.
  useEffect(() => { disk.get('young').then((v) => { if (v && !isOldEnough(realDate(v)!)) setYoung(true); }).catch(() => {}); }, []);
  const iso = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`, date = realDate(iso), full = d.length > 0 && m.length > 0 && y.length === 4;
  const go = useAct(async () => {
    if (!isOldEnough(date!)) { await disk.set('young', iso); setYoung(true); return false; }
    const now = new Date().toISOString(), a = await db.one('accounts', { id: me! });
    await db.update('accounts', { id: me! }, { age_ok_at: now, rules_ok_at: now, settings: { ...(a?.settings as Record<string, Json>), rules: VERSION } }); return true;
  }, (done) => { if (done) onDone?.(); });
  const digits = (set: (s: string) => void) => (s: string) => set(s.replace(/\D/g, ''));
  if (young) return <Glass style={{ gap: 12 }}><T look="title">{t.young}</T><T>{t.youngText}</T><Clear title={t.look} onPress={() => router.replace('/')} /></Glass>;
  return (
    <Glass style={{ gap: 14 }}>
      <View><T look="title">{t.title}</T><T look="soft">{t.why}</T></View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}><Field label={t.day} value={d} onChangeText={digits(setD)} keyboardType="number-pad" maxLength={2} /></View>
        <View style={{ flex: 1 }}><Field label={t.month} value={m} onChangeText={digits(setM)} keyboardType="number-pad" maxLength={2} /></View>
        <View style={{ flex: 1.4 }}><Field label={t.year} value={y} onChangeText={digits(setY)} keyboardType="number-pad" maxLength={4} /></View>
      </View>
      {full && !date ? <T look="small">{t.bad}</T> : null}
      <Rule />
      <Line title={t.rules} onPress={() => router.push('/page/rules')} /><Line title={t.terms} onPress={() => router.push('/page/terms')} /><Line title={t.privacy} onPress={() => router.push('/page/privacy')} />
      <Toggle title={t.agree} value={ok} onChange={setOk} />
      <Gel title={t.go} busy={go.busy} disabled={!ok || !date} onPress={() => go.run()} />
    </Glass>
  );
}
