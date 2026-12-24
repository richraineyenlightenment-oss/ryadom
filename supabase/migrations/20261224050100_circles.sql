-- Сообщества: круги, полка, встречи вживую и «25 минут рядом». Владелец: направление «Сообщества».
-- Круг: одна полка работ, один разговор, встречи. Каналов внутри нет, больше 50 человек не бывает.

create table public.circles (
  id uuid primary key default gen_random_uuid(),
  topic_id text not null references public.topics (id) on delete cascade,
  name text not null default '' check (char_length(name) <= 40),
  line text not null default '' check (char_length(line) <= 140),
  talk_id uuid not null unique references public.talks (id) on delete cascade,
  created_at timestamptz not null default now()
);
comment on column public.circles.name is 'Пусто: круг называется как его тема, на языке смотрящего';
comment on column public.circles.line is 'Одна строка о том, на чём сошлись. Пусто: обычные слова темы';

create table public.circle_members (
  circle_id uuid not null references public.circles (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (circle_id, profile_id)
);
create index on public.circle_members (profile_id);

-- Полка: только свои вещи и только те, что уже показаны.
create table public.circle_things (
  circle_id uuid not null references public.circles (id) on delete cascade,
  thing_id uuid not null references public.things (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (circle_id, thing_id)
);
create index on public.circle_things (thing_id);

create table public.circle_meets (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles (id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 60),
  place text not null check (char_length(trim(place)) between 1 and 120),
  note text not null default '' check (char_length(note) <= 300),
  starts_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index on public.circle_meets (circle_id, starts_at);

create table public.meet_people (
  meet_id uuid not null references public.circle_meets (id) on delete cascade,
  profile_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (meet_id, profile_id)
);
create index on public.meet_people (profile_id);

-- «25 минут рядом». Без circle_id это общая поляна для всех участников.
create table public.waves (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid references public.circles (id) on delete cascade,
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null
);
create index on public.waves (ends_at);

create table public.wave_people (
  wave_id uuid not null references public.waves (id) on delete cascade,
  profile_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  doing text not null default '' check (char_length(doing) <= 60),
  made text not null default '' check (char_length(made) <= 200),
  photo text,
  came_at timestamptz not null default now(),
  primary key (wave_id, profile_id)
);
comment on column public.wave_people.made is 'Что вышло. Пусто и без фото: человек просто посидел, это нормально';
create index on public.wave_people (profile_id);

-- ---------- Проверки ----------

create function private.in_circle(circle uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select private.is_member() and exists (select 1 from public.circle_members where circle_id = circle and profile_id = (select auth.uid())) $$;

create function private.in_meet_circle(meet uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.circle_meets where id = meet and private.in_circle(circle_id)) $$;

create function private.sees_wave(wave uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select private.is_member() and exists (select 1 from public.waves w where w.id = wave and (w.circle_id is null or private.in_circle(w.circle_id))) $$;

revoke all on function private.in_circle(uuid), private.in_meet_circle(uuid), private.sees_wave(uuid) from public;
grant execute on function private.in_circle(uuid), private.in_meet_circle(uuid), private.sees_wave(uuid) to anon, authenticated, service_role;

-- ---------- Триггеры ----------

-- Место в разговоре круга ходит следом за местом в круге.
create function private.on_circle_member() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.talk_members (talk_id, profile_id, accepted) select talk_id, new.profile_id, true from public.circles where id = new.circle_id on conflict do nothing;
    return new;
  end if;
  delete from public.talk_members m using public.circles c where c.id = old.circle_id and m.talk_id = c.talk_id and m.profile_id = old.profile_id;
  delete from public.circle_things s using public.things t where s.circle_id = old.circle_id and t.id = s.thing_id and t.author_id = old.profile_id;
  delete from public.circle_meets where circle_id = old.circle_id and author_id = old.profile_id and starts_at > now();
  delete from public.meet_people p using public.circle_meets e where e.circle_id = old.circle_id and p.meet_id = e.id and p.profile_id = old.profile_id;
  return old;
end $$;
create trigger on_circle_member after insert or delete on public.circle_members for each row execute function private.on_circle_member();

create function private.on_circle_meet() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.meet_people (meet_id, profile_id) values (new.id, new.author_id) on conflict do nothing;
  perform private.notify(m.profile_id, 'circle_meet', new.author_id, null, jsonb_build_object('circle', new.circle_id, 'meet', new.id, 'title', new.title))
    from public.circle_members m where m.circle_id = new.circle_id;
  return new;
end $$;
create trigger on_circle_meet after insert on public.circle_meets for each row execute function private.on_circle_meet();

-- Круга не стало, не стало и его разговора.
create function private.on_circle_gone() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.talks where id = old.talk_id;
  return old;
end $$;
create trigger on_circle_gone after delete on public.circles for each row execute function private.on_circle_gone();

revoke all on function private.on_circle_member(), private.on_circle_meet(), private.on_circle_gone() from public;

-- ---------- Кто что может ----------

alter table public.circles enable row level security;
alter table public.circle_members enable row level security;
alter table public.circle_things enable row level security;
alter table public.circle_meets enable row level security;
alter table public.meet_people enable row level security;
alter table public.waves enable row level security;
alter table public.wave_people enable row level security;

revoke all on public.circles, public.circle_members, public.circle_things, public.circle_meets, public.meet_people, public.waves, public.wave_people from anon, authenticated;
grant select on public.circles, public.circle_members, public.circle_things, public.circle_meets, public.meet_people, public.waves, public.wave_people to authenticated;
grant update (name, line), delete on public.circles to authenticated;
grant insert (circle_id, thing_id), delete on public.circle_things to authenticated;
grant insert (id, circle_id, author_id, title, place, note, starts_at), delete on public.circle_meets to authenticated;
grant insert (meet_id, profile_id), delete on public.meet_people to authenticated;
grant update (doing, made, photo), delete on public.wave_people to authenticated;
grant all on public.circles, public.circle_members, public.circle_things, public.circle_meets, public.meet_people, public.waves, public.wave_people to service_role;

-- Полку и людей видно до входа, иначе непонятно, куда зовут. Встречи с адресом и посиделки видит только круг.
create policy "круги видны вошедшим" on public.circles for select to authenticated using (true);
create policy "круг правит модератор" on public.circles for update to authenticated using (private.is_moderator()) with check (private.is_moderator());
create policy "круг убирает модератор" on public.circles for delete to authenticated using (private.is_moderator());

create policy "кто в круге" on public.circle_members for select to authenticated using (exists (select 1 from public.profiles p where p.id = profile_id and (p.status = 'member' or p.id = (select auth.uid()))));

create policy "полка" on public.circle_things for select to authenticated using (private.sees_thing(thing_id));
create policy "поставить своё на полку" on public.circle_things for insert to authenticated with check (private.in_circle(circle_id) and private.owns_thing(thing_id)
  and exists (select 1 from public.things t where t.id = thing_id and t.state = 'live'));
create policy "убрать с полки" on public.circle_things for delete to authenticated using (private.owns_thing(thing_id) or private.is_moderator());

create policy "встречи круга" on public.circle_meets for select to authenticated using (private.is_moderator() or (private.in_circle(circle_id) and not private.blocked(author_id)));
create policy "позвать" on public.circle_meets for insert to authenticated with check (author_id = (select auth.uid()) and private.in_circle(circle_id) and starts_at > now() and starts_at < now() + interval '120 days');
create policy "отменить встречу" on public.circle_meets for delete to authenticated using (author_id = (select auth.uid()) or private.is_moderator());

create policy "кто идёт" on public.meet_people for select to authenticated using (private.in_meet_circle(meet_id) and not private.blocked(profile_id));
create policy "иду" on public.meet_people for insert to authenticated with check (profile_id = (select auth.uid()) and private.in_meet_circle(meet_id)
  and exists (select 1 from public.circle_meets e where e.id = meet_id));
create policy "не иду" on public.meet_people for delete to authenticated using (profile_id = (select auth.uid()));

create policy "посиделки" on public.waves for select to authenticated using (private.sees_wave(id));
create policy "кто рядом" on public.wave_people for select to authenticated using (profile_id = (select auth.uid()) or (private.sees_wave(wave_id) and not private.blocked(profile_id)));
create policy "показать, что вышло" on public.wave_people for update to authenticated using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()) and private.is_member() and (photo is null or private.own_path(photo)));
create policy "встать" on public.wave_people for delete to authenticated using (profile_id = (select auth.uid()) or private.is_moderator());

-- Фото «что вышло» лежит в закрытой корзине things и видно тем, кто видит саму посиделку.
create policy "видеть, что вышло" on storage.objects for select to authenticated using (bucket_id = 'things' and exists (select 1 from public.wave_people w where w.photo = name));

-- ---------- Действия ----------

create function public.open_circle(topic text, name text default '', line text default '') returns uuid language plpgsql security definer set search_path = '' as $$
declare talk uuid; made uuid;
begin
  if not private.is_moderator() then raise exception 'not_moderator'; end if;
  if not exists (select 1 from public.topics t where t.id = topic) then raise exception 'no_topic'; end if;
  insert into public.talks (kind, state, created_by) values ('circle', 'open', auth.uid()) returning id into talk;
  insert into public.circles (topic_id, name, line, talk_id) values (topic, trim(open_circle.name), trim(open_circle.line), talk) returning id into made;
  insert into public.circle_members (circle_id, profile_id) values (made, auth.uid());
  return made;
end $$;

create function public.join_circle(circle uuid) returns void language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  if not private.is_member() then raise exception 'not_member'; end if;
  perform 1 from public.circles where id = circle for update;
  if not found then raise exception 'no_circle'; end if;
  if exists (select 1 from public.circle_members where circle_id = circle and profile_id = auth.uid()) then return; end if;
  select count(*) into n from public.circle_members where circle_id = circle;
  if n >= 50 then raise exception 'circle_full'; end if;
  insert into public.circle_members (circle_id, profile_id) values (circle, auth.uid());
  -- Набралось пятьдесят: ведущим пора открыть второй круг той же темы.
  if n = 49 then insert into public.notices (owner_id, kind, data) select id, 'circle_full', jsonb_build_object('circle', circle) from public.moderators; end if;
end $$;

create function public.leave_circle(circle uuid) returns void language sql security definer set search_path = '' as
$$ delete from public.circle_members where circle_id = circle and profile_id = auth.uid() $$;

-- Сесть рядом: в идущую посиделку, если до конца больше пяти минут, иначе начинается новая. Сидеть можно в одном месте.
create function public.sit_down(circle uuid default null, doing text default '') returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); found_wave uuid;
begin
  if not private.is_member() then raise exception 'not_member'; end if;
  if circle is not null and not private.in_circle(circle) then raise exception 'not_in_circle'; end if;
  perform pg_advisory_xact_lock(hashtextextended('wave' || coalesce(circle::text, ''), 0));
  delete from public.waves where ends_at < now() - interval '7 days';
  select w.id into found_wave from public.waves w where w.circle_id is not distinct from circle and w.ends_at > now() + interval '5 minutes' order by w.ends_at desc limit 1;
  delete from public.wave_people p using public.waves w where w.id = p.wave_id and p.profile_id = me and w.ends_at > now() and w.id is distinct from found_wave;
  if found_wave is null then insert into public.waves (circle_id, ends_at) values (circle, now() + interval '25 minutes') returning id into found_wave; end if;
  insert into public.wave_people (wave_id, profile_id, doing) values (found_wave, me, trim(sit_down.doing))
    on conflict (wave_id, profile_id) do update set doing = excluded.doing;
  return found_wave;
end $$;

revoke all on function public.open_circle(text, text, text), public.join_circle(uuid), public.leave_circle(uuid), public.sit_down(uuid, text) from public, anon;
grant execute on function public.open_circle(text, text, text), public.join_circle(uuid), public.leave_circle(uuid), public.sit_down(uuid, text) to authenticated;

alter publication supabase_realtime add table public.circle_members, public.circle_things, public.circle_meets, public.meet_people, public.waves, public.wave_people;

-- ---------- Три круга на старте. Постоянные id, чтобы на них можно было сослаться ----------

insert into public.talks (id, kind, state, created_by) values
  ('00000000-0000-4000-8000-0000006c0101', 'circle', 'open', null), ('00000000-0000-4000-8000-0000006c0102', 'circle', 'open', null), ('00000000-0000-4000-8000-0000006c0103', 'circle', 'open', null);
insert into public.circles (id, topic_id, talk_id) values
  ('00000000-0000-4000-8000-0000006c0001', 'seam', '00000000-0000-4000-8000-0000006c0101'),
  ('00000000-0000-4000-8000-0000006c0002', 'quiet', '00000000-0000-4000-8000-0000006c0102'),
  ('00000000-0000-4000-8000-0000006c0003', 'hum', '00000000-0000-4000-8000-0000006c0103');
