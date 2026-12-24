-- Связи между людьми и команды. Владелец: направление «Связи».
-- Кем ты кого считаешь, видишь только ты. Другой узнаёт в трёх случаях: ты позвал в друзья, ты сам решил сказать «ты вдохновляешь», желание совпало.
-- Обе таблицы нарочно не в supabase_realtime: об удалении строки там узнают все, вместе с ключом «кто, кого, кем считает». Вживую приходит повод из notices.

create table public.ties (
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  person_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('friend', 'inspires', 'learn', 'teach', 'together')),
  told boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (owner_id, person_id, kind),
  check (owner_id <> person_id),
  check (not told or kind = 'inspires')
);
comment on column public.ties.kind is 'friend: просьба, дружба это две встречные строки. inspires: подписка. learn: учусь у него. teach: учу его. together: хочу сделать вместе';
comment on column public.ties.told is 'Сам сказал человеку, что он вдохновляет. Иначе тот видит только общее число';
create index on public.ties (person_id, kind);

-- «Не сейчас» на просьбу о дружбе. Просивший об этом не узнаёт, поэтому не в public.
create table private.tie_shut (
  owner_id uuid not null references public.profiles (id) on delete cascade,
  person_id uuid not null references public.profiles (id) on delete cascade,
  primary key (owner_id, person_id)
);
create index on private.tie_shut (person_id);
-- Кого и чем уже беспокоили за 30 дней: один повод на человека, и нельзя перебирать всех подряд, проверяя совпадения.
create table private.tie_asks (
  owner_id uuid not null references public.profiles (id) on delete cascade,
  person_id uuid not null references public.profiles (id) on delete cascade,
  what text not null,
  at timestamptz not null default now(),
  primary key (owner_id, person_id, what)
);
create index on private.tie_asks (person_id, what);

