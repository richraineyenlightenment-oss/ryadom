// Вход по коду из письма. Один и тот же на экране входа и там, где приносят вещь.
import { useState } from 'react';
import { View } from 'react-native';
import { LOCAL } from '@/core/config';
import { auth } from '@/core/data/auth';
import { useAct } from '@/core/data/query';
import { words } from '@/core/i18n';
import { Clear, Field, Gel } from '@/core/ui';

const useT = words({
  uk: { mail: 'Пошта', code: 'Код із листа', send: 'Надіслати код', enter: 'Увійти', hint: 'Режим показу: підходить код 000000', sent: (m: string) => `Лист уже летить на ${m}. Застосунок можна згорнути, нічого не зникне.`, other: 'Інша пошта' },
  ru: { mail: 'Почта', code: 'Код из письма', send: 'Прислать код', enter: 'Войти', hint: 'Режим показа: подходит код 000000', sent: (m: string) => `Письмо уже летит на ${m}. Приложение можно свернуть, ничего не пропадёт.`, other: 'Другая почта' },
});
export function Mail() {
  const t = useT(), [mail, setMail] = useState(''), [code, setCode] = useState(''), [sent, setSent] = useState(false);
  const send = useAct(async () => { await auth.sendCode(mail.trim()); setSent(true); }), enter = useAct(() => auth.enterCode(mail.trim(), code.trim()));
  return (
    <View style={{ gap: 14 }}>
      <Field label={t.mail} value={mail} onChangeText={setMail} autoCapitalize="none" autoCorrect={false} autoComplete="email" keyboardType="email-address" editable={!sent} />
      {sent ? <Field label={t.code} value={code} onChangeText={(x) => setCode(x.replace(/\s/g, ''))} keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" hint={LOCAL ? t.hint : t.sent(mail.trim())} /> : null}
      {sent ? <><Gel title={t.enter} busy={enter.busy} disabled={code.trim().length < 6} onPress={() => enter.run()} /><Clear title={t.other} disabled={enter.busy} onPress={() => { setSent(false); setCode(''); }} /></> : <Gel title={t.send} busy={send.busy} disabled={!/.+@.+\..+/.test(mail)} onPress={() => send.run()} />}
    </View>
  );
}
