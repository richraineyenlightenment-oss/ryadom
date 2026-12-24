-- Изнанка: путь вещи по шагам. Владелец: направление «Титры и изнанка».
-- Отдельно от thing_files: там звук это версия трека, а фото это вид самой вещи.

create table public.thing_steps (
  id uuid primary key default gen_random_uuid(),
  thing_id uuid not null references public.things (id) on delete cascade,
  by_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  sort integer not null default 0,
  kind text not null default 'text' check (kind in ('text', 'image', 'audio', 'video')),
  body text not null default '' check (char_length(body) <= 600),
  path text,
  thumb_path text,
  width integer,
  height integer,
  seconds real,
  bytes bigint,
  meta jsonb not null default '{}',
  created_at timestamptz not null default now(),
  check (case when kind = 'text' then path is null and body <> '' else path is not null end)
);
create index on public.thing_steps (thing_id, sort);
create index on public.thing_steps (by_id);
create index on public.thing_steps (path);
create index on public.thing_steps (thumb_path);

create function private.sees_step(step uuid, thing uuid, by_who uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select private.sees_thing(thing) and (by_who = (select auth.uid()) or private.is_moderator() or (
    not private.is_held('step', step) and not private.blocked(by_who)
    and exists (select 1 from public.profiles p where p.id = by_who and p.status = 'member')
    and ((select auth.uid()) is not null or private.open_to_guests(by_who))))
$$;
-- Добавлять шаги может автор и те, кто подтвердил подпись.
create function private.my_team(thing uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select private.is_member() and private.sees_thing(thing) and private.on_team(thing, (select auth.uid())) $$;
revoke all on function private.sees_step(uuid, uuid, uuid), private.my_team(uuid) from public;
grant execute on function private.sees_step(uuid, uuid, uuid) to anon, authenticated, service_role;
grant execute on function private.my_team(uuid) to authenticated, service_role;

alter table public.thing_steps enable row level security;
revoke all on public.thing_steps from anon, authenticated;
grant select on public.thing_steps to anon, authenticated;
grant insert (id, thing_id, by_id, sort, kind, body, path, thumb_path, width, height, seconds, bytes, meta), update (body), delete on public.thing_steps to authenticated;
grant all on public.thing_steps to service_role;
create policy "шаги" on public.thing_steps for select using (private.sees_step(id, thing_id, by_id));
create policy "шаги закрыты для гостей" on public.thing_steps as restrictive for select to anon using (exists (select 1 from public.things t where t.id = thing_id));
create policy "добавить шаг" on public.thing_steps for insert to authenticated with check (by_id = (select auth.uid()) and private.my_team(thing_id) and (path is null or private.own_path(path)) and (thumb_path is null or private.own_path(thumb_path)));
create policy "поправить свой шаг" on public.thing_steps for update to authenticated using (by_id = (select auth.uid())) with check (by_id = (select auth.uid()));
create policy "убрать шаг" on public.thing_steps for delete to authenticated using (by_id = (select auth.uid()) or private.owns_thing(thing_id));
-- Файл видно ровно тем, кому видно сам шаг.
create policy "файлы шагов" on storage.objects for select using (bucket_id = 'things' and exists (select 1 from public.thing_steps s where name in (s.path, s.thumb_path)));

-- Место в конце пути ставит сервер: двое добавляют сразу, и никто никого не затирает.
create function private.on_step() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('steps' || new.thing_id::text, 0));
  if (select count(*) from public.thing_steps s where s.thing_id = new.thing_id) >= 30 then raise exception 'path_full'; end if;
  new.sort := coalesce((select max(s.sort) from public.thing_steps s where s.thing_id = new.thing_id), 0) + 1;
  return new;
end $$;
create trigger on_step before insert on public.thing_steps for each row execute function private.on_step();

create function private.on_step_words() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.scan('step', new.id, new.by_id, new.body, jsonb_build_object('body', new.body, 'thing', new.thing_id));
  return new;
end $$;
create trigger on_step_words after insert or update of body on public.thing_steps for each row execute function private.on_step_words();

-- Порядок меняет автор вещи: весь список сразу.
create function public.order_steps(thing uuid, steps uuid[]) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.owns_thing(order_steps.thing) then raise exception 'forbidden'; end if;
  update public.thing_steps s set sort = x.n from unnest(order_steps.steps) with ordinality as x (id, n) where s.id = x.id and s.thing_id = order_steps.thing;
end $$;
revoke all on function public.order_steps(uuid, uuid[]) from public, anon;
grant execute on function public.order_steps(uuid, uuid[]) to authenticated;
revoke all on function private.on_step(), private.on_step_words() from public;

-- ---------- Уход из подписи и из приложения ----------

create function private.on_author_gone_steps() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not private.on_team(old.thing_id, old.profile_id) then delete from public.thing_steps where thing_id = old.thing_id and by_id = old.profile_id; end if;
  return old;
end $$;
revoke all on function private.on_author_gone_steps() from public;
create trigger on_author_gone_steps after delete on public.thing_authors for each row execute function private.on_author_gone_steps();

-- Вещь осталась соавтору, значит и путь остаётся целым, как остаются её файлы.
create or replace function private.on_heir() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.author_id is distinct from old.author_id then
    delete from public.thing_authors where thing_id = new.id and profile_id = new.author_id;
    update public.thing_steps set by_id = new.author_id where thing_id = new.id and by_id = old.author_id;
  end if;
  return new;
end $$;
create or replace function public.shared_files() returns setof text language sql stable security definer set search_path = '' as $$
  with kept as (
    select t.id from public.things t where t.author_id = (select auth.uid()) and t.state = 'live'
      and exists (select 1 from public.thing_authors a join public.profiles p on p.id = a.profile_id where a.thing_id = t.id and a.ok and a.profile_id <> t.author_id and p.status = 'member')
  )
  select unnest(array_remove(array[f.path, f.thumb_path], null)) from public.thing_files f where f.thing_id in (select id from kept)
  union all
  select unnest(array_remove(array[s.path, s.thumb_path], null)) from public.thing_steps s where s.thing_id in (select id from kept) and s.by_id = (select auth.uid())
$$;

-- ---------- Жалобы ----------

alter function private.report_target(text, uuid, uuid) rename to report_target_before_steps;
create function private.report_target(what text, target uuid, extra uuid, out about uuid, out snap jsonb) language plpgsql stable security definer set search_path = '' as $$
begin
  if what = 'step' then
    select s.by_id, jsonb_build_object('title', t.title, 'body', s.body, 'thing', s.thing_id,
        'files', case when s.path is null then '[]'::jsonb else jsonb_build_array(jsonb_build_object('path', coalesce(s.thumb_path, s.path), 'kind', s.kind)) end) into about, snap
      from public.thing_steps s join public.things t on t.id = s.thing_id where s.id = target and private.sees_step(s.id, s.thing_id, s.by_id);
    if snap is null or about = auth.uid() then raise exception 'no_target'; end if;
  else
    select b.about, b.snap into about, snap from private.report_target_before_steps(what, target, extra) b;
  end if;
end $$;
revoke all on function private.report_target(text, uuid, uuid) from public, anon, authenticated;
