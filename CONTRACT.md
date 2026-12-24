# Договор между частями

Одно приложение на Expo SDK 58: iPhone, Android и веб. Сервер Supabase. Пока нет ключей, приложение само работает на подставных данных. Этот файл читают первым.

## Начать

Репозиторий: https://github.com/richraineyenlightenment-oss/ryadom (закрытый). Приложение в корне, старый сервер в `stage-1/`, демо в `demos/`: это справка, не трогаем.

```bash
git switch -c feature/<направление> origin/main && npm ci
npm run personal       # личные фото и бит Микиты из файлов проекта; без них видны рисованные замены
npm run check          # типы и тесты, включая права доступа на настоящем Postgres
npm run build:web      # собрать веб (без сети: EXPO_OFFLINE=1)
npm run look           # снять все экраны и поймать ошибки; npm run look -- /talks --as=none --skin=lack
```

Сдать: `git fetch && git merge origin/main`, проверки зелёные, `git push -u origin <своя ветка>` (`feature/…` или `claude/…`), затем сообщить треду «Построить основу приложения для запуска». Он сливает в main. Каждую ветку GitHub проверяет сам, красную не сливаем. Сдавай частями: первый рабочий кусок раньше, чем всё целиком.

**Личные фото и бит в репозиторий не попадают**: Микита выбрал «только код». Они лежат в `assets/personal`, git их не видит. Снимки экранов с ними тоже не коммитим.

## Кто чем владеет

| Направление | Папка | Миграции | Экраны (имена не менять) |
| --- | --- | --- | --- |
| Основа | `src/core`, `src/app`, `scripts`, настройки | `20261224000100_core.sql` | навигация, панель, общие части |
| Миры и вход | `src/features/worlds` | `2026122401….sql` | Enter, Invite, Me, WorldPage, WorldEditor |
| Лента | `src/features/feed` | `2026122402….sql` | Today, ThingPage, Make |
| Мессенджер | `src/features/messenger` | `2026122403….sql` | Talks, TalkPage |
| Музыка | `src/features/music` | `2026122404….sql` | своих вкладок нет, живёт в местах |
| Сообщества | `src/features/circles` | `2026122405….sql` | Near, CirclePage |
| Безопасность и настройки | `src/features/safety` | `2026122406….sql` | Settings, Review, Report, TextPage |

Правила:
1. Меняешь только свою папку и свои миграции. Заготовки экранов в своей папке переписывай целиком.
2. Общие файлы, где можно добавить строку: `src/features/seeds.ts` (свои примеры) и новый файл маршрута в `src/app` с одной строкой `export { X as default } from '@/features/…'`. Новый маршрут, закрытый для тех, кто не вошёл, впиши в `src/app/_layout.tsx`.
3. Из чужого направления берёшь только то, что вышло из его `index.ts` (и `Tile` из ленты). Вставить своё в чужой экран: `fillSlot`.
4. Не хватает чего-то в `src/core`? Напиши основе, что нужно. Мелочь (новый значок, новый цвет) добавь сам и скажи при сдаче.
5. Чужую миграцию не правишь, даже свою уже сданную: только новый файл.
6. Новый npm-пакет только через `npx expo install`, и назови его при сдаче. Пакет с нативным кодом, которого нет в Expo Go, сначала обсуди с основой.

## Данные

```ts
import { db } from '@/core/data/client';
import { useRows, useRow, useRpc, useAct, useProfile } from '@/core/data/query';
import { useMe } from '@/core/data/who';                    // id вошедшего или null

const q = useRows('replies', { where: { thing_id: id }, order: [['created_at', 'asc']] }, { live: true });
const send = useAct(() => db.insert('replies', { thing_id: id, body }));   // send.run(), send.busy
```

- `where`: равенство, `null`, `{ in: [] }`, `{ neq }`, `{ gt, gte, lt, lte }`. Пока значение `undefined`, хук ждёт.
- После любого `db.insert/put/update/remove` экраны обновляются сами. `live: true` слушает других людей: таблицу надо добавить в `supabase_realtime`.
- Сообщения и ответы отправляй через очередь, она не теряет их без связи: `outbox.send('messages', { talk_id, body })` и `useWaiting('messages', { talk_id })` из `core/data/sending`.
- Ошибка всегда `DbError` с коротким `code`. `useAct` показывает её словами из `core/i18n.ts` и не даёт нажать дважды.
- Типы таблиц собираются из миграций: поменял SQL, запусти `npm run db:types`. `schema.gen.ts` руками не правят; при конфликте собирают заново.

**Своя таблица.** Включить RLS. В нашем проекте Supabase новая таблица закрыта для всех ролей, и `grant … on all tables` из core на неё не действует. Поэтому в той же миграции: `revoke all on public.x from anon, authenticated;` (на случай другого проекта), нужные права для `authenticated`, лучше по столбцам, и `grant all on public.x to service_role;`. Функции с `security definer`: `set search_path = ''`, полные имена, `revoke … from public, anon`. Общие тесты это проверяют. Свои правила проверяешь в `supabase/tests/<направление>.test.ts`: кто видит, кто не видит, кто не может подделать. Помощник `testDb()` в `harness.ts`.

**Готовые проверки в SQL** (схема `private`): `is_member()`, `is_moderator()`, `blocked(id)`, `owns_thing(id)`, `sees_thing(id)`, `in_talk(id)`, `may_write(talk)`, `own_path(path)`, `notify(кому, повод, от кого, вещь, данные)`. Блокировку проверяй везде, где встречаются двое.

**Своя серверная функция** нужна в двух местах: SQL в миграции и замена для подставного режима.

