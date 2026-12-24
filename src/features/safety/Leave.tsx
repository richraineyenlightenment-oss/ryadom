import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { APP, LOCAL, PASSWORD } from '@/core/config';
import { auth } from '@/core/data/auth';
import { db, supabase } from '@/core/data/client';
import { files } from '@/core/data/files';
import { useAct } from '@/core/data/query';
import { useMe } from '@/core/data/who';
import { DbError } from '@/core/db/types';
import { words } from '@/core/i18n';
import { Clear, Field, Gel, Glass, Rule, Screen, T, say } from '@/core/ui';
import { writeArchive } from './archive/collect';
import { readUrl, saveFile } from './archive/save';
import { forget } from './push';

const useT = words({
  uk: {
    take: 'Забрати мої роботи', takeText: 'Один архів: усі твої речі з файлами, розповіді, відповіді, повідомлення й налаштування світу. Відкриється на будь-якому компʼютері.', make: 'Зібрати архів', step: (a: number, b: number) => `Збираємо: ${a} з ${b}`, save: 'Зберегти архів', ready: 'Архів готовий', missed: (n: number) => `Не вдалося забрати файлів: ${n}. Їхні назви є в архіві, у data.json. Спробуй ще раз, коли звʼязок буде кращий.`, again: 'Зібрати ще раз',
    title: 'Видалити акаунт', ask: 'Видалити акаунт?', text: 'Твої роботи, світ і повідомлення зникнуть із застосунку одразу. Із серверів зітруться протягом 30 днів, із резервних копій протягом ще 30. Повернути їх не вийде.', stays: 'Що залишиться', staysText: 'Спільна робота лишиться у співавтора. Скарги й рішення щодо них зберігаємо до 12 місяців.', gone: 'Сліди, які в тебе взяли, теж зникнуть.', first: 'Спочатку забрати всі мої роботи', next: 'Видалити назавжди', sent: (m: string) => `Надіслали код на ${m}. Введи його, щоб видалити акаунт.`, code: 'Код із листа', word: 'Введи свій пароль, щоб видалити акаунт.', password: 'Пароль', show: 'Режим показу: підходить код 000000', sure: 'Видалити назавжди', no: 'Залишитися', done: 'Готово. Дякуємо за все, що тут було твого.',
  },
  ru: {
    take: 'Забрать мои работы', takeText: 'Один архив: все твои вещи с файлами, рассказы, ответы, сообщения и настройки мира. Откроется на любом компьютере.', make: 'Собрать архив', step: (a: number, b: number) => `Собираем: ${a} из ${b}`, save: 'Сохранить архив', ready: 'Архив готов', missed: (n: number) => `Не удалось забрать файлов: ${n}. Их названия есть в архиве, в data.json. Попробуй ещё раз, когда связь будет лучше.`, again: 'Собрать ещё раз',
    title: 'Удалить аккаунт', ask: 'Удалить аккаунт?', text: 'Твои работы, мир и сообщения исчезнут из приложения сразу. С серверов сотрутся в течение 30 дней, из резервных копий в течение ещё 30. Вернуть их не получится.', stays: 'Что останется', staysText: 'Общая работа останется у соавтора. Жалобы и решения по ним храним до 12 месяцев.', gone: 'Следы, которые у тебя взяли, тоже исчезнут.', first: 'Сначала забрать все мои работы', next: 'Удалить навсегда', sent: (m: string) => `Отправили код на ${m}. Введи его, чтобы удалить аккаунт.`, code: 'Код из письма', word: 'Введи свой пароль, чтобы удалить аккаунт.', password: 'Пароль', show: 'Режим показа: подходит код 000000', sure: 'Удалить навсегда', no: 'Остаться', done: 'Готово. Спасибо за всё, что здесь было твоего.',
  },
});
/** Собрать и сохранить архив. main: кнопка главная на экране. */
export function TakeAll({ main }: { main?: boolean }) {
  const t = useT(), me = useMe(), [step, setStep] = useState<[number, number] | null>(null), [ready, setReady] = useState<{ save: () => Promise<void>; missed: number } | null>(null), alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const make = useAct(async () => {
    setReady(null); let missed: string[] = [];
    const save = await saveFile(`${APP.short.replace(/\s+/g, '-')}-${new Date().toISOString().slice(0, 10)}.zip`, async (sink) => { missed = await writeArchive(sink, { db, me: me!, app: APP.name, url: files.url, read: readUrl, step: (a, b) => { if (alive.current) setStep([a, b]); } }); });
    return { save, missed: missed.length };
  }, setReady), save = useAct(() => ready!.save()), B = main ? Gel : Clear;
  if (ready) return <><T look="bold" accessibilityLiveRegion="polite">{t.ready}</T>{ready.missed ? <T>{t.missed(ready.missed)}</T> : null}<B title={t.save} busy={save.busy} onPress={() => save.run()} />{ready.missed ? <Clear title={t.again} onPress={() => make.run()} /> : null}</>;
  return <><B title={main ? t.make : t.first} busy={make.busy} onPress={() => make.run()} />{make.busy && step ? <T look="soft">{t.step(...step)}</T> : null}</>;
}
export function Take() { const t = useT(); return <Screen title={t.take} back><Glass style={{ gap: 14 }}><T>{t.takeText}</T><TakeAll main /></Glass></Screen>; }

