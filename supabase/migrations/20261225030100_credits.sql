-- Титры: кто что сделал. Владелец: направление «Титры и изнанка».
-- Подпись под вещью остаётся в thing_authors и появляется только с согласия самого человека.
-- В credits каждый из команды пишет о вкладе, своём и чужом. Версии могут расходиться, их не сводим.

create table public.credits (
  id uuid primary key default gen_random_uuid(),
  thing_id uuid not null references public.things (id) on delete cascade,
  by_id uuid not null references public.profiles (id) on delete cascade,
  about_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 600),
  created_at timestamptz not null default now(),
  open_at timestamptz not null default now(),
  unique (thing_id, by_id, about_id)
);
comment on column public.credits.open_at is 'С этой минуты видно всем. Слова о другом ждут три дня: человек успевает поставить рядом свою версию';
create index on public.credits (by_id);
create index on public.credits (about_id);

-- Кто отказался подписываться, того на ту же вещь больше не зовут.
create table private.author_refusals (
  thing_id uuid not null references public.things (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  primary key (thing_id, profile_id)
);
create index on private.author_refusals (profile_id);
grant all on private.author_refusals to service_role;

-- ---------- Кто что видит ----------

-- Пишущий видит своё всегда. Тот, о ком пишут, видит сразу, остальные после срока. Гостям не показываем тех, кто закрылся от гостей.
create function private.sees_credit(credit uuid, thing uuid, by_who uuid, about_who uuid, opens timestamptz) returns boolean language sql stable security definer set search_path = '' as $$
  select private.sees_thing(thing) and private.on_team(thing, by_who) and private.on_team(thing, about_who) and (
    by_who = (select auth.uid())
    or (private.is_moderator() and private.is_held('credit', credit))
    or (not private.is_held('credit', credit) and (about_who = (select auth.uid()) or (
      opens <= now() and not private.blocked(by_who) and not private.blocked(about_who)
      and (select count(*) from public.profiles p where p.id in (by_who, about_who) and p.status <> 'member') = 0
      and ((select auth.uid()) is not null or (private.open_to_guests(by_who) and private.open_to_guests(about_who)))))))
$$;
revoke all on function private.sees_credit(uuid, uuid, uuid, uuid, timestamptz) from public;
grant execute on function private.sees_credit(uuid, uuid, uuid, uuid, timestamptz) to anon, authenticated, service_role;

alter table public.credits enable row level security;
revoke all on public.credits from anon, authenticated;
grant select on public.credits to anon, authenticated;
grant all on public.credits to service_role;
create policy "титры" on public.credits for select using (private.sees_credit(id, thing_id, by_id, about_id, open_at));
create policy "титры закрыты для гостей" on public.credits as restrictive for select to anon using (exists (select 1 from public.things t where t.id = thing_id));
create policy "соавторы закрыты для гостей" on public.thing_authors as restrictive for select to anon using (private.open_to_guests(profile_id) and exists (select 1 from public.things t where t.id = thing_id));

-- Подтверждённого автор вещи не убирает: иначе он выгонял бы за неудобные слова. Уйти может только сам человек.
drop policy "убрать соавтора" on public.thing_authors;
create policy "убрать соавтора" on public.thing_authors for delete to authenticated using (profile_id = (select auth.uid()) or (private.owns_thing(thing_id) and not ok));

-- ---------- Приглашение и согласие ----------

create function private.on_author_ask() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if;
  if not exists (select 1 from public.things t where t.id = new.thing_id and t.state = 'live') then raise exception 'no_thing'; end if;
  perform private.check_person(new.profile_id, true);
  if exists (select 1 from private.author_refusals r where r.thing_id = new.thing_id and r.profile_id = new.profile_id) then raise exception 'refused'; end if;
  perform pg_advisory_xact_lock(hashtextextended('authors' || new.thing_id::text, 0));
  if (select count(*) from public.thing_authors a where a.thing_id = new.thing_id) >= 20 then raise exception 'authors_full'; end if;
  if private.first_ask(new.profile_id, 'author ' || new.thing_id::text) then perform private.notify(new.profile_id, 'credit_ask', auth.uid(), new.thing_id); end if;
  return new;
end $$;
create trigger on_author_ask before insert on public.thing_authors for each row execute function private.on_author_ask();

create function private.on_author_ok() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.ok and not new.ok then raise exception 'forbidden'; end if;
  if new.ok and not old.ok then
    delete from public.notices where owner_id = new.profile_id and kind = 'credit_ask' and thing_id = new.thing_id;
    perform private.notify((select author_id from public.things where id = new.thing_id), 'credit_yes', new.profile_id, new.thing_id);
  end if;
  return new;
end $$;
create trigger on_author_ok after update on public.thing_authors for each row execute function private.on_author_ok();

-- Ушёл из подписи: его слова и слова о нём уходят вместе с ним. Отказ тихий, но запоминается.
create function private.on_author_gone() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.notices where kind in ('credit_ask', 'credit') and thing_id = old.thing_id and owner_id = old.profile_id;
  if not exists (select 1 from public.things where id = old.thing_id) or private.on_team(old.thing_id, old.profile_id) then return old; end if;
  delete from public.credits where thing_id = old.thing_id and old.profile_id in (by_id, about_id);
  if not old.ok and auth.uid() = old.profile_id and exists (select 1 from public.profiles where id = old.profile_id) then
    insert into private.author_refusals (thing_id, profile_id) values (old.thing_id, old.profile_id) on conflict do nothing;
  end if;
  return old;
end $$;
create trigger on_author_gone after delete on public.thing_authors for each row execute function private.on_author_gone();

create function public.answer_author(thing uuid, yes boolean, part text default '') returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if not private.is_member() then raise exception 'not_member'; end if;
  if yes and not private.sees_thing(answer_author.thing) then raise exception 'no_thing'; end if;
  if yes then update public.thing_authors a set ok = true, part = left(trim(answer_author.part), 60) where a.thing_id = answer_author.thing and a.profile_id = me;
  else delete from public.thing_authors a where a.thing_id = answer_author.thing and a.profile_id = me and not a.ok; end if;
  if not found then raise exception 'no_credit'; end if;
end $$;

-- ---------- Слова ----------

-- О себе видно сразу. О другом через три дня или раньше, если он сам разрешил. Правка о другом начинает срок заново.
create function public.write_credit(thing uuid, about uuid, body text) returns uuid language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare me uuid := auth.uid(); said text := trim(write_credit.body); was public.credits; made uuid;
begin
  if not private.is_member() then raise exception 'not_member'; end if;
  if said is null or char_length(said) not between 1 and 600 then raise exception 'need_words'; end if;
  if not private.sees_thing(write_credit.thing) or not exists (select 1 from public.things t where t.id = write_credit.thing and t.state = 'live') then raise exception 'no_thing'; end if;
  if not private.on_team(write_credit.thing, me) or not private.on_team(write_credit.thing, about) or private.blocked(about) then raise exception 'no_person'; end if;
  select * into was from public.credits c where c.thing_id = write_credit.thing and c.by_id = me and c.about_id = write_credit.about for update;
  if was.body = said then return was.id; end if;
  -- Спрятанное модератором не вернуть правкой.
  if was.id is not null and private.is_held('credit', was.id) then raise exception 'hidden_by_moderator'; end if;
  insert into public.credits as c (thing_id, by_id, about_id, body, open_at) values (write_credit.thing, me, write_credit.about, said, case when about = me then now() else now() + interval '3 days' end)
    on conflict (thing_id, by_id, about_id) do update set body = excluded.body, created_at = now(), open_at = excluded.open_at returning c.id into made;
  if about <> me then
    delete from public.notices n where n.owner_id = write_credit.about and n.kind = 'credit' and n.from_id = me and n.thing_id = write_credit.thing;
    perform private.notify(about, 'credit', me, write_credit.thing, jsonb_build_object('credit', made));
  end if;
  return made;
end $$;

-- «Пусть выходит»: решает только тот, о ком написали.
create function public.open_credit(credit uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.credits c set open_at = least(c.open_at, now()) where c.id = open_credit.credit and c.about_id = auth.uid() and private.sees_thing(c.thing_id);
  if not found then raise exception 'no_credit'; end if;
end $$;
create function public.drop_credit(credit uuid) returns void language plpgsql security definer set search_path = '' as $$
declare gone public.credits;
begin
  delete from public.credits c where c.id = drop_credit.credit and c.by_id = auth.uid() returning * into gone;
  if gone.id is null then raise exception 'no_credit'; end if;
  delete from public.notices n where n.kind = 'credit' and n.data ->> 'credit' = gone.id::text;
end $$;

revoke all on function private.on_author_ask(), private.on_author_ok(), private.on_author_gone() from public;
revoke all on function public.answer_author(uuid, boolean, text), public.write_credit(uuid, uuid, text), public.open_credit(uuid), public.drop_credit(uuid) from public, anon;
grant execute on function public.answer_author(uuid, boolean, text), public.write_credit(uuid, uuid, text), public.open_credit(uuid), public.drop_credit(uuid) to authenticated;

-- ---------- Блокировка, смена автора, фильтр слов ----------

create function private.on_block_credits() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.thing_authors a using public.things t where t.id = a.thing_id and not a.ok
    and ((a.profile_id = new.owner_id and t.author_id = new.blocked_id) or (a.profile_id = new.blocked_id and t.author_id = new.owner_id));
  delete from public.notices where kind in ('credit_ask', 'credit_yes', 'credit') and ((owner_id = new.owner_id and from_id = new.blocked_id) or (owner_id = new.blocked_id and from_id = new.owner_id));
  return new;
end $$;
revoke all on function private.on_block_credits() from public;
create trigger on_block_credits after insert on public.blocks for each row execute function private.on_block_credits();

-- Вещь перешла соавтору (прежний удалил аккаунт): новый автор больше не «соавтор» сам себе.
create function private.on_heir() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.author_id is distinct from old.author_id then delete from public.thing_authors where thing_id = new.id and profile_id = new.author_id; end if;
  return new;
end $$;
revoke all on function private.on_heir() from public;
create trigger on_heir after update of author_id on public.things for each row execute function private.on_heir();

create function private.on_credit_words() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.scan('credit', new.id, new.by_id, new.body, jsonb_build_object('body', new.body, 'thing', new.thing_id));
  return new;
end $$;
revoke all on function private.on_credit_words() from public;
create trigger on_credit_words after insert or update of body on public.credits for each row execute function private.on_credit_words();

-- ---------- Жалобы ----------

-- Вид жалобы больше не перечисляем здесь: чего report_target не знает, на то и пожаловаться нельзя.
alter table public.reports drop constraint reports_kind_check;
alter table public.reports add constraint reports_kind_check check (kind ~ '^[a-z]{2,20}$');

-- Прежнюю функцию не переписываем, а оборачиваем: её могут менять и другие направления.
alter function private.report_target(text, uuid, uuid) rename to report_target_before_credits;
create function private.report_target(what text, target uuid, extra uuid, out about uuid, out snap jsonb) language plpgsql stable security definer set search_path = '' as $$
begin
  if what = 'credit' then
    select c.by_id, jsonb_build_object('title', t.title, 'body', c.body, 'thing', c.thing_id) into about, snap
      from public.credits c join public.things t on t.id = c.thing_id where c.id = target and private.sees_credit(c.id, c.thing_id, c.by_id, c.about_id, c.open_at);
    if snap is null or about = auth.uid() then raise exception 'no_target'; end if;
  else
    select b.about, b.snap into about, snap from private.report_target_before_credits(what, target, extra) b;
  end if;
end $$;
revoke all on function private.report_target(text, uuid, uuid) from public, anon, authenticated;
