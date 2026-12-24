-- «Заражение» кусочками: автор сам выбирает, что его мир меняет на чужом экране.
-- Набор и предел одни для всех. Числа вещей, людей и следов сюда не входят.
alter table public.worlds add column reach text[] not null default '{spot,title,gel,bits}';
alter table public.worlds add constraint worlds_reach_known check (
  reach <@ array['spot', 'back', 'title', 'card', 'gel', 'keys', 'bar', 'bits'] and cardinality(reach) <= 7 and not reach @> array['spot', 'back']
);
comment on column public.worlds.reach is 'spot пятно за вещью, back весь фон (вместо пятна), title буквы, card карточка, gel главная кнопка, keys другие кнопки, bar нижняя панель, bits кусочки у краёв';
grant update (reach) on public.worlds to authenticated;
