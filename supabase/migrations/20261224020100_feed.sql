-- Лента. Владелец: направление «Лента».
-- День собирается один раз и не пополняется: обновить экран и получить ещё нельзя.
-- Когда и как часто человек заходит, не храним: известен только последний собранный день, у показанных раньше вещей даты нет.

create table public.feed_tastes (
  owner_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  reach smallint not null default 1 check (reach between 0 and 2),
  day date
);
comment on column public.feed_tastes.reach is '0 больше своих, 1 поровну, 2 больше неожиданного';

create table public.feed_picks (
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  thing_id uuid not null references public.things (id) on delete cascade,
  place smallint not null default 0,
  why text not null check (why in ('known', 'mark', 'wrote', 'kept', 'topic', 'asks', 'first', 'far')),
  topic_id text references public.topics (id) on delete set null,
  current boolean not null default true,
  primary key (owner_id, thing_id)
);
create index on public.feed_picks (owner_id) where current;

-- «Меньше такого»: тема приходит не чаще одной вещи в день, человек не приходит в подборку совсем.
create table public.feed_less (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  topic_id text references public.topics (id) on delete cascade,
  person_id uuid references public.profiles (id) on delete cascade,
  check (num_nonnulls(topic_id, person_id) = 1),
  unique (owner_id, topic_id),
  unique (owner_id, person_id)
);

alter table public.feed_tastes enable row level security;
alter table public.feed_picks enable row level security;
alter table public.feed_less enable row level security;
revoke all on public.feed_tastes, public.feed_picks, public.feed_less from anon, authenticated;
grant select, update (reach) on public.feed_tastes to authenticated;
grant select on public.feed_picks to authenticated;
grant select, insert (id, owner_id, topic_id, person_id), delete on public.feed_less to authenticated;
grant all on public.feed_tastes, public.feed_picks, public.feed_less to service_role;

create policy "свой подбор" on public.feed_tastes for select to authenticated using (owner_id = (select auth.uid()));
create policy "менять свой подбор" on public.feed_tastes for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "свой день" on public.feed_picks for select to authenticated using (owner_id = (select auth.uid()));
create policy "своё меньше" on public.feed_less for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

-- Собрать день или вернуть уже собранный. Та же логика для показа без сервера: src/features/feed/pick.ts, их сверяет тест.
create function public.today() returns table (thing uuid, why text, topic text) language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare me uuid := auth.uid(); zone text; now_day date; had date; wide smallint; quota int[];
begin
  if me is null then raise exception 'signed_out'; end if;
  insert into public.feed_tastes (owner_id) values (me) on conflict do nothing;
  select f.reach, f.day into wide, had from public.feed_tastes f where f.owner_id = me for update;
  select a.timezone into zone from public.accounts a where a.id = me;
  -- Новый день начинается в шесть утра, чтобы полночь не звала листать.
  begin now_day := (now() at time zone coalesce(zone, 'Europe/Kyiv') - interval '6 hours')::date;
  exception when others then now_day := (now() at time zone 'Europe/Kyiv' - interval '6 hours')::date; end;

  if had is null or had < now_day or not exists (select 1 from public.feed_picks p where p.owner_id = me and p.current) then
    quota := case wide when 0 then array[5, 2, 1] when 2 then array[1, 2, 5] else array[3, 3, 2] end;
    update public.feed_picks set current = false where owner_id = me and current;
    update public.feed_tastes set day = now_day where owner_id = me;
    insert into public.feed_picks (owner_id, thing_id, place, why, topic_id)
    with less_topics as (select l.topic_id from public.feed_less l where l.owner_id = me and l.topic_id is not null),
    mine as (
      select x.topic_id from (
        select pt.topic_id from public.profile_topics pt where pt.profile_id = me
        union select tt.topic_id from public.thing_topics tt join public.things t on t.id = tt.thing_id where t.author_id = me and t.state = 'live'
      ) x where x.topic_id not in (select topic_id from less_topics)
    ),
    known as (
      select b.profile_id from public.talks t join public.talk_members a on a.talk_id = t.id and a.profile_id = me
        join public.talk_members b on b.talk_id = t.id and b.profile_id <> me where t.kind = 'direct' and t.state = 'open'
    ),
    fresh as (
      select t.id, t.author_id, t.want, t.live_at from public.things t join public.profiles p on p.id = t.author_id
      where t.state = 'live' and p.status = 'member' and t.author_id <> me and not private.blocked(t.author_id)
        and not exists (select 1 from public.feed_picks s where s.owner_id = me and s.thing_id = t.id)
        and not exists (select 1 from public.feed_less l where l.owner_id = me and l.person_id = t.author_id)
        and not exists (select 1 from public.saves s where s.owner_id = me and s.thing_id = t.id)
        and not exists (select 1 from public.replies r where r.author_id = me and r.thing_id = t.id)
        and not exists (select 1 from public.thing_authors a where a.profile_id = me and a.thing_id = t.id)
      order by t.live_at desc, t.id limit 500
    ),
    signs as (
      select f.*, (f.want in ('look', 'together') and not exists (select 1 from public.replies r where r.thing_id = f.id)) as asks,
        exists (select 1 from public.thing_topics tt where tt.thing_id = f.id and tt.topic_id in (select topic_id from less_topics)) as lessened,
        (select tt.topic_id from public.thing_topics tt join public.topics tp on tp.id = tt.topic_id where tt.thing_id = f.id and tt.topic_id in (select topic_id from mine) order by tp.sort, tp.id limit 1) as shared,
        case when f.author_id in (select profile_id from known) then 'known'
          when exists (select 1 from public.marks m where m.owner_id = me and m.from_id = f.author_id) then 'mark'
          when exists (select 1 from public.replies r join public.things o on o.id = r.thing_id where r.author_id = me and o.author_id = f.author_id) then 'wrote'
          when exists (select 1 from public.saves s join public.things o on o.id = s.thing_id where s.owner_id = me and o.author_id = f.author_id) then 'kept' end as own
      from fresh f
    ),
    named as (
      select s.id, s.author_id, s.live_at, s.asks, s.lessened, s.shared,
        case when s.own is not null then 1 when s.shared is not null then 2 else 3 end as grp,
        coalesce(s.own, case when s.shared is not null then 'topic' when s.asks then 'asks'
          when not exists (select 1 from public.things o where o.author_id = s.author_id and o.state = 'live' and o.id <> s.id) then 'first' else 'far' end) as reason
      from signs s
    ),
    capped as (
      select n.*, row_number() over (partition by n.author_id order by n.asks desc, n.live_at desc, n.id) as by_author,
        row_number() over (partition by n.lessened order by n.asks desc, n.live_at desc, n.id) as by_less from named n
    ),
    lined as (
      select c.*, row_number() over (partition by c.grp order by c.by_author, c.asks desc, c.live_at desc, c.id) as n
      from capped c where c.by_author <= 2 and (not c.lessened or c.by_less = 1)
    ),
    -- Вторая вещь одного человека идёт только после первых вещей всех остальных: много работ не даёт больше места.
    taken as (
      select l.* from lined l
      order by l.by_author, (l.n <= quota[l.grp]) desc, case when wide = 2 then -l.grp else l.grp end, l.n limit 8
    )
    select me, k.id, row_number() over (order by k.grp, k.n), k.reason, case when k.reason = 'topic' then k.shared end from taken k;
  end if;

  return query select p.thing_id, p.why, p.topic_id from public.feed_picks p join public.things t on t.id = p.thing_id join public.profiles a on a.id = t.author_id
    where p.owner_id = me and p.current and t.state = 'live' and a.status = 'member' and not private.blocked(t.author_id) order by p.place;
