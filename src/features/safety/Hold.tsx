// Всегда рядом с приложением: сверяет часовой пояс и язык, обновляет адрес уведомлений, а на паузе закрывает экран объяснением.
import { getCalendars } from 'expo-localization';
import { router, usePathname } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { localDb, db } from '@/core/data/client';
import { auth } from '@/core/data/auth';
import { useAct, useRow, useRpc } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import { useLang, words } from '@/core/i18n';
import { Clear, Glass, Line, Rule, Screen, T } from '@/core/ui';
import { TakeAll } from './Leave';
import { AppealForm } from './News';
import { day, useReasons } from './model';
import { forget, onTap, register } from './push';

const useT = words({
  uk: { pause: 'Пауза', till: (d: string) => `До ${d} ти не можеш викладати й писати, а твої речі ніхто не бачить. Потім усе повернеться саме.`, closed: 'Акаунт закрито', closedText: 'Твої речі більше ніхто не бачить. Роботи можна забрати.', why: 'Чому', rule: 'Правило', sent: 'Оскарження отримали. Перегляне інша людина, відповімо за 7 днів.', reply: 'Переглянули ще раз, рішення лишається', rules: 'Правила спільноти', out: 'Вийти', remove: 'Видалити акаунт' },
  ru: { pause: 'Пауза', till: (d: string) => `До ${d} ты не можешь выкладывать и писать, а твои вещи никто не видит. Потом всё вернётся само.`, closed: 'Аккаунт закрыт', closedText: 'Твои вещи больше никто не видит. Работы можно забрать.', why: 'Почему', rule: 'Правило', sent: 'Обжалование получили. Посмотрит другой человек, ответим за 7 дней.', reply: 'Посмотрели ещё раз, решение остаётся', rules: 'Правила сообщества', out: 'Выйти', remove: 'Удалить аккаунт' },
});
export function Keeper() {
  const me = useMe(), { lang } = useLang(), path = usePathname(), q = useRow('profiles', { id: me ?? undefined }), account = useRow('accounts', { id: me ?? undefined }).data;
  const zone = getCalendars()[0]?.timeZone;
  useEffect(() => { if (!account || account.id !== me) return; const patch = { ...(account.locale !== lang ? { locale: lang } : {}), ...(zone && zone !== account.timezone ? { timezone: zone } : {}) }; if (Object.keys(patch).length) db.update('accounts', { id: me }, patch).catch(() => {}); }, [account, me, lang, zone]);
  useEffect(() => { if (me) register().catch(() => {}); }, [me]);
  useEffect(() => onTap((url) => router.push(url as '/')), []);
  // Показ: после «удалить аккаунт» вход той же кнопкой начинает всё с начала.
  useEffect(() => { if (localDb && me && q.data === null && q.isFetched && !q.isFetching) void localDb.reset(); }, [me, q.data, q.isFetched, q.isFetching]);
  const stopped = q.data?.status === 'suspended';
  // Правила и удаление должны открываться и на паузе.
  if (!me || !stopped || path.startsWith('/page/') || path === '/settings/leave') return null;
  return <View style={[StyleSheet.absoluteFill, { zIndex: 40 }]}><Stopped /></View>;
}
function Stopped() {
  const t = useT(), names = useReasons(), { lang } = useLang(), h = useRpc('my_hold', {}, { tables: ['profiles', 'notices'] }).data, out = useAct(async () => { await forget().catch(() => {}); await auth.signOut(); });
  if (!h) return <Screen title={t.pause} />;
  return (
    <Screen title={h.until ? t.pause : t.closed}>
      <Glass style={{ gap: 12 }}>
        <T>{h.until ? t.till(day(h.until, lang)) : t.closedText}</T>
        {h.words ? <><T look="bold">{t.why}</T><T>{h.words}</T></> : null}{h.rule ? <T look="soft">{t.rule}: {names[h.rule]}</T> : null}
        {h.appeal === 'open' && h.decision ? <AppealForm decision={h.decision} main /> : h.appeal === 'sent' ? <T look="bold">{t.sent}</T> : h.appeal === 'done' ? <><T look="bold">{t.reply}</T><T>{h.reply}</T></> : null}
      </Glass>
      <Glass style={{ gap: 10 }}>
        {!h.until && h.rule !== 'child' ? <TakeAll /> : null}
        <Line title={t.rules} onPress={() => router.push('/page/rules')} /><Rule /><Line title={t.remove} danger onPress={() => router.push('/settings/leave')} /><Rule /><Clear title={t.out} onPress={() => out.run()} />
      </Glass>
    </Screen>
  );
}
