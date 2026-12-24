-- Отклики на работы: сильное и слабое место, привязка к куску вещи, ответ автора, защита от травли толпой.
-- Владелец: направление «Отклики», src/features/responses. Таблица прежняя, replies; helped на экране звучит как «Да, реально».

-- ---------- Что выбирает автор вещи ----------

alter table public.things add column ear text check (ear in ('answer', 'read', 'share'));
alter table public.things add column hope text not null default 'any' check (hope in ('any', 'hit', 'weak'));
comment on column public.things.ear is 'answer отвечаю, read читаю молча, share просто делюсь (отклики закрыты). Пусто: автор не сказал, отклики открыты';
comment on column public.things.hope is 'Чего автор хочет: any любых, hit что зацепило, weak что слабо';
grant insert (ear, hope), update (ear, hope) on public.things to authenticated;
-- Стих в 600 знаков не помещался.
alter table public.things drop constraint things_body_check;
alter table public.things add constraint things_body_check check (char_length(body) <= 6000);

-- ---------- Отклик ----------

alter table public.replies add column tone text check (tone in ('hit', 'weak'));
alter table public.replies add column answer text check (char_length(answer) between 1 and 500);
alter table public.replies add column answered_at timestamptz;
comment on column public.replies.tone is 'hit сильное место, weak слабое. Пусто: ответ на вопрос автора';
comment on column public.replies.anchor is 'Место: {file,x,y[,r]} на картинке, {file,t[,to]} в звуке, {from,q} в тексте вещи';
comment on column public.replies.answer is 'Ответ автора вещи. Пишет только heed()';
grant insert (tone) on public.replies to authenticated;

create function private.ear_open(thing uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select coalesce((select t.ear from public.things t where t.id = thing), '') <> 'share' $$;

-- Место настоящее: файл этой вещи нужного вида, секунды внутри трека, цитата из самого текста. Лишних ключей нет.
create function private.good_place(thing uuid, a jsonb) returns boolean language plpgsql stable security definer set search_path = '' as $$
declare f record; k text; body text;
begin
  if jsonb_typeof(a) <> 'object' then return false; end if;
  if a ? 'q' then
    if a - 'q' - 'from' <> '{}' or jsonb_typeof(a -> 'q') <> 'string' or jsonb_typeof(a -> 'from') is distinct from 'number' then return false; end if;
    select t.body into body from public.things t where t.id = thing;
    return char_length(a ->> 'q') between 1 and 400 and btrim(a ->> 'q', E' \n\r\t') <> '' and strpos(body, a ->> 'q') > 0;
  end if;
  if jsonb_typeof(a -> 'file') is distinct from 'string' then return false; end if;
  select x.kind, x.seconds into f from public.thing_files x where x.thing_id = thing and x.id::text = a ->> 'file';
  if not found then return false; end if;
  for k in select jsonb_object_keys(a - 'file') loop if jsonb_typeof(a -> k) <> 'number' then return false; end if; end loop;
  if f.kind = 'image' then
    return a - 'file' - 'x' - 'y' - 'r' = '{}' and a ? 'x' and a ? 'y' and (a ->> 'x')::numeric between 0 and 1 and (a ->> 'y')::numeric between 0 and 1
      and (not a ? 'r' or (a ->> 'r')::numeric between 0.03 and 0.5);
  elsif f.kind = 'audio' then
    return a - 'file' - 't' - 'to' = '{}' and a ? 't' and (a ->> 't')::numeric between 0 and coalesce(f.seconds::numeric + 1, 86400)
      and (not a ? 'to' or ((a ->> 'to')::numeric > (a ->> 't')::numeric and (a ->> 'to')::numeric <= coalesce(f.seconds::numeric + 1, 86400)));
  end if;
  return false;
end $$;

create function private.on_echo() returns trigger language plpgsql security definer set search_path = '' as $$
declare t record;
begin
  -- Повтор из очереди: строка уже дошла. Пусть скажет «дубль», а не «слишком много».
  if exists (select 1 from public.replies r where r.id = new.id) then return new; end if;
  select x.ear, x.hope, x.body into t from public.things x where x.id = new.thing_id;
  if t.ear = 'share' then raise exception 'echo_closed'; end if;
  if new.tone = 'weak' and t.hope = 'hit' then raise exception 'echo_only_hit'; end if;
  if new.anchor is not null and not private.good_place(new.thing_id, new.anchor) then raise exception 'bad_place'; end if;
  if new.tone = 'weak' and new.anchor is null and (btrim(t.body) <> '' or exists (select 1 from public.thing_files f where f.thing_id = new.thing_id and f.kind in ('image', 'audio'))) then raise exception 'need_place'; end if;
  -- Одновременные вставки одного человека идут по очереди, иначе предел обходится параллельно.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('echo' || new.author_id::text, 0));
  if (select count(*) from public.replies r where r.author_id = new.author_id and r.created_at > now() - interval '24 hours') >= 60
    or (select count(*) from public.replies r where r.author_id = new.author_id and r.thing_id = new.thing_id and r.created_at > now() - interval '24 hours') >= 10 then raise exception 'too_many'; end if;
  return new;
