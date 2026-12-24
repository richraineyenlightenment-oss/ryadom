import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { APP, LOCAL } from '@/core/config';
import { auth } from '@/core/data/auth';
import { db } from '@/core/data/client';
import { useAct } from '@/core/data/query';
import { pickSkin, useMood } from '@/core/design/theme';
import { LANGS, useLang, words, type Lang } from '@/core/i18n';
import { Slot } from '@/core/slots';
import { Choice, Clear, Glass, Line, Rule, Screen, T, Toggle } from '@/core/ui';
import { allowed, askPush, forget, openPhoneSettings, type Allowed } from './push';
import { useIsModerator, useQueue, useSettings } from './settings';

const useT = words({
  uk: {
    title: 'Налаштування', lang: 'Мова', skin: 'Тема', black: 'Чорна', white: 'Біла', auto: 'Як у телефоні', loud: 'Чужий дизайн у стрічці', loudText: 'Однаково для всіх авторів. Відкритий світ завжди звучить повністю', loud_off: 'Ні', loud_quiet: 'Тихо', loud_full: 'Повністю', calm: 'Менше руху', calmText: 'Без анімацій і хвиль', tips: 'Підказки', tipsText: 'Короткий шлях для початку і слова на нових місцях',
    places: 'Що тут можна', placesText: 'Усі місця одним списком', notify: 'Сповіщення', notifyText: 'Не частіше разу на день і лише тоді, коли є про що', privacy: 'Приватність', blocked: 'Заблоковані', rules: 'Правила', privacyDoc: 'Як ми зберігаємо твоє', terms: 'Умови', child: 'Безпека дітей', take: 'Забрати мої роботи', out: 'Вийти', remove: 'Видалити акаунт', review: 'Черга', write: 'Написати нам',
    on: 'Нагадувати раз на день', when: 'Коли', reply: 'Відгуки на мої речі', echo: 'Автор відповів на мій відгук', mark: 'Хтось узяв мій слід', grown: 'З моєї речі виросла нова', talk: 'Хтось хоче поговорити', circle_meet: 'Нова зустріч у моєму колі', friend_ask: 'Хтось кличе в друзі', crew_ask: 'Мене кличуть у команду', match: 'Бажання збіглося', inspires: 'Хтось каже, що я надихаю', always: 'Рішення щодо твоїх речей і відповідь на вхід приходять завжди: це важливо.', phone: 'Сповіщення приходять на телефон, у браузері їх немає. Вибір збережеться.', denied: 'Телефон не дозволяє сповіщення.', open: 'Дозволити в телефоні', show: 'Режим показу: сервера немає, тож сповіщення не прийдуть. Вибір збережеться.',
    guests: 'Мій світ видно без акаунта', guestsText: 'Якщо вимкнути, твої речі побачать лише учасники', talks: 'Нові люди можуть написати', talksText: 'Якщо вимкнути, розмови починаєш тільки ти. Відкриті розмови лишаться', labels: 'Показувати одразу речі з позначкою', labelsText: 'Художня нагота, війна, важкі теми',
  },
  ru: {
    title: 'Настройки', lang: 'Язык', skin: 'Тема', black: 'Чёрная', white: 'Белая', auto: 'Как в телефоне', loud: 'Чужой дизайн в ленте', loudText: 'Одинаково для всех авторов. Открытый мир всегда звучит полностью', loud_off: 'Нет', loud_quiet: 'Тихо', loud_full: 'Полностью', calm: 'Меньше движения', calmText: 'Без анимаций и волн', tips: 'Подсказки', tipsText: 'Короткий путь для начала и слова на новых местах',
    places: 'Что здесь можно', placesText: 'Все места одним списком', notify: 'Уведомления', notifyText: 'Не чаще раза в день и только когда есть о чём', privacy: 'Приватность', blocked: 'Заблокированные', rules: 'Правила', privacyDoc: 'Как мы храним твоё', terms: 'Условия', child: 'Безопасность детей', take: 'Забрать мои работы', out: 'Выйти', remove: 'Удалить аккаунт', review: 'Очередь', write: 'Написать нам',
    on: 'Напоминать раз в день', when: 'Когда', reply: 'Отклики на мои вещи', echo: 'Автор ответил на мой отклик', mark: 'Кто-то взял мой след', grown: 'Из моей вещи выросла новая', talk: 'Кто-то хочет поговорить', circle_meet: 'Новая встреча в моём круге', friend_ask: 'Кто-то зовёт в друзья', crew_ask: 'Меня зовут в команду', match: 'Желание совпало', inspires: 'Кто-то говорит, что я вдохновляю', always: 'Решения о твоих вещах и ответ на вход приходят всегда: это важно.', phone: 'Уведомления приходят на телефон, в браузере их нет. Выбор сохранится.', denied: 'Телефон не разрешает уведомления.', open: 'Разрешить в телефоне', show: 'Режим показа: сервера нет, поэтому уведомления не придут. Выбор сохранится.',
    guests: 'Мой мир видно без аккаунта', guestsText: 'Если выключить, твои вещи увидят только участники', talks: 'Новые люди могут написать', talksText: 'Если выключить, разговоры начинаешь только ты. Открытые разговоры останутся', labels: 'Показывать сразу вещи с пометкой', labelsText: 'Художественная нагота, война, тяжёлые темы',
  },
});
export function Settings() {
  const t = useT(), { lang, setLang } = useLang(), m = useMood(), mod = useIsModerator(), waiting = useQueue(mod).total, out = useAct(async () => { await forget().catch(() => {}); await auth.signOut(); });
  return (
    <Screen title={t.title} back>
      <Glass style={{ gap: 14 }}>
        <T look="bold">{t.lang}</T><Choice label={t.lang} value={lang} onChange={setLang} options={(Object.keys(LANGS) as Lang[]).map((id) => ({ id, name: LANGS[id] }))} />
        <T look="bold">{t.skin}</T><Choice label={t.skin} value={pickSkin(m.skin)} onChange={m.setSkin} options={(['black', 'white', 'auto'] as const).map((id) => ({ id, name: t[id] }))} />
        <Rule /><View style={{ gap: 8 }}><View><T look="lead">{t.loud}</T><T look="soft">{t.loudText}</T></View><Choice label={t.loud} value={m.immune ? 'off' : m.loud} onChange={m.setLoud} options={(['off', 'quiet', 'full'] as const).map((id) => ({ id, name: t[`loud_${id}`] }))} /></View>
        <Rule /><Toggle title={t.calm} text={t.calmText} value={m.calm} onChange={m.setCalm} />
        <Rule /><Toggle title={t.tips} text={t.tipsText} value={m.tips} onChange={m.setTips} />
      </Glass>
      <Glass>
        <Line title={t.notify} text={t.notifyText} onPress={() => router.push('/settings/notify')} /><Rule />
        <Line title={t.privacy} onPress={() => router.push('/settings/privacy')} /><Rule />
        <Line title={t.blocked} onPress={() => router.push('/settings/blocked')} />
        <Slot name="settings.rows" props={{}} />
        {mod ? <><Rule /><Line title={t.review} text={waiting ? String(waiting) : undefined} onPress={() => router.push('/review')} /></> : null}
      </Glass>
      <Glass>
        <Line title={t.places} text={t.placesText} onPress={() => router.push('/places')} /><Rule /><Line title={t.rules} onPress={() => router.push('/page/rules')} /><Rule /><Line title={t.privacyDoc} onPress={() => router.push('/page/privacy')} /><Rule /><Line title={t.terms} onPress={() => router.push('/page/terms')} /><Rule /><Line title={t.child} onPress={() => router.push('/page/child-safety')} />
      </Glass>
      <Glass><Line title={t.take} onPress={() => router.push('/settings/take')} /><Rule /><Line title={t.out} onPress={() => out.run()} /><Rule /><Line title={t.remove} danger onPress={() => router.push('/settings/leave')} /></Glass>
      <T look="small" style={{ textAlign: 'center' }}>{[APP.name, APP.contact].filter(Boolean).join('\n')}</T>
    </Screen>
  );
}