-- Команда: те, с кем делаешь один проект. Своя общая комната и строка «что делаю».
create table public.crews (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 60),
  thing_id uuid references public.things (id) on delete set null,
  talk_id uuid not null unique references public.talks (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
comment on column public.crews.thing_id is 'Вещь, которую делают вместе. Пусто: её ещё нет';
create table public.crew_members (
  crew_id uuid not null references public.crews (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  part text not null default '' check (char_length(part) <= 60),
  ok boolean not null default false,
  asked_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (crew_id, profile_id)
);
comment on column public.crew_members.part is 'Что делает в проекте. Каждый пишет о себе сам';
comment on column public.crew_members.ok is 'false: позвали, ещё не согласился';
create index on public.crew_members (profile_id);

-- ---------- Проверки ----------

create function private.friends() returns setof uuid language sql stable security definer set search_path = '' as $$
  select a.person_id from public.ties a join public.ties b on b.owner_id = a.person_id and b.person_id = a.owner_id and b.kind = 'friend'
  where a.owner_id = (select auth.uid()) and a.kind = 'friend' and not private.blocked(a.person_id)
$$;
-- На кого человек подписан. Нужна ленте.
create function private.feed_followed(me uuid) returns setof uuid language sql stable security definer set search_path = '' as $$
  select distinct person_id from public.ties where owner_id = me and kind in ('inspires', 'learn')
$$;
create function private.in_crew(crew uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select private.is_member() and exists (select 1 from public.crew_members where crew_id = crew and profile_id = (select auth.uid()) and ok) $$;
-- Позванный видит, куда его зовут, ещё до согласия.
create function private.sees_crew(crew uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select private.is_member() and exists (select 1 from public.crew_members where crew_id = crew and profile_id = (select auth.uid())) $$;
-- Делал эту вещь: автор или соавтор, который сам подтвердил.
create function private.on_team(thing uuid, who uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.things where id = thing and author_id = who) or exists (select 1 from public.thing_authors where thing_id = thing and profile_id = who and ok) $$;

-- Можно ли обратиться: живой участник, без блокировки. Кто закрылся от новых людей, того зовут только те, с кем он уже говорит.
create function private.check_person(person uuid, asks boolean) returns void language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if not private.is_member() then raise exception 'not_member'; end if;
  if person is null or person = me or private.blocked(person) or not exists (select 1 from public.profiles where id = person and status = 'member') then raise exception 'no_person'; end if;
  if asks and coalesce((select a.settings -> 'privacy' -> 'talks' from public.accounts a where a.id = person), 'true') = 'false'
    and not exists (select 1 from public.ties where owner_id = person and person_id = me and kind = 'friend')
    and not exists (select 1 from public.talks t join public.talk_members a on a.talk_id = t.id and a.profile_id = me join public.talk_members b on b.talk_id = t.id and b.profile_id = person where t.kind = 'direct' and t.state = 'open')
  then raise exception 'talks_closed'; end if;
end $$;

-- true: за 30 дней такого ещё не было, можно беспокоить. Больше тридцати обращений в сутки не бывает.
create function private.first_ask(person uuid, about text) returns boolean language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  perform pg_advisory_xact_lock(hashtextextended('asks' || me::text, 0));
  delete from private.tie_asks where owner_id = me and at < now() - interval '30 days';
  if exists (select 1 from private.tie_asks where owner_id = me and person_id = person and what = about) then return false; end if;
  if (select count(*) from private.tie_asks where owner_id = me and at > now() - interval '1 day') >= 30 then raise exception 'too_many'; end if;
  insert into private.tie_asks (owner_id, person_id, what) values (me, person, about);
  return true;
end $$;

-- Согласны оба, значит разговор открыт. Закрытый другим человеком не трогаем: открыть его снова может только тот, кто закрыл.
create function private.open_talk(person uuid) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); t public.talks;
begin
  select x.* into t from public.talks x join public.talk_members a on a.talk_id = x.id and a.profile_id = me join public.talk_members b on b.talk_id = x.id and b.profile_id = person
    where x.kind = 'direct' order by x.created_at limit 1 for update of x;
  if t.id is null then
    insert into public.talks (state, created_by) values ('open', me) returning * into t;
    insert into public.talk_members (talk_id, profile_id, accepted) values (t.id, me, true), (t.id, person, true);
  elsif t.state = 'asked' or (t.state = 'closed' and (select accepted from public.talk_members where talk_id = t.id and profile_id = person)) then
    update public.talk_members set accepted = true where talk_id = t.id;
    update public.talks set state = 'open' where id = t.id;
  end if;
end $$;

-- ---------- Права ----------

alter table public.ties enable row level security;
alter table public.crews enable row level security;
alter table public.crew_members enable row level security;
revoke all on public.ties, public.crews, public.crew_members from anon, authenticated;
grant select on public.ties, public.crews, public.crew_members to authenticated;
grant update (name, thing_id) on public.crews to authenticated;
grant update (part) on public.crew_members to authenticated;
grant all on public.ties, public.crews, public.crew_members to service_role;
grant all on private.tie_shut, private.tie_asks to service_role;

create policy "свои связи" on public.ties for select to authenticated using (owner_id = (select auth.uid()));
create policy "своя команда" on public.crews for select to authenticated using (private.sees_crew(id));
create policy "команда правит название и вещь" on public.crews for update to authenticated using (private.in_crew(id)) with check (private.in_crew(id));
create policy "кто в команде" on public.crew_members for select to authenticated using (private.sees_crew(crew_id));
create policy "что делаю я" on public.crew_members for update to authenticated using (profile_id = (select auth.uid()) and private.in_crew(crew_id)) with check (profile_id = (select auth.uid()));

-- Кого позвали в соавторы и кто ещё не ответил, видят только автор вещи и сам приглашённый.
drop policy "соавторы видны" on public.thing_authors;
create policy "соавторы видны" on public.thing_authors for select using ((ok and private.sees_thing(thing_id)) or profile_id = (select auth.uid()) or private.owns_thing(thing_id));

-- ---------- Триггеры ----------

-- Блокировка рвёт связи в обе стороны и снимает приглашения. После разблокировки всё начинается заново.
create function private.on_block_ties() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.ties where (owner_id = new.owner_id and person_id = new.blocked_id) or (owner_id = new.blocked_id and person_id = new.owner_id);
  delete from public.crew_members where not ok and ((profile_id = new.owner_id and asked_by = new.blocked_id) or (profile_id = new.blocked_id and asked_by = new.owner_id));
  delete from public.notices where kind in ('friend_ask', 'friend_yes', 'inspires', 'match', 'crew_ask', 'crew_yes') and ((owner_id = new.owner_id and from_id = new.blocked_id) or (owner_id = new.blocked_id and from_id = new.owner_id));
  return new;
end $$;
create trigger on_block_ties after insert on public.blocks for each row execute function private.on_block_ties();

-- Комната ходит следом за командой: согласился, значит в разговоре; ушёл, значит нет.
create function private.on_crew_member() returns trigger language plpgsql security definer set search_path = '' as $$
declare next uuid;
begin
  if tg_op <> 'DELETE' then
    if new.ok then insert into public.talk_members (talk_id, profile_id, accepted) select c.talk_id, new.profile_id, true from public.crews c where c.id = new.crew_id on conflict do nothing; end if;
    return new;
  end if;
  delete from public.talk_members m using public.crews c where c.id = old.crew_id and m.talk_id = c.talk_id and m.profile_id = old.profile_id;
  if not old.ok then return old; end if;
  -- Ушёл тот, кто собрал: команду ведёт следующий по времени. Не осталось никого, нет и команды.
  select profile_id into next from public.crew_members where crew_id = old.crew_id and ok order by created_at, profile_id limit 1;
  if next is null then delete from public.crews where id = old.crew_id;
  else update public.crews set created_by = next where id = old.crew_id and (created_by is null or created_by = old.profile_id); end if;
  return old;
end $$;
create trigger on_crew_member after insert or update of ok or delete on public.crew_members for each row execute function private.on_crew_member();

-- Привязать можно только вещь, которую сам видишь. Она же стоит наверху комнаты.
create function private.on_crew_thing() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.thing_id is not distinct from old.thing_id then return new; end if;
  if new.thing_id is not null and auth.uid() is not null and not private.sees_thing(new.thing_id) then raise exception 'no_thing'; end if;
  update public.talks set thing_id = new.thing_id where id = new.talk_id;
  return new;
end $$;
create trigger on_crew_thing before update of thing_id on public.crews for each row execute function private.on_crew_thing();

create function private.on_crew_gone() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.talks where id = old.talk_id;
  delete from public.notices where kind = 'crew_ask' and data ->> 'crew' = old.id::text;
  return old;
end $$;
create trigger on_crew_gone after delete on public.crews for each row execute function private.on_crew_gone();

-- В комнате команды новое сообщение тоже повод, как в личном разговоре: один на разговор, пока не увидел.
create function private.on_crew_message() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.notify(m.profile_id, 'message', new.author_id, null, jsonb_build_object('talk', new.talk_id))
    from public.crews c join public.crew_members m on m.crew_id = c.id and m.ok
    where c.talk_id = new.talk_id and m.profile_id <> new.author_id
      and not exists (select 1 from public.notices n where n.owner_id = m.profile_id and n.kind = 'message' and n.seen_at is null and n.data ->> 'talk' = new.talk_id::text);
  return new;
end $$;
create trigger on_crew_message after insert on public.messages for each row execute function private.on_crew_message();

-- ---------- Действия: люди ----------

-- Отметить или снять. Ответ: 'off' снято, 'set' отмечено, 'both' совпало с двух сторон.
-- friend и yes = false: своя просьба отменяется, чужая тихо откладывается, дружба заканчивается у обоих.
create function public.set_tie(person uuid, kind text, yes boolean, told boolean default false) returns text language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare me uuid := auth.uid(); back text; mine boolean; theirs boolean; fresh boolean; mirror boolean;
begin
  if me is null then raise exception 'signed_out'; end if;
  if set_tie.kind not in ('friend', 'inspires', 'learn', 'teach', 'together') then raise exception 'bad_kind'; end if;
  -- Двое нажали одновременно: второй ждёт первого и видит его отметку. Тот же замок, что у start_talk.
  perform pg_advisory_xact_lock(hashtextextended(least(me, person)::text || greatest(me, person)::text, 0));
  back := case set_tie.kind when 'learn' then 'teach' when 'teach' then 'learn' else set_tie.kind end;
  mine := exists (select 1 from public.ties t where t.owner_id = me and t.person_id = person and t.kind = set_tie.kind);
  theirs := set_tie.kind <> 'inspires' and exists (select 1 from public.ties t where t.owner_id = person and t.person_id = me and t.kind = back);

  if not yes then
    if set_tie.kind = 'friend' and theirs then
      if mine then delete from public.ties t where t.owner_id = person and t.person_id = me and t.kind = 'friend';
      else insert into private.tie_shut (owner_id, person_id) values (me, person) on conflict do nothing; end if;
      delete from public.notices n where n.owner_id = me and n.from_id = person and n.kind = 'friend_ask';
    end if;
    delete from public.ties t where t.owner_id = me and t.person_id = person and t.kind = set_tie.kind;
    delete from public.notices n where n.owner_id = person and n.from_id = me and n.kind = case set_tie.kind when 'friend' then 'friend_ask' when 'inspires' then 'inspires' end;
    return 'off';
  end if;

  mirror := set_tie.kind <> 'inspires';
  perform private.check_person(person, set_tie.kind = 'friend');
  if mine and (mirror or exists (select 1 from public.ties t where t.owner_id = me and t.person_id = person and t.kind = 'inspires' and t.told = set_tie.told)) then return case when theirs then 'both' else 'set' end; end if;
  -- Согласиться на чужую просьбу можно всегда: это ответ, а не новое обращение.
  fresh := (mirror or set_tie.told) and not (set_tie.kind = 'friend' and theirs) and private.first_ask(person, set_tie.kind);
  insert into public.ties (owner_id, person_id, kind, told) values (me, person, set_tie.kind, set_tie.told and not mirror)
    on conflict (owner_id, person_id, kind) do update set told = excluded.told;

  if set_tie.kind = 'inspires' then
    if set_tie.told and fresh then perform private.notify(person, 'inspires', me);
    elsif not set_tie.told then delete from public.notices n where n.owner_id = person and n.from_id = me and n.kind = 'inspires'; end if;
    return 'set';
  end if;
  if theirs then
    delete from private.tie_shut s where (s.owner_id = me and s.person_id = person) or (s.owner_id = person and s.person_id = me);
    delete from public.notices n where n.owner_id = me and n.from_id = person and n.kind = 'friend_ask' and set_tie.kind = 'friend';
    perform private.open_talk(person);
    if set_tie.kind = 'friend' then perform private.notify(person, 'friend_yes', me);
    elsif fresh then perform private.notify(person, 'match', me, null, jsonb_build_object('tie', back)); end if;
    return 'both';
  end if;
  if set_tie.kind = 'friend' and fresh and not exists (select 1 from private.tie_shut s where s.owner_id = person and s.person_id = me) then perform private.notify(person, 'friend_ask', me); end if;
  return 'set';
end $$;

-- Все мои люди одним запросом. Чужое видно только там, где это совпало или просят о дружбе.
create function public.my_people() returns table (person uuid, friend text, inspires boolean, told boolean, learn boolean, teach boolean, together boolean, matched text[], crew boolean)
language sql stable security definer set search_path = '' as $$
  with me as (select (select auth.uid()) as id),
  mine as (select t.person_id, array_agg(t.kind) as kinds, bool_or(t.told) as told from public.ties t, me where t.owner_id = me.id group by 1),
  theirs as (select t.owner_id as person_id, array_agg(case t.kind when 'learn' then 'teach' when 'teach' then 'learn' else t.kind end) as kinds from public.ties t, me where t.person_id = me.id and t.kind <> 'inspires' group by 1),
  shut as (select s.person_id from private.tie_shut s, me where s.owner_id = me.id),
  made as (
    select a.profile_id as person_id from me join public.crew_members m on m.profile_id = me.id and m.ok join public.crew_members a on a.crew_id = m.crew_id and a.ok
    union select a.profile_id from me join public.things t on t.author_id = me.id join public.thing_authors a on a.thing_id = t.id and a.ok
    union select t.author_id from me join public.thing_authors m on m.profile_id = me.id and m.ok join public.things t on t.id = m.thing_id
    union select a.profile_id from me join public.thing_authors m on m.profile_id = me.id and m.ok join public.thing_authors a on a.thing_id = m.thing_id and a.ok
  ),
  ids as (select person_id from mine union select person_id from theirs where 'friend' = any (kinds) union select person_id from made)
  select i.person_id,
    case when 'friend' = any (m.kinds) and 'friend' = any (h.kinds) then 'yes' when 'friend' = any (m.kinds) then 'sent'
      when 'friend' = any (h.kinds) and i.person_id not in (select person_id from shut) then 'asked' end,
    coalesce('inspires' = any (m.kinds), false), coalesce(m.told, false), coalesce('learn' = any (m.kinds), false), coalesce('teach' = any (m.kinds), false), coalesce('together' = any (m.kinds), false),
    array(select k from unnest(m.kinds) k where k in ('learn', 'teach', 'together') and k = any (h.kinds) order by k),
    i.person_id in (select person_id from made)
  from ids i join public.profiles p on p.id = i.person_id and p.status = 'member' left join mine m using (person_id) left join theirs h using (person_id), me
  where private.is_member() and i.person_id <> me.id and not private.blocked(i.person_id)
    and (m.person_id is not null or i.person_id in (select person_id from made) or i.person_id not in (select person_id from shut))
  order by p.name, p.id
$$;

-- Кого вдохновляю я. Число видит только сам автор, имена только тех, кто захотел сказать.
create function public.my_audience() returns table (total integer, told uuid[]) language sql stable security definer set search_path = '' as $$
  select count(*)::integer, coalesce(array_agg(t.owner_id order by t.created_at desc) filter (where t.told), '{}')
  from public.ties t join public.profiles p on p.id = t.owner_id and p.status = 'member'
  where t.person_id = (select auth.uid()) and t.kind = 'inspires' and not private.blocked(t.owner_id)
$$;

-- ---------- Действия: команда ----------

create function public.start_crew(name text, thing uuid default null) returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); talk uuid; made uuid;
begin
  if not private.is_member() then raise exception 'not_member'; end if;
  if char_length(trim(start_crew.name)) not between 1 and 60 then raise exception 'need_words'; end if;
  if thing is not null and not private.sees_thing(thing) then raise exception 'no_thing'; end if;
  perform pg_advisory_xact_lock(hashtextextended('crews' || me::text, 0));
  if (select count(*) from public.crews c where c.created_by = me and c.created_at > now() - interval '1 day') >= 5 then raise exception 'too_many'; end if;
  insert into public.talks (kind, state, thing_id, created_by) values ('circle', 'open', thing, me) returning id into talk;
  insert into public.crews (name, thing_id, talk_id, created_by) values (trim(start_crew.name), thing, talk, me) returning id into made;
  insert into public.crew_members (crew_id, profile_id, ok) values (made, me, true);
  return made;
end $$;

-- Позвать может любой, кто уже в команде. Человек входит, только когда согласится сам.
create function public.ask_crew(crew uuid, person uuid) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); n integer;
begin
  if not private.in_crew(crew) then raise exception 'no_crew'; end if;
  perform private.check_person(person, true);
  perform 1 from public.crews where id = crew for update;
  if exists (select 1 from public.crew_members where crew_id = crew and profile_id = person) then return; end if;
  select count(*) into n from public.crew_members where crew_id = crew;
  if n >= 12 then raise exception 'crew_full'; end if;
  -- Отказался или ушёл: месяц не зовём, кто бы ни звал.
  if exists (select 1 from private.tie_asks where person_id = person and what = 'crew:' || crew and at > now() - interval '30 days') then raise exception 'asked_before'; end if;
  perform private.first_ask(person, 'crew:' || crew);
  insert into public.crew_members (crew_id, profile_id, asked_by) values (crew, person, me);
  perform private.notify(person, 'crew_ask', me, null, jsonb_build_object('crew', crew, 'title', (select name from public.crews where id = crew)));
end $$;

create function public.answer_crew(crew uuid, yes boolean) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); asker uuid;
begin
  if not private.is_member() then raise exception 'not_member'; end if;
  select asked_by into asker from public.crew_members where crew_id = crew and profile_id = me and not ok for update;
  if not found then raise exception 'no_crew'; end if;
  delete from public.notices where owner_id = me and kind = 'crew_ask' and data ->> 'crew' = crew::text;
  if yes then
    update public.crew_members set ok = true where crew_id = crew and profile_id = me;
    perform private.notify(asker, 'crew_yes', me, null, jsonb_build_object('crew', crew, 'title', (select name from public.crews where id = crew)));
  else delete from public.crew_members where crew_id = crew and profile_id = me; end if;
