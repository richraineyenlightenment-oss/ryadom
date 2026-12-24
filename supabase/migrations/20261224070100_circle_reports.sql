-- Жалобы на круги, встречи и показанное после «25 минут рядом». Владелец: направление «Сообщества».
-- Вызывает private.report_target из безопасности. Пустой ответ значит «жаловаться не на что», в том числе когда человек этого не видит.

-- beside: target это человек, extra это посиделка. У круга обвиняемого нет: его ведут модераторы.
create function private.report_circle(what text, target uuid, extra uuid, out about uuid, out snap jsonb) language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then return; end if;
  if what = 'circle' then
    select null, jsonb_build_object('title', coalesce(nullif(c.name, ''), t.name_uk), 'body', c.line)
      into about, snap from public.circles c join public.topics t on t.id = c.topic_id
      where c.id = target and (private.is_moderator() or not private.is_held('circle', c.id));
  elsif what = 'meet' then
    select m.author_id, jsonb_build_object('title', m.title, 'body', concat_ws(' · ', m.place, nullif(m.note, '')), 'starts_at', m.starts_at, 'circle', m.circle_id)
      into about, snap from public.circle_meets m
      where m.id = target and (private.is_moderator() or (private.in_circle(m.circle_id) and not private.is_held('meet', m.id)));
  elsif what = 'beside' then
    select w.profile_id, jsonb_build_object('title', p.name, 'body', concat_ws(' · ', nullif(w.doing, ''), nullif(w.made, '')), 'wave', w.wave_id,
        'files', case when w.photo is null then '[]'::jsonb else jsonb_build_array(jsonb_build_object('path', w.photo, 'kind', 'image')) end)
      into about, snap from public.wave_people w join public.profiles p on p.id = w.profile_id
      where w.wave_id = extra and w.profile_id = target and private.sees_wave(w.wave_id);
  end if;
end $$;
revoke all on function private.report_circle(text, uuid, uuid) from public, anon, authenticated;

-- ---------- Спрятанное ----------

-- Спрятанный круг закрыт весь: встречи, посиделки, полка. Строки участников остаются, чтобы его можно было вернуть.
create or replace function private.in_circle(circle uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select private.is_member() and not private.is_held('circle', circle) and exists (select 1 from public.circle_members where circle_id = circle and profile_id = (select auth.uid())) $$;

-- Разговоры спрятанных кругов. Список короткий, поэтому политика считает его один раз на запрос, а не на каждое сообщение.
create function private.held_talks() returns setof uuid language sql stable security definer set search_path = '' as
$$ select c.talk_id from public.circles c join public.held h on h.kind = 'circle' and h.target_id = c.id $$;
revoke all on function private.held_talks() from public;
grant execute on function private.held_talks() to authenticated, service_role;

create policy "спрятанный круг" on public.circles as restrictive for select to authenticated using (private.is_moderator() or not private.is_held('circle', id));
create policy "полка спрятанного круга" on public.circle_things as restrictive for select to authenticated using (private.is_moderator() or not private.is_held('circle', circle_id));
create policy "спрятанная встреча" on public.circle_meets as restrictive for select to authenticated using (private.is_moderator() or author_id = (select auth.uid()) or not private.is_held('meet', id));
create policy "разговор спрятанного круга" on public.talks as restrictive for select to authenticated using (id not in (select private.held_talks()));
create policy "сообщения спрятанного круга" on public.messages as restrictive for select to authenticated using (talk_id not in (select private.held_talks()));
create policy "не писать в спрятанный круг" on public.messages as restrictive for insert to authenticated with check (talk_id not in (select private.held_talks()));

-- В спрятанный круг не войти, даже зная его id.
create function private.on_circle_join() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if private.is_held('circle', new.circle_id) then raise exception 'no_circle'; end if;
  return new;
end $$;
revoke all on function private.on_circle_join() from public;
create trigger on_circle_join before insert on public.circle_members for each row execute function private.on_circle_join();

-- ---------- Модератор разбирает показанное рядом ----------

-- Видит строку только по открытой жалобе на неё: иначе её нельзя было бы и убрать.
create policy "показанное по жалобе" on public.wave_people for select to authenticated using (private.is_moderator()
  and exists (select 1 from public.reports r where r.kind = 'beside' and r.state = 'open' and r.target_id = profile_id and r.snapshot ->> 'wave' = wave_id::text));
-- Фото из жалобы видно, даже если человек уже убрал строку.
create policy "фото из жалобы рядом" on storage.objects for select to authenticated using (bucket_id = 'things' and private.is_moderator()
  and exists (select 1 from public.reports r where r.kind = 'beside' and r.state = 'open' and r.snapshot -> 'files' -> 0 ->> 'path' = name));