end $$;
create trigger on_echo before insert on public.replies for each row execute function private.on_echo();

-- Слабое место сначала видят двое: автор вещи и тот, кто написал. Остальным его открывает автор, ответом или «да, реально».
-- «Просто делюсь» прячет от остальных и старые отклики.
create policy "отклик открывает автор" on public.replies as restrictive for select to authenticated using (
  author_id = (select auth.uid()) or private.owns_thing(thing_id) or (private.ear_open(thing_id) and (tone is distinct from 'weak' or helped or answer is not null)));

-- ---------- Автор отвечает ----------

create function public.heed(reply uuid, yes boolean, words text default '') returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); r public.replies; said text := nullif(btrim(coalesce(heed.words, ''), E' \n\r\t'), ''); fresh boolean;
begin
  select x.* into r from public.replies x join public.things t on t.id = x.thing_id where x.id = heed.reply and t.author_id = me and x.author_id <> me for update of x;
  if not found or private.is_held('reply', r.id) or private.blocked(r.author_id) then raise exception 'no_reply'; end if;
  if not private.is_member() then raise exception 'not_member'; end if;
  if char_length(said) > 500 then raise exception 'too_long'; end if;
  fresh := (coalesce(yes, false) and not r.helped) or (said is not null and said is distinct from r.answer);
  update public.replies x set helped = coalesce(yes, false), answer = said, answered_at = case when said is null then null when said is distinct from r.answer then now() else r.answered_at end where x.id = r.id;
  -- Непрочитанный повод заменяем: частое нажатие не засыпает человека.
  delete from public.notices n where n.owner_id = r.author_id and n.kind = 'echo' and n.data ->> 'reply' = r.id::text and (n.seen_at is null and (fresh or (said is null and not coalesce(yes, false))));
  if fresh then perform private.notify(r.author_id, 'echo', me, r.thing_id, jsonb_build_object('reply', r.id, 'yes', coalesce(yes, false), 'words', coalesce(said, ''))); end if;
  if said is not null and said is distinct from r.answer then perform private.scan('person', me, me, said, jsonb_build_object('title', (select p.name from public.profiles p where p.id = me), 'body', said)); end if;
end $$;

-- «Отклики помогли N раз»: одна вещь считается один раз, своя и командная не считаются, чтобы друзья не накручивали.
create function public.helped_times(person uuid) returns integer language sql stable security definer set search_path = '' as $$
  select count(distinct r.thing_id)::integer from public.replies r join public.things t on t.id = r.thing_id
  where r.author_id = person and r.helped and t.state = 'live' and not private.on_team(t.id, person) and not private.is_held('reply', r.id)
    and not private.blocked(person) and exists (select 1 from public.profiles p where p.id = person and p.status = 'member')
$$;

revoke all on function private.ear_open(uuid), private.good_place(uuid, jsonb), private.on_echo() from public, anon, authenticated;
grant execute on function private.ear_open(uuid) to authenticated;
revoke all on function public.heed(uuid, boolean, text), public.helped_times(uuid) from public, anon;
grant execute on function public.heed(uuid, boolean, text), public.helped_times(uuid) to authenticated;

-- Список только зовёт модератора, сам ничего не прячет.
insert into private.stop_words (pattern, reason) values ('(убей себя|убий себе|вбий себе|сдохни|здохни|kill yourself|\ykys\y)', 'abuse') on conflict do nothing;
