-- Мессенджер. Таблицы разговоров общие, здесь то, что добавляет личная переписка.

-- Место, о котором речь: {"file":id файла вещи,"x":0.4,"y":0.7}, {"file":id,"t":12.5} или то же с {"message":id}, если файл пришёл в разговоре.
alter table public.messages add column anchor jsonb check (anchor is null or (jsonb_typeof(anchor) = 'object' and pg_column_size(anchor) < 400));
alter table public.messages add column quote_id uuid references public.messages (id) on delete set null;
comment on column public.messages.file is '{"path","name","type","bytes","width","height","seconds"}. Оригинал лежит в хранилище talks';
grant insert (anchor, quote_id) on public.messages to authenticated;
create index on public.messages (author_id, created_at desc);
create index on public.messages (quote_id) where quote_id is not null;
create index on public.talks (created_by, created_at desc);

-- Проверка до записи. Клиенту на слово не верим: даты ставит сервер, пустых сообщений и чужих ссылок нет.
create function private.check_message() returns trigger language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if tg_op = 'INSERT' then
    if trim(new.body) = '' and new.file is null and new.ref_id is null then raise exception 'empty_message'; end if;
    if new.file is not null and (jsonb_typeof(new.file) <> 'object' or pg_column_size(new.file) > 2000) then raise exception 'bad_file'; end if;
    -- Незнакомому нельзя прислать картинку или файл, пока он не согласился разговаривать.
    if new.file is not null and exists (select 1 from public.talks where id = new.talk_id and state = 'asked') then raise exception 'ask_first'; end if;
    if new.quote_id is not null and not exists (select 1 from public.messages where id = new.quote_id and talk_id = new.talk_id) then raise exception 'bad_quote'; end if;
    if new.anchor ? 'message' and not exists (select 1 from public.messages where id::text = new.anchor ->> 'message' and talk_id = new.talk_id) then raise exception 'bad_anchor'; end if;
    if me is not null then
      if new.kind = 'thing' and new.ref_id is not null and not private.sees_thing(new.ref_id) then raise exception 'no_thing'; end if;
      if (select count(*) from (select 1 from public.messages where author_id = me and created_at > now() - interval '1 minute' limit 60) x) >= 60 then raise exception 'too_fast'; end if;
    end if;
    return new;
  end if;
  if me is null then return new; end if;
  if old.gone_at is not null then raise exception 'message_gone'; end if;
  if new.gone_at is not null then
    -- Убрать своё можно всегда, даже после блокировки. От сообщения остаётся только место.
    new.gone_at := now(); new.edited_at := old.edited_at; new.body := ''; new.file := null; new.anchor := null; new.quote_id := null; new.ref_id := null;
    return new;
  end if;
  if new.body = old.body then new.edited_at := old.edited_at; return new; end if;
  if trim(new.body) = '' and new.file is null and new.ref_id is null then raise exception 'empty_message'; end if;
  if not private.may_edit(new.talk_id) then raise exception 'forbidden'; end if;
  new.edited_at := now();
  return new;
end $$;

