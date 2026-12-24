# Подключить облако

**Проще всего без ПК:** [ONLINE.md](ONLINE.md), два ключа и ручное действие на GitHub. Ниже то же самое руками.

**Уже есть (24.12.2026).** Supabase, бесплатный, Ирландия: `https://imeuzontyvkgehqjabjq.supabase.co`, открытый ключ `sb_publishable_0r7d5GKP6UCWJ16_Oa_uIw_1bc0_Okb`. На 24.12.2026 применены все миграции до `20261225040100`. Следующие применяются по порядку имён и записываются в `supabase_migrations.schema_migrations`. Expo: организация `project-cr`, проект `project-c`. Не сделано: письмо с кодом (шаг 2) и сборка для телефона.

## Догнать базу

Когда в main появились новые миграции: спросить в SQL Editor, что уже применено, и собрать остальное.

```sql
select version from supabase_migrations.schema_migrations order by 1;
```

`npm run cloud:sql -- 20261224000100` (перечислить через пробел все применённые номера). Вставить `dist/cloud.sql` целиком в SQL Editor, Run. Каждая миграция идёт своей транзакцией, на ошибке всё останавливается, а применённое раньше остаётся. Последней строкой придёт проверка: `without_rls` и `hidden_from_server` должны быть пустыми. Затем `select jobname, schedule from cron.job;` (ждём `digest` и `tidy`) и Security Advisor без ошибок.

## Новый проект

Ниже полный путь для нового проекта. Нужен пустой проект Supabase и один человек с доступом к нему.

1. **База.** `npm run cloud:sql`, открыть Supabase → SQL Editor, вставить `dist/cloud.sql` целиком, Run. Или с установленным Supabase CLI: `npx supabase link --project-ref <код проекта>` и `npx supabase db push`.
2. **Письмо с кодом.** С 3 июня 2026 новый бесплатный проект со встроенной почтой Supabase [не даёт менять шаблоны писем](https://supabase.com/changelog/46599-changes-to-email-template-customisation-on-free-tier), поэтому сначала Authentication → Emails → SMTP: подключить свою отправку (Supabase называет Resend, Postmark, SendGrid, Amazon SES). Затем в шаблоны Magic Link и Confirm signup вставить `{{ .Token }}`, иначе вместо кода придёт ссылка. Без SMTP вход по коду не заработает, поэтому пока включён вход по паролю; с почтой поставить `EXPO_PUBLIC_LOGIN=code`.
3. **Ключи.** Скопировать `.env.example` в `.env`, вписать адрес проекта и открытый ключ (publishable или anon). Ключ `service_role` в приложение нельзя никогда.
4. **Запуск.** `npx expo start --clear`. Приложение само перейдёт на настоящую базу, кнопка «Войти как Матвей» исчезнет.
5. **Первые люди.** Каждый входит по почте один раз. Потом в SQL Editor, подставив почты:

```sql
update public.profiles set status = 'member' where id in (select id from auth.users where email in ('первая', 'вторая'));
insert into public.moderators (id) select id from auth.users where email in ('первая', 'вторая');
```

6. **Проверка.** Security Advisor в Supabase без красного. Двумя аккаунтами: вещь одного видна другому, черновик не виден, разговор открывается после согласия.

Вход через Apple включится, когда будет платный аккаунт Apple Developer: Authentication → Providers → Apple.

## Сборка для телефона

`eas.json` готов. `npx eas-cli@latest login`, `npx eas-cli@latest init`, затем `npx eas-cli@latest build --profile preview --platform android`: получится APK, который ставится по ссылке. Профиль `preview` собирает приложение на подставных данных, `cloud` и `production` на настоящей базе: адрес и открытый ключ лежат в `eas.json`. Пока нет своей почты (шаг 2), вход в `cloud` по паролю, для этого в Supabase выключают Confirm email. APK без аккаунта Expo собирает действие «Android» на GitHub. Для iPhone нужен платный аккаунт Apple, а до него приложение открывается в Expo Go.