end $$;

-- Уйти самому. Отменить приглашение может тот, кто звал; убрать человека может тот, кто ведёт команду.
create function public.leave_crew(crew uuid, person uuid default null) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); who uuid := coalesce(leave_crew.person, auth.uid()); m public.crew_members;
begin
  perform 1 from public.crews where id = crew for update;
  select * into m from public.crew_members x where x.crew_id = crew and x.profile_id = who for update;
  if m.crew_id is null or (who <> me and not (private.in_crew(crew) and ((not m.ok and m.asked_by = me) or exists (select 1 from public.crews c where c.id = crew and c.created_by = me)))) then raise exception 'no_crew'; end if;
  delete from public.notices where owner_id = who and kind = 'crew_ask' and data ->> 'crew' = crew::text;
  -- Позвал по ошибке и сразу отменил: это не отказ.
  if who <> me and not m.ok then delete from private.tie_asks a where a.person_id = who and a.what = 'crew:' || crew; end if;
  delete from public.crew_members x where x.crew_id = crew and x.profile_id = who;
end $$;

revoke all on function private.friends(), private.feed_followed(uuid), private.in_crew(uuid), private.sees_crew(uuid), private.on_team(uuid, uuid), private.check_person(uuid, boolean), private.first_ask(uuid, text), private.open_talk(uuid),
  private.on_block_ties(), private.on_crew_member(), private.on_crew_thing(), private.on_crew_gone(), private.on_crew_message() from public, anon, authenticated;
grant execute on function private.in_crew(uuid), private.sees_crew(uuid) to authenticated;
revoke all on function public.set_tie(uuid, text, boolean, boolean), public.my_people(), public.my_audience(), public.start_crew(text, uuid), public.ask_crew(uuid, uuid), public.answer_crew(uuid, boolean), public.leave_crew(uuid, uuid) from public, anon;
grant execute on function public.set_tie(uuid, text, boolean, boolean), public.my_people(), public.my_audience(), public.start_crew(text, uuid), public.ask_crew(uuid, uuid), public.answer_crew(uuid, boolean), public.leave_crew(uuid, uuid) to authenticated;