-- Править можно там, где разговор открыт. Иначе правкой старого сообщения доставали бы того, кто закрыл разговор или заблокировал.
create function private.may_edit(talk uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select private.is_member() and private.in_talk(talk) and exists (select 1 from public.talks t where t.id = talk and t.state = 'open'
  and (t.kind = 'circle' or not exists (select 1 from public.talk_members m where m.talk_id = talk and private.blocked(m.profile_id)))) $$;
revoke all on function private.may_edit(uuid), private.check_message() from public, anon, authenticated;
create trigger check_message before insert or update on public.messages for each row execute function private.check_message();

-- Сообщения заблокированного не видны и в общем разговоре круга.
create policy "без заблокированных" on public.messages as restrictive for select to authenticated using (author_id = (select auth.uid()) or not private.blocked(author_id));

-- Не больше десяти новых просьб о разговоре в сутки: это знакомство, а не рассылка.
create function private.check_talk() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.kind = 'direct' and new.state = 'asked' and (select count(*) from public.talks where created_by = new.created_by and kind = 'direct' and state <> 'open' and created_at > now() - interval '1 day') >= 10 then raise exception 'too_many_asks'; end if;
  return new;
end $$;
revoke all on function private.check_talk() from public, anon, authenticated;
create trigger check_talk before insert on public.talks for each row execute function private.check_talk();

-- Закрытый разговор открывает снова только тот, кто его закрыл. Иначе после отказа можно было бы просить без конца.
create or replace function public.answer_talk(talk uuid, yes boolean) returns void language plpgsql security definer set search_path = '' as $$
declare was public.talk_state; next public.talk_state; me uuid := auth.uid();
begin
  if not private.in_talk(talk) then raise exception 'no_talk'; end if;
  select state into was from public.talks where id = talk and kind = 'direct' for update;
  if was is null then raise exception 'no_talk'; end if;
  update public.talk_members set accepted = yes where talk_id = talk and profile_id = me;
  next := case when not yes then 'closed'::public.talk_state
    when not exists (select 1 from public.talk_members where talk_id = talk and not accepted) then 'open'
    when was = 'closed' then 'closed' else 'asked' end;
  update public.talks set state = next where id = talk;
  -- Об отказе не сообщаем: человек никому не должен объяснять.
  if next = 'open' and was = 'asked' then
    perform private.notify(t.created_by, 'talk_open', me, t.thing_id, jsonb_build_object('talk', t.id)) from public.talks t where t.id = talk;
  end if;
end $$;

-- Один повод на разговор, пока человек его не увидел, а не по поводу на каждое сообщение.
create function private.on_message_notice() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.notify(m.profile_id, 'message', new.author_id, null, jsonb_build_object('talk', new.talk_id))
    from public.talk_members m join public.talks t on t.id = m.talk_id
    where m.talk_id = new.talk_id and m.profile_id <> new.author_id and t.kind = 'direct' and t.state = 'open'
      and not exists (select 1 from public.notices n where n.owner_id = m.profile_id and n.kind = 'message' and n.seen_at is null and n.data ->> 'talk' = new.talk_id::text);
  return new;
end $$;
revoke all on function private.on_message_notice() from public, anon, authenticated;
create trigger on_message_notice after insert on public.messages for each row execute function private.on_message_notice();

-- Весь список разговоров одним запросом. Права те же, что у таблиц: функция выполняется от имени человека.
create function public.my_talks() returns table (id uuid, kind public.talk_kind, state public.talk_state, thing_id uuid, created_by uuid, last_at timestamptz, other_id uuid, accepted boolean, last jsonb, fresh boolean)
language sql stable set search_path = '' as $$
  select t.id, t.kind, t.state, t.thing_id, t.created_by, t.last_at, o.profile_id, me.accepted,
    case when l.id is not null then jsonb_build_object('id', l.id, 'author_id', l.author_id, 'kind', l.kind, 'body', left(l.body, 140), 'gone', l.gone_at is not null, 'at', l.created_at, 'marked', l.anchor is not null) end,
    exists (select 1 from public.messages x where x.talk_id = t.id and x.author_id <> me.profile_id and x.gone_at is null and x.created_at > coalesce(me.read_at, '-infinity'))
  from public.talk_members me
  join public.talks t on t.id = me.talk_id
  left join lateral (select m.profile_id from public.talk_members m where m.talk_id = t.id and m.profile_id <> me.profile_id limit 1) o on t.kind = 'direct'
  left join lateral (select * from public.messages m where m.talk_id = t.id order by m.created_at desc, m.id desc limit 1) l on true
  where me.profile_id = (select auth.uid()) and (t.kind = 'circle' or (o.profile_id is not null and not private.blocked(o.profile_id)))
  order by t.last_at desc
$$;
revoke all on function public.my_talks() from public, anon;
grant execute on function public.my_talks() to authenticated;