/** Свои файлы в хранилище. Базу чистит сервер, а файлы можно убрать только отсюда, поэтому до удаления. */
async function wipeFiles(me: string) {
  if (!supabase) return; const keep = new Set(await db.rpc('shared_files', {}));
  for (const bucket of ['things', 'talks', 'worlds'] as const) for (let from = 0; ;) {
    const { data, error } = await supabase.storage.from(bucket).list(me, { limit: 100, offset: from }); if (error) throw new DbError('offline', error.message);
    const drop = data.map((f) => `${me}/${f.name}`).filter((p) => !keep.has(p));
    if (drop.length) { const r = await supabase.storage.from(bucket).remove(drop); if (r.error) throw new DbError('offline', r.error.message); }
    from += data.length - drop.length; if (data.length < 100) break;
  }
}
export function Leave() {
  const t = useT(), me = useMe(), [mail, setMail] = useState<string | null>(null), [code, setCode] = useState('');
  const ask = useAct(async () => { if (!supabase) return 'demo@example.com'; const { data } = await supabase.auth.getUser(), email = data.user?.email; if (!email) throw new DbError('signed_out'); if (!PASSWORD) await auth.sendCode(email); return email; }, setMail);
  const go = useAct(async () => {
    // Код или пароль проверяет сервер входа, а база пускает к удалению только сразу после него.
    if (!supabase) { if (code.trim() !== '000000') throw new DbError('bad_code'); } else if (PASSWORD) await auth.password(mail!, code, false); else await auth.enterCode(mail!, code.trim());
    await forget().catch(() => {}); await wipeFiles(me!); await db.rpc('delete_account', {}); await auth.signOut().catch(() => {});
  }, () => { say(t.done); router.replace('/enter'); });
  return (
    <Screen title={t.title} back>
      <Glass style={{ gap: 14 }}>
        <T look="title">{t.ask}</T><T>{t.text}</T><T look="bold">{t.stays}</T><T>{t.staysText}</T><T>{t.gone}</T>
        <TakeAll /><Rule />
        {mail ? <><T>{PASSWORD ? t.word : t.sent(mail)}</T>{PASSWORD ? <Field label={t.password} value={code} onChangeText={setCode} secureTextEntry autoCapitalize="none" autoComplete="current-password" /> : <Field label={t.code} value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" maxLength={8} hint={LOCAL ? t.show : undefined} />}<Clear danger title={t.sure} busy={go.busy} disabled={code.trim().length < 6} onPress={() => go.run()} /></> : <Clear danger title={t.next} busy={ask.busy} onPress={() => ask.run()} />}
        <Gel title={t.no} disabled={go.busy} onPress={() => (router.canGoBack() ? router.back() : router.replace('/settings'))} />
      </Glass>
    </Screen>
  );
}
