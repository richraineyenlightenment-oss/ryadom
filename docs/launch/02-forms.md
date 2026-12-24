# Ответы для анкет магазинов

Ответы исходят из плана: бесплатно, без рекламы, без аналитики сторонних компаний, чат без сквозного шифрования. Перед отправкой сверьте с тем, что действительно вошло в приложение: за неверные ответы снимают с публикации.

## Возраст в App Store

По ответам выйдет 13+, потому что есть социальная лента. Поднимаем вручную до 16+: Apple требует этого, если ваши условия строже её расчёта.

| Вопрос | Ответ |
| --- | --- |
| User-Generated Content | Yes |
| Social Media | Yes |
| Social Media Disabled for Users Under 13 | No, если приложение не вызывает Declared Age Range API |
| Messaging and Chat | Yes |
| Advertising | No |
| Unrestricted Web Access | No. Ссылки открываются во внешнем браузере |
| Shared Location | No |
| Parental Controls | No |
| Age Assurance | No, если возраст человек просто пишет сам |
| Мат, насилие, алкоголь, нагота | Infrequent там, где правила это допускают |
| Gambling, contests, loot boxes | None |
| Override to Higher Age Rating | 16+ |

## Приватность в App Store

Tracking: **No**. Ни одни данные не идут в рекламу.

| Тип данных | Собираем | Связано с человеком | Зачем |
| --- | --- | --- | --- |
| Email Address | Да | Да | App Functionality |
| Name | Да, имя или псевдоним | Да | App Functionality |
| User ID | Да | Да | App Functionality |
| Photos or Videos | Да, выложенные | Да | App Functionality |
| Audio Data | Да, треки и голосовой рассказ | Да | App Functionality |
| Emails or Text Messages | Да, чат внутри приложения | Да | App Functionality |
| Other User Content | Да, подписи, следы, ответы | Да | App Functionality, Product Personalization |
| Customer Support | Да, жалобы и письма | Да | App Functionality |
| Device ID | Да, если есть push-уведомления | Да | App Functionality |
| Crash Data | Только если подключён сбор сбоев | Решить по инструменту | App Functionality |
| Product Interaction | Нет, пока нет аналитики | | |
| Location, Contacts, Health, Purchases | Нет | | |

## Data safety в Google Play

| Вопрос | Ответ |
| --- | --- |
| Собираете ли данные | Да |
| Передаёте ли третьим лицам | Нет. Хостинг работает по вашему поручению, это не передача |
| Шифруются ли при передаче | Да, если всё идёт по HTTPS |
| Можно ли запросить удаление | Да, внутри приложения и на {{DOMAIN}}/delete |
| Personal info | Name, Email address, User IDs |
| Messages | Other in-app messages |
| Photos and videos | Photos, Videos, если видео есть |
| Audio files | Voice or sound recordings, Music files |
| App activity | Other user-generated content |
| Device or other IDs | Да, если есть push-уведомления |
| Цель | App functionality, для следов и ленты ещё Personalization |

Если позже появится сквозное шифрование, личные сообщения по правилам Google можно не указывать. Apple такого исключения на своей странице не описывает.

## Остальное в Google Play

| Раздел | Ответ |
| --- | --- |
| Категория | Social. Тогда обязательна страница о безопасности детей |
| Target audience | 16–17 и 18+ |
| Ads | No |
| App access | Демо-вход, тот же, что для Apple |
| Content rating | Люди общаются и обмениваются контентом: да. Делятся местоположением: нет. Покупки: нет |
| Child safety standards | {{DOMAIN}}/child-safety, контакт {{SAFETY_CONTACT}} |
| Privacy policy | {{DOMAIN}}/privacy |

Группа 16–17 в некоторых странах считается детской, и на неё может распространяться Families Policy. Если это окажется тяжело, запасной вариант 18+.

## Заявка на выпуск в Google Play

Эти вопросы Google задаст после 14 дней теста. Ответы пишете вы, по правде. Чтобы было что ответить, во время теста записывайте:

- откуда взялись тестеры и легко ли их было найти;
- какими функциями они пользовались, а какими нет;
- что они сказали и как вы это собирали;
- что вы поменяли после их слов.

## Страны

Совет: на старте в обоих магазинах отметить только Украину. Для ЕС нужно объявить, коммерсант ли вы, и решить вопрос с представителем. У украинцев за границей с украинским регионом в аккаунте приложение должно открываться, это моя догадка, её надо проверить.
