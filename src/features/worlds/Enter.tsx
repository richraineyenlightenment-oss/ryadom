import { useState } from 'react';
import { APP, LOCAL } from '@/core/config';
import { auth } from '@/core/data/auth';
import { useAct } from '@/core/data/query';
import { words } from '@/core/i18n';
import { Clear, Field, Gel, Glass, Screen, T } from '@/core/ui';

const useT = words({
  uk: { text: 'Місце для тих, хто робить сам. Дивитися може кожен.', mail: 'Пошта', code: 'Код із листа', send: 'Надіслати код', enter: 'Увійти', demo: 'Увійти як Матвій (показ)', hint: 'Режим показу: підходить код 000000' },
  ru: { text: 'Место для тех, кто делает сам. Смотреть может любой.', mail: 'Почта', code: 'Код из письма', send: 'Прислать код', enter: 'Войти', demo: 'Войти как Матвей (показ)', hint: 'Режим показа: подходит код 000000' },
});
/** Заготовка входа: код на почту. Вход через вещь и рисунок экрана за направлением «Миры». */
export function Enter() {
  const t = useT(), [mail, setMail] = useState(''), [code, setCode] = useState(''), [sent, setSent] = useState(false);
  const send = useAct(async () => { await auth.sendCode(mail.trim()); setSent(true); }), enter = useAct(() => auth.enterCode(mail.trim(), code.trim())), demo = useAct(() => auth.demo('matvey'));
  return (
    <Screen title={APP.name}>
      <Glass style={{ gap: 14, marginTop: 200 }}>
        <T look="lead">{t.text}</T>
        <Field label={t.mail} value={mail} onChangeText={setMail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" editable={!sent} />
        {sent ? <Field label={t.code} value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" hint={LOCAL ? t.hint : undefined} /> : null}
        {sent ? <Gel title={t.enter} busy={enter.busy} disabled={code.trim().length < 6} onPress={() => enter.run()} /> : <Gel title={t.send} busy={send.busy} disabled={!/.+@.+\..+/.test(mail)} onPress={() => send.run()} />}
        {LOCAL ? <Clear title={t.demo} onPress={() => demo.run()} /> : null}
      </Glass>
    </Screen>
  );
}