end $$;

-- Свои через вещи: люди, чьи вещи про то же. topic пустой: по всем моим темам и только новые для меня люди.
-- Выше тот, чьи вещи ближе по темам, а не тот, у кого их больше: считается доля общих тем, а не число.
-- Права проверяет RLS: функция работает от имени того, кто спросил.
create function public.kin(topic text default null) returns table (person uuid, topics text[], things uuid[]) language sql stable security invoker set search_path = '' as $$
  with wanted as (
    select kin.topic as topic_id where kin.topic is not null
    union select pt.topic_id from public.profile_topics pt where kin.topic is null and pt.profile_id = (select auth.uid())
    union select tt.topic_id from public.thing_topics tt join public.things t on t.id = tt.thing_id where kin.topic is null and t.author_id = (select auth.uid()) and t.state = 'live'
  ),
  hits as (
    select t.author_id, t.id, t.live_at, tt.topic_id from public.things t join public.thing_topics tt on tt.thing_id = t.id
    where t.state = 'live' and t.author_id <> (select auth.uid()) and tt.topic_id in (select topic_id from wanted)
      and not exists (select 1 from public.feed_less l where l.owner_id = (select auth.uid()) and l.person_id = t.author_id)
      and (kin.topic is not null or t.author_id not in (select public.known_people()))
  ),
  works as (select author_id, id, live_at, row_number() over (partition by author_id order by live_at desc, id) as n from (select distinct author_id, id, live_at from hits) d)
  select h.author_id, array_agg(distinct h.topic_id order by h.topic_id),
    (select array_agg(w.id order by w.n) from works w where w.author_id = h.author_id and w.n <= 3)
  from hits h group by h.author_id
  order by count(distinct h.topic_id)::numeric / (select count(distinct tt.topic_id) from public.things t join public.thing_topics tt on tt.thing_id = t.id where t.author_id = h.author_id and t.state = 'live') desc, max(h.live_at) desc, h.author_id limit 24
$$;

-- Выпустить свой черновик. Права, вход и предел проверяют политика и триггеры.
create function public.publish(thing uuid) returns void language plpgsql security invoker set search_path = '' as $$
begin
  update public.things set state = 'live' where id = thing and author_id = (select auth.uid()) and state = 'draft';
  if not found then raise exception 'no_thing'; end if;
end $$;

-- Не больше трёх новых вещей за сутки: против потока и ботов. Принятие входа модератором не считается.
create function private.on_thing_pace() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.state <> 'live' or new.author_id is distinct from auth.uid() or (tg_op = 'UPDATE' and old.live_at is not null) then return new; end if;
  perform pg_advisory_xact_lock(hashtextextended(new.author_id::text, 1));
  if (select count(*) from public.things where author_id = new.author_id and id <> new.id and live_at > now() - interval '1 day') >= 3 then raise exception 'too_many_today'; end if;
  return new;
end $$;
create trigger on_thing_pace before insert or update on public.things for each row execute function private.on_thing_pace();

-- Из чужой вещи выросла новая: её автор узнаёт, когда результат вышел.
create function private.on_grown() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.state = 'live' and new.from_thing_id is not null and (tg_op = 'INSERT' or old.live_at is null) then
    perform private.notify((select author_id from public.things where id = new.from_thing_id), 'grown', new.author_id, new.id, jsonb_build_object('from', new.from_thing_id));
  end if;
  return new;
end $$;
create trigger on_grown after insert or update on public.things for each row execute function private.on_grown();
create index on public.things (from_thing_id) where from_thing_id is not null;

revoke all on function private.on_thing_pace(), private.on_grown() from public;
revoke all on function public.today(), public.kin(text), public.publish(uuid) from public, anon;
grant execute on function public.today(), public.kin(text), public.publish(uuid) to authenticated;
