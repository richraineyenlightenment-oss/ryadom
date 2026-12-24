// Вход по коду из письма, а пока нет своей почты, по паролю. Один и тот же на экране входа и там, где приносят вещь.
import { useState } from 'react';
import { View } from 'react-native';
import { LOCAL, PASSWORD } from '@/core/config';
import { auth } from '@/core/data/auth';
import { useAct } from '@/core/data/query';
import { words } from '@/core/i18n';
import { Choice, Clear, Field, Gel, T } from '@/core/ui';

const useT = words({
  uk: { mail: 'Пошта', code: 'Код із листа', send: 'Надіслати код', enter: 'Увійти', hint: 'Режим показу: підходить код 000000', sent: (m: string) => `Лист уже летить на ${m}. Застосунок можна згорнути, нічого не зникне.`, other: 'Інша пошта', password: 'Пароль', short: 'Від восьми знаків. Запамʼятай його: відновити поки не вийде', have: 'Уже є вхід', fresh: 'Я вперше', make: 'Створити вхід' },
  ru: { mail: 'Почта', code: 'Код из письма', send: 'Прислать код', enter: 'Войти', hint: 'Режим показа: подходит код 000000', sent: (m: string) => `Письмо уже летит на ${m}. Приложение можно свернуть, ничего не пропадёт.`, other: 'Другая почта', password: 'Пароль', short: 'От восьми знаков. Запомни его: восстановить пока не получится', have: 'Уже есть вход', fresh: 'Я впервые', make: 'Создать вход' },
});
const isMail = (x: string) => /.+@.+\..+/.test(x.trim());
/** fresh: человек пришёл с вещью, скорее всего входа ещё нет. */
export function Mail({ fresh = false }: { fresh?: boolean }) { return PASSWORD ? <ByPassword first={fresh} /> : <ByCode />; }
function ByPassword({ first }: { first: boolean }) {
  const t = useT(), [mail, setMail] = useState(''), [word, setWord] = useState(''), [fresh, setFresh] = useState(first), go = useAct(() => auth.password(mail.trim(), word, fresh));
  return (
    <View style={{ gap: 14 }}>
      <Choice label={t.enter} value={fresh ? 'fresh' : 'have'} options={[{ id: 'have', name: t.have }, { id: 'fresh', name: t.fresh }]} onChange={(x) => setFresh(x === 'fresh')} />
      <Field label={t.mail} value={mail} onChangeText={setMail} autoCapitalize="none" autoCorrect={false} autoComplete="email" keyboardType="email-address" />
      <Field label={t.password} value={word} onChangeText={setWord} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete={fresh ? 'new-password' : 'current-password'} textContentType={fresh ? 'newPassword' : 'password'} />
      {fresh ? <T look="soft">{t.short}</T> : null}
      <Gel title={fresh ? t.make : t.enter} busy={go.busy} disabled={!isMail(mail) || word.length < (fresh ? 8 : 1)} onPress={() => go.run()} />
    </View>
  );
}
function ByCode() {
  const t = useT(), [mail, setMail] = useState(''), [code, setCode] = useState(''), [sent, setSent] = useState(false);
  const send = useAct(async () => { await auth.sendCode(mail.trim()); setSent(true); }), enter = useAct(() => auth.enterCode(mail.trim(), code.trim()));
  return (
    <View style={{ gap: 14 }}>
      <Field label={t.mail} value={mail} onChangeText={setMail} autoCapitalize="none" autoCorrect={false} autoComplete="email" keyboardType="email-address" editable={!sent} />
      {sent ? <Field label={t.code} value={code} onChangeText={(x) => setCode(x.replace(/\s/g, ''))} keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" hint={LOCAL ? t.hint : t.sent(mail.trim())} /> : null}
      {sent ? <><Gel title={t.enter} busy={enter.busy} disabled={code.trim().length < 6} onPress={() => enter.run()} /><Clear title={t.other} disabled={enter.busy} onPress={() => { setSent(false); setCode(''); }} /></> : <Gel title={t.send} busy={send.busy} disabled={!isMail(mail)} onPress={() => send.run()} />}
    </View>
  );
}