const TIMES = ['09:00', '13:00', '19:00', '21:00'] as const;
export function Notify() {
  const t = useT(), s = useSettings(), [phone, setPhone] = useState<Allowed | null>(null), on = s.notify.on !== false;
  useEffect(() => { allowed().then(setPhone).catch(() => setPhone('never')); }, []);
  const at = s.account?.notify_at.slice(0, 5) ?? '19:00', time = useAct((v: string) => db.update('accounts', { id: s.account!.id }, { notify_at: v }));
  const turn = async (v: boolean) => { s.set('notify', { on: v }); if (v && phone === 'ask') setPhone(await askPush().catch(() => 'no' as const)); };
  return (
    <Screen title={t.notify} back>
      <Glass style={{ gap: 10 }}>
        <Toggle title={t.on} text={t.notifyText} value={on} onChange={turn} />
        {LOCAL ? <T look="soft">{t.show}</T> : Platform.OS === 'web' ? <T look="soft">{t.phone}</T> : on && phone === 'no' ? <><T look="soft">{t.denied}</T><Clear title={t.open} onPress={openPhoneSettings} /></> : on && phone === 'ask' ? <Clear title={t.open} onPress={() => turn(true)} /> : null}
        {on ? <><Rule /><T look="bold">{t.when}</T><Choice label={t.when} value={at} onChange={(v) => time.run(v)} options={[...new Set([...TIMES, at])].sort().map((id) => ({ id, name: id }))} /></> : null}
      </Glass>
      {on ? <Glass>{(['reply', 'echo', 'mark', 'grown', 'talk', 'friend_ask', 'crew_ask', 'match', 'inspires', 'circle_meet'] as const).map((k, i) => <View key={k}>{i ? <Rule /> : null}<Toggle title={t[k]} value={s.notify[k] !== false} onChange={(v) => s.set('notify', { [k]: v })} /></View>)}</Glass> : null}
      <Glass><T look="soft">{t.always}</T></Glass>
    </Screen>
  );
}
export function Privacy() {
  const t = useT(), s = useSettings();
  return (
    <Screen title={t.privacy} back>
      <Glass style={{ gap: 8 }}>
        <Toggle title={t.guests} text={t.guestsText} value={s.privacy.guests !== false} onChange={(guests) => s.set('privacy', { guests })} /><Rule />
        <Toggle title={t.talks} text={t.talksText} value={s.privacy.talks !== false} onChange={(talks) => s.set('privacy', { talks })} /><Rule />
        <Toggle title={t.labels} text={t.labelsText} value={s.privacy.labels === true} onChange={(labels) => s.set('privacy', { labels })} />
      </Glass>
      <Glass><Line title={t.blocked} onPress={() => router.push('/settings/blocked')} /><Rule /><Line title={t.privacyDoc} onPress={() => router.push('/page/privacy')} /></Glass>
    </Screen>
  );
}