```ts
declare module '@/core/db/types' { interface Rpcs { today: { args: { day: string }; result: string[] } } }
localRpc('today', async ({ day }, { db, me }) => […]);      // из '@/core/db/local'
afterInsert('replies', (row, { db }) => …);                  // замена триггера
localHide('messages', (row, { rows, me }) => …);             // замена политики: true значит не отдавать
```

**Примеры** для показа: `src/features/<x>/seed.ts` возвращает `Data`, строка в `seeds.ts`. Собирай через `row()` и `uid()` из `core/data/seed.ts`; тест сверит их с настоящей базой. Память с примерами сбрасывается сама, когда примеры меняются.

**Файлы.** `files.put(bucket, { uri, name, type, bytes })` даёт путь для базы, `useFile(bucket, path)` источник для картинки, `files.url` адрес для звука. Корзины: `things`, `talks` (закрытые), `worlds` (открытая). Грузим оригинал.

## Общие таблицы

`profiles`, `accounts` (личное, видит хозяин), `worlds`, `marks` (след), `blocks`, `moderators`, `topics`, `profile_topics`, `things`, `thing_files`, `thing_topics`, `thing_authors`, `replies`, `saves`, `talks`, `talk_members`, `messages`, `notices`.

- Заявка: `newcomer` (вещи нет или попросили рассказать больше) → `applied` (вещь смотрят) → `member`, ещё `suspended`. Отправляет `apply_with(вещь)`, решает только `review_entry` модератора, ответ словами приходит поводом `welcome` или `tell_more` (`data.words`).
- Ступень человека, `useStanding(id)`: `looking` ещё не начал (без аккаунта или без принятой вещи, только смотрит), `first` первые вещи, `maker` от трёх вещей. Слова «гость» в приложении нет: Микита просил называть это «ещё не начал».
- Вещь: `draft` → `entry` (на вход) → `live`, ещё `hidden` модератором. `kind`: work, sound, idea, meet. `want`: show, look, together, give.
- Ответ ставится на место через `anchor`: `{ file, t }` секунда, `{ file, x, y }` точка в долях.
- Разговор начинается с вещи (`start_talk`), до согласия можно одно сообщение, открывает `answer_talk`. Разговор круга: `talks.kind = 'circle'`, создаёт направление «Сообщества» своей функцией, показывает мессенджер.
- `notices`: поводы. Любой повод складывай через `private.notify`, доставку одним уведомлением в день делает «Безопасность и настройки».

## Вид

- Всё из `@/core/ui`: `Screen`, `Glass`, `Gel` (главная кнопка, одна на экран), `Clear`, `IconButton`, `Chip`, `Choice`, `Field`, `Toggle`, `Line`, `Rule`, `T`, `Icon`, `Buddy`, `Motif`, `Poster`, `ThingArt`, `Loading`, `Empty`, `Failed`, `say()`.
- Цвета, скругления и шрифт заголовка только из `useTheme()`. Своих цветов в экранах нет, иначе мир не сможет их заразить.
- `useInfect(world, 0.5 | 1)`: экран берёт чужой мир. `InWorld`: кусок в чужом мире. Рисунок эффектов (`fx`) делает направление «Миры».
- Кнопки не двигаются никогда. Контраст считает `inkOn`. Движение мягкое, `SPRING`; при `theme.calm` движения нет.
- Нажимаемое не меньше 46 точек, у значка без слов есть `label`.
- Три вида: `print`, `lack` (тёмный), `paper`. Проверяй хотя бы первые два.

## Слова

`words({ uk, ru })` рядом с экраном. Украинский основной, русский обязателен, лишний или забытый ключ ловит проверка типов. Обращение на «ты», коротко, без восклицаний. Имя приложения только `APP.name` из `core/config.ts`: его выбирают Микита и Матвей.

## Места в чужих экранах

`fillSlot('thing.body', 'music', Player, { when: (p) => p.thing.kind === 'sound' })` в своём `index.ts`. Список мест с пояснениями: `src/core/slots.tsx`. Нужно новое место, скажи основе.

## Музыка

Плеер один на всё приложение (`src/features/music/player.ts`), живёт вне экранов. Из `@/features/music`:
- `playThing(id, секунда?)`, `playFile({ bucket, path, title, by })`; `pauseMusic()` перед голосовым, записью и звонком, `beforeMusic(fn)` остановит твой звук, когда включат музыку.
- `pickSound()` и `soundFile(вещь, выбранное, имя?)` кладут свой звук в вещь. Сначала согласие «это моё, вместе с семплами».
- `songUrl(текст)` и `<SongLink url />`: чужая песня карточкой. Отрывок есть только у Apple Music и всегда рядом с кнопкой в сервис: не сохранять, не ставить фоном и не класть под видео, это условия Apple. У Spotify и остальных только ссылка.
- `isSoundNote(ответ)`: ответ с секундой, его показывает музыка.
- Над нижним краем лежит мини-плеер, место под него оставляет `Screen` (`useDock`). Проверка: `node src/features/music/flow.mjs`.

## Режимы

| | Подставной | Настоящий |
| --- | --- | --- |
| Включается | сам, если нет ключей | `.env` по образцу `.env.example` |
| Вход | кнопка «Матвей» или код 000000 (новичок) | код на почту, Apple |
| Права доступа | не проверяются | RLS |
| Матвей и Микита | модераторы | строки в `moderators`, добавляет владелец базы |

Подключить облако: [CLOUD.md](CLOUD.md).

## Чего держимся

Лента заканчивается, до 8 вещей в день. Время просмотра и частота входов нигде не считаются и не хранятся. Чисел подписчиков нет. Чужой код в миры не грузим, только данные. Работы не отдаём на обучение ИИ. Требования магазинов: `/mnt/project-files/ryadom/texts/00-app-requirements.md`.
