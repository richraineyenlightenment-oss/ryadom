import type { Doc } from '.';

const EN = `
## In English
{{NAME}} is for people aged 16 and over. We have zero tolerance for child sexual abuse and exploitation (CSAE) in any form.
**Prohibited:** images, video, drawings, text or AI-generated material that sexualises a child (CSAM); grooming; sextortion; trafficking of children, and links or requests to exchange such material.
**How to report.** In the app: the menu of any work, message or person → Поскаржитися (Report) → Небезпека для дитини (Child in danger). Or email us: {{EMAIL}}. We review these reports first and within 24 hours. You can also report, anonymously if you wish, to [StopCrime](https://stopcrime.ua/net-crime). If a child is in immediate danger, call the police.
**What we do.** We remove the material, close the account and report to the authorities as the law requires.`;
export const child: Doc = {
  uk: { title: 'Безпека дітей', body: `
{{NAME}} для людей від 16 років. Ми не терпимо сексуального насильства над дітьми та їх сексуальної експлуатації в жодній формі.
## Заборонено
- зображення, відео, малюнки, тексти або згенеровані ШІ матеріали, які сексуалізують дитину;
- грумінг: спроби увійти в довіру до дитини заради сексуальних цілей;
- шантаж інтимними матеріалами;
- торгівля дітьми, а також посилання й заклики обмінюватися такими матеріалами.
## Як повідомити
У меню речі, повідомлення або людини: Поскаржитися → Небезпека для дитини. Або напиши нам: {{EMAIL}}. Такі скарги розглядаємо першими, не пізніше ніж за 24 години.
Можна також повідомити на [StopCrime](https://stopcrime.ua/net-crime), зокрема анонімно. Якщо дитині загрожує небезпека зараз, телефонуй [102](tel:102).
## Що ми робимо
Прибираємо матеріал, закриваємо акаунт і передаємо інформацію правоохоронцям згідно із законом.${EN}` },
  ru: { title: 'Безопасность детей', body: `
{{NAME}} для людей от 16 лет. Мы не терпим сексуального насилия над детьми и их сексуальной эксплуатации ни в какой форме.
## Запрещено
- изображения, видео, рисунки, тексты или созданные ИИ материалы, которые сексуализируют ребёнка;
- груминг: попытки войти в доверие к ребёнку ради сексуальных целей;
- шантаж интимными материалами;
- торговля детьми, а также ссылки и призывы обмениваться такими материалами.
## Как сообщить
В меню вещи, сообщения или человека: Пожаловаться → Опасность для ребёнка. Или напиши нам: {{EMAIL}}. Такие жалобы смотрим первыми, не позже чем за 24 часа.
Можно также сообщить на [StopCrime](https://stopcrime.ua/net-crime), в том числе анонимно. Если ребёнку угрожает опасность сейчас, звони [102](tel:102).
## Что мы делаем
Убираем материал, закрываем аккаунт и передаём информацию правоохранителям по закону.${EN}` },
};
