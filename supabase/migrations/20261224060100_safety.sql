-- Безопасность: жалобы, решения модераторов, паузы, обжалование, удаление аккаунта, пометки, уведомления раз в день.
-- Владелец: направление «Безопасность и настройки».

create type public.report_reason as enum ('stolen', 'abuse', 'nude', 'intimate', 'child', 'violence', 'place', 'spam', 'ai', 'harm', 'other');

-- ---------- Таблицы ----------

-- Жалоба хранит снимок того, на что жаловались: автор может удалить, а разобраться всё равно нужно.
-- Ссылок на людей и вещи нет нарочно: жалоба переживает удаление аккаунта, до 12 месяцев.
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('thing', 'person', 'reply', 'message', 'circle', 'meet', 'beside')),
  target_id uuid not null,
  about_id uuid,
  reporter_id uuid,
  reason public.report_reason not null,
  words text not null default '' check (char_length(words) <= 1000),
  urgency smallint not null default 3 check (urgency between 1 and 3),
  snapshot jsonb not null default '{}',
  hidden boolean not null default false,
  state text not null default 'open' check (state in ('open', 'done')),
  decision_id uuid,
  created_at timestamptz not null default now()
);
comment on column public.reports.reporter_id is 'null: заметил сам фильтр слов';
comment on column public.reports.hidden is 'Спрятано сразу, до решения человека';
comment on column public.reports.urgency is '1 сейчас, 2 сегодня, 3 скоро';
create index on public.reports (state, urgency, created_at);
create index on public.reports (kind, target_id);

-- Журнал: что решили, по какому правилу и кто. Обжалование живёт в той же строке.
create table public.decisions (
  id uuid primary key default gen_random_uuid(),
  moderator_id uuid not null,
  about_id uuid,
  about_name text not null default '',
  kind text not null,
  target_id uuid not null,
  title text not null default '',
  action text not null check (action in ('keep', 'warn', 'hide', 'pause', 'close')),
  rule public.report_reason not null,
  words text not null default '' check (char_length(words) <= 1000),
  until timestamptz,
  created_at timestamptz not null default now(),
  appeal_words text check (char_length(appeal_words) <= 1000),
  appeal_at timestamptz,
  appeal_by uuid,
  appeal_yes boolean,
  appeal_reply text,
  appeal_done_at timestamptz
);
create index on public.decisions (about_id, created_at desc);

-- Что спрятано и каким было до этого.
create table public.held (
  kind text not null,
  target_id uuid not null,
  was text not null default '',
  created_at timestamptz not null default now(),
  primary key (kind, target_id)
);

-- Пауза или закрытый аккаунт (until пустой).
create table public.suspensions (
  id uuid primary key references public.profiles (id) on delete cascade,
  was public.member_status not null default 'member',
  until timestamptz,
  decision_id uuid,
  created_at timestamptz not null default now()
);

-- Пометки: художественная нагота, документальная война, тяжёлая тема.
create table public.thing_labels (
  thing_id uuid not null references public.things (id) on delete cascade,
  label text not null check (label in ('nude', 'war', 'heavy')),
  primary key (thing_id, label)
);

create table private.devices (token text primary key, owner_id uuid not null references public.profiles (id) on delete cascade, seen_at timestamptz not null default now());
create index on private.devices (owner_id);
create table private.digests (owner_id uuid primary key references public.profiles (id) on delete cascade, day date not null, sent_at timestamptz not null default now());
-- Почта закрытых аккаунтов, только отпечатком: чтобы нарушитель не вернулся через минуту.
create table private.closed_mails (hash text primary key, decision_id uuid, until timestamptz not null default now() + interval '12 months');
-- Удалённые аккаунты: чьи папки в хранилище ещё нужно дочистить.
create table private.erased (id uuid primary key, at timestamptz not null default now());
create table private.stop_words (pattern text primary key, reason public.report_reason not null);

-- ---------- Права ----------

alter table public.reports enable row level security;
alter table public.decisions enable row level security;
alter table public.held enable row level security;
alter table public.suspensions enable row level security;
alter table public.thing_labels enable row level security;
revoke all on public.reports, public.decisions, public.held, public.suspensions, public.thing_labels from anon, authenticated;
grant select on public.reports, public.decisions, public.held to authenticated;
grant select on public.thing_labels to anon, authenticated;
grant insert, delete on public.thing_labels to authenticated;
grant all on public.reports, public.decisions, public.held, public.suspensions, public.thing_labels to service_role;
grant all on all tables in schema private to service_role;

-- Жалобу на себя модератор не видит, её разбирает второй.
create policy "очередь модератора" on public.reports for select to authenticated using (private.is_moderator() and about_id is distinct from (select auth.uid()));
create policy "журнал модератора" on public.decisions for select to authenticated using (private.is_moderator() and about_id is distinct from (select auth.uid()));
create policy "спрятанное видит модератор" on public.held for select to authenticated using (private.is_moderator());
create policy "пометки видны" on public.thing_labels for select using (private.sees_thing(thing_id));
create policy "пометить своё" on public.thing_labels for insert to authenticated with check (private.owns_thing(thing_id));
create policy "снять пометку" on public.thing_labels for delete to authenticated using (private.owns_thing(thing_id));

create function private.is_held(what text, target uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.held h where h.kind = what and h.target_id = target) $$;
-- Показывать ли человека тем, кто без аккаунта.
create function private.open_to_guests(person uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select coalesce((select a.settings -> 'privacy' -> 'guests' from public.accounts a where a.id = person), 'true') <> 'false' $$;
revoke all on function private.is_held(text, uuid), private.open_to_guests(uuid) from public;
grant execute on function private.is_held(text, uuid), private.open_to_guests(uuid) to anon, authenticated, service_role;

-- Дополнительные ограничения поверх чужих политик: пропускают только то, что разрешили и там, и здесь.
create policy "спрятанный ответ" on public.replies as restrictive for select to authenticated using (author_id = (select auth.uid()) or not private.is_held('reply', id));
create policy "спрятанное сообщение" on public.messages as restrictive for select to authenticated using (author_id = (select auth.uid()) or not private.is_held('message', id));
create policy "закрыт для гостей" on public.profiles as restrictive for select to anon using (private.open_to_guests(id));
create policy "вещи закрыты для гостей" on public.things as restrictive for select to anon using (private.open_to_guests(author_id));
create policy "файлы закрыты для гостей" on public.thing_files as restrictive for select to anon using (exists (select 1 from public.things t where t.id = thing_id));

-- Файл из сообщения модератор открывает только по жалобе на него.
create policy "файл из жалобы" on storage.objects for select to authenticated using (bucket_id = 'talks' and private.is_moderator() and exists (select 1 from public.reports r where r.kind = 'message' and r.state = 'open' and r.snapshot ->> 'path' = name));

-- «Новые люди могут написать» выключено.
create function private.on_asked() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not new.accepted and exists (select 1 from public.talks t where t.id = new.talk_id and t.kind = 'direct')
    and coalesce((select a.settings -> 'privacy' -> 'talks' from public.accounts a where a.id = new.profile_id), 'true') = 'false' then
    raise exception 'talks_closed';
  end if;
  return new;
end $$;
create trigger on_asked before insert on public.talk_members for each row execute function private.on_asked();

-- ---------- Спрятать и вернуть ----------

create function private.hold(what text, target uuid) returns boolean language plpgsql security definer set search_path = '' as $$
declare st public.thing_state;
begin
  if what in ('person', 'beside') then return false; end if;
  if what = 'thing' then
    select t.state into st from public.things t where t.id = target for update;
    if st is distinct from 'live' then return false; end if;
    insert into public.held (kind, target_id, was) values (what, target, st::text) on conflict (kind, target_id) do update set was = excluded.was;
    update public.things set state = 'hidden' where id = target;
  else
    insert into public.held (kind, target_id) values (what, target) on conflict do nothing;
  end if;
  return true;
end $$;

create function private.release(what text, target uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.held h where h.kind = what and h.target_id = target;
  if not found or what <> 'thing' then return; end if;
  -- Пока автор на паузе, живых вещей у него не бывает: вернётся черновиком.
  update public.things t set state = case when exists (select 1 from public.profiles p where p.id = t.author_id and p.status = 'member') then 'live' else 'draft' end::public.thing_state
    where t.id = target and t.state = 'hidden';
end $$;

create function private.suspend(person uuid, decision uuid, till timestamptz) returns void language plpgsql security definer set search_path = '' as $$
declare st public.member_status;
begin
  select p.status into st from public.profiles p where p.id = person for update;
  if st is null then return; end if;
  insert into public.suspensions as s (id, was, until, decision_id) values (person, case when st = 'suspended' then 'member' else st end, till, decision)
    on conflict (id) do update set until = case when s.until is null or excluded.until is null then null else greatest(s.until, excluded.until) end, decision_id = excluded.decision_id;
  update public.profiles set status = 'suspended' where id = person;
  if till is null then
    insert into private.closed_mails (hash, decision_id) select encode(sha256(convert_to(lower(u.email), 'UTF8')), 'hex'), decision from auth.users u where u.id = person and u.email is not null on conflict (hash) do nothing;
  end if;
end $$;

create function private.resume(person uuid) returns void language plpgsql security definer set search_path = '' as $$
declare st public.member_status;
begin
  delete from public.suspensions s where s.id = person returning s.was into st;
  if st is null then return; end if;
  update public.profiles set status = st where id = person and status = 'suspended';
  delete from private.closed_mails where hash = (select encode(sha256(convert_to(lower(u.email), 'UTF8')), 'hex') from auth.users u where u.id = person);
end $$;

-- Закрытый аккаунт не открывается заново с той же почтой.
create function private.on_return() returns trigger language plpgsql security definer set search_path = '' as $$
declare old uuid;
begin
  select c.decision_id into old from private.closed_mails c join auth.users u on encode(sha256(convert_to(lower(u.email), 'UTF8')), 'hex') = c.hash where u.id = new.id and c.until > now();
  if found then
    insert into public.suspensions (id, was, decision_id) values (new.id, 'newcomer', old);
    update public.profiles set status = 'suspended' where id = new.id;
  end if;
  return new;
end $$;
create trigger on_return after insert on public.profiles for each row execute function private.on_return();

-- ---------- Жалоба ----------

create function private.urgency(why public.report_reason) returns smallint language sql immutable set search_path = '' as
$$ select case when why in ('child', 'intimate', 'place', 'harm') then 1 when why in ('abuse', 'violence', 'nude') then 2 else 3 end::smallint $$;

-- На что жалуются: кто автор и как это выглядело. Чужое и невидимое отсюда не достать.
create function private.report_target(what text, target uuid, extra uuid, out about uuid, out snap jsonb) language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if what = 'thing' then
    select t.author_id, jsonb_build_object('title', t.title, 'body', t.body, 'how', t.how, 'tools', t.tools,
        'files', coalesce((select jsonb_agg(jsonb_build_object('path', coalesce(f.thumb_path, f.path), 'kind', f.kind) order by f.sort) from public.thing_files f where f.thing_id = t.id), '[]'))
      into about, snap from public.things t where t.id = target and t.state = 'live' and private.sees_thing(t.id);
  elsif what = 'person' then
    select p.id, jsonb_build_object('title', p.name, 'handle', p.handle, 'body', concat_ws(' · ', nullif(p.can, ''), nullif(p.near, ''), nullif(p.focus, '')))
      into about, snap from public.profiles p where p.id = target and p.status = 'member';
  elsif what = 'reply' then
    select r.author_id, jsonb_build_object('body', r.body, 'thing', r.thing_id, 'title', t.title)
      into about, snap from public.replies r join public.things t on t.id = r.thing_id where r.id = target and private.sees_thing(r.thing_id);
  elsif what = 'message' then
    -- Вместе с сообщением модератор видит восемь предыдущих: без них травлю от шутки не отличить.
    select m.author_id, jsonb_build_object('body', m.body, 'file', m.kind, 'path', m.file ->> 'path', 'before',
        coalesce((select jsonb_agg(jsonb_build_object('by', x.author_id, 'body', x.body) order by x.created_at) from (select b.author_id, b.body, b.created_at from public.messages b where b.talk_id = m.talk_id and b.created_at < m.created_at and b.gone_at is null order by b.created_at desc limit 8) x), '[]'))
      into about, snap from public.messages m where m.id = target and private.in_talk(m.talk_id);
  elsif what in ('circle', 'meet', 'beside') then
    -- Таблицы кругов живут в своём направлении. Пока их нет, жаловаться не на что.
    if to_regprocedure('private.report_circle(text,uuid,uuid)') is not null then
      execute 'select about, snap from private.report_circle($1, $2, $3)' into about, snap using what, target, extra;
    end if;
  end if;
  if snap is null or about = me then raise exception 'no_target'; end if;
end $$;

create function public.report(kind text, target uuid, reason public.report_reason, words text default '', extra uuid default null) returns void language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare me uuid := auth.uid(); who uuid; snap jsonb; hide boolean := false; old uuid; u smallint := private.urgency(report.reason);
begin
  if me is null then raise exception 'signed_out'; end if;
  if (select count(*) from public.reports r where r.reporter_id = me and r.created_at > now() - interval '1 day') >= 30 then raise exception 'too_many'; end if;
  select t.about, t.snap into who, snap from private.report_target(report.kind, report.target, report.extra) t;
  -- Срочное прячем сразу. Кто уже трижды поднимал такую тревогу зря, тому сразу не верим; вещь, которую человек проверил и оставил, повторно сама не прячется.
  if report.reason in ('child', 'intimate', 'place') and private.is_member()
    and not exists (select 1 from public.decisions d where d.kind = report.kind and d.target_id = report.target and d.action = 'keep')
    and (select count(*) from public.reports r join public.decisions d on d.id = r.decision_id where r.reporter_id = me and r.hidden and d.action = 'keep') < 3
  then hide := private.hold(report.kind, report.target); end if;

  select r.id into old from public.reports r where r.reporter_id = me and r.kind = report.kind and r.target_id = report.target and r.state = 'open';
  if old is not null then
    update public.reports r set reason = report.reason, words = left(report.words, 1000), urgency = least(r.urgency, u), hidden = r.hidden or hide where r.id = old;
  else
    insert into public.reports (kind, target_id, about_id, reporter_id, reason, words, urgency, snapshot, hidden) values (report.kind, report.target, who, me, report.reason, left(report.words, 1000), u, snap, hide);
  end if;
  if hide then perform private.notify(who, 'held', null, null, jsonb_build_object('kind', report.kind, 'title', snap ->> 'title')); end if;
  if u = 1 then
    perform private.notify(m.id, 'urgent', null, null, jsonb_build_object('kind', report.kind, 'reason', report.reason)) from public.moderators m where m.id is distinct from who and m.id <> me;
    perform private.push(m.id, 'Термінова скарга. Подивись чергу', '/review') from public.moderators m where m.id is distinct from who and m.id <> me;
  end if;
end $$;

-- ---------- Решение ----------

create function public.decide(report uuid, action text, rule public.report_reason, words text) returns uuid language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare me uuid := auth.uid(); r public.reports; d uuid; till timestamptz; bad boolean := decide.action in ('hide', 'pause', 'close'); one uuid; was_hidden boolean;
begin
  if not private.is_moderator() then raise exception 'not_moderator'; end if;
  select * into r from public.reports x where x.id = decide.report and x.state = 'open' for update;
  if r.id is null then raise exception 'no_report'; end if;
  if r.about_id = me or r.reporter_id = me then raise exception 'other_moderator'; end if;
  if decide.action not in ('keep', 'warn', 'hide', 'pause', 'close') or (decide.action = 'hide' and r.kind in ('person', 'beside'))
    or (decide.action in ('pause', 'close') and exists (select 1 from public.moderators m where m.id = r.about_id)) then raise exception 'bad_action'; end if;
  if decide.action <> 'keep' and char_length(trim(decide.words)) = 0 then raise exception 'need_words'; end if;

  if decide.action = 'pause' then till := now() + interval '7 days'; end if;
  insert into public.decisions (moderator_id, about_id, about_name, kind, target_id, title, action, rule, words, until)
    values (me, r.about_id, coalesce((select p.name from public.profiles p where p.id = r.about_id), ''), r.kind, r.target_id, coalesce(r.snapshot ->> 'title', left(r.snapshot ->> 'body', 80), ''), decide.action, decide.rule, left(trim(decide.words), 1000), till) returning id into d;
  was_hidden := private.is_held(r.kind, r.target_id);
  if bad then perform private.hold(r.kind, r.target_id); else perform private.release(r.kind, r.target_id); end if;
  if decide.action in ('pause', 'close') then perform private.suspend(r.about_id, d, till); end if;

  if decide.action <> 'keep' or was_hidden then
    perform private.notify(r.about_id, case decide.action when 'keep' then 'kept' when 'warn' then 'warned' when 'hide' then 'removed' when 'pause' then 'paused' else 'closed' end, null, null,
      jsonb_build_object('decision', d, 'kind', r.kind, 'title', coalesce(r.snapshot ->> 'title', ''), 'rule', decide.rule, 'words', trim(decide.words), 'until', till));
  end if;
  for one in update public.reports x set state = 'done', decision_id = d where x.kind = r.kind and x.target_id = r.target_id and x.state = 'open' returning x.reporter_id loop
    perform private.notify(one, 'report_done', null, null, jsonb_build_object('acted', decide.action <> 'keep', 'removed', bad and r.kind not in ('person', 'beside'), 'kind', r.kind));
  end loop;
  return d;
end $$;

create function public.appeal(decision uuid, words text) returns void language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if char_length(trim(appeal.words)) = 0 then raise exception 'need_words'; end if;
  update public.decisions d set appeal_words = left(trim(appeal.words), 1000), appeal_at = now()
    where d.id = appeal.decision and d.about_id = auth.uid() and d.action <> 'keep' and d.appeal_at is null and d.created_at > now() - interval '30 days';
  if not found then raise exception 'no_appeal'; end if;
end $$;

-- Обжалование смотрит тот, кто не решал.
create function public.review_appeal(decision uuid, yes boolean, words text) returns void language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare me uuid := auth.uid(); d public.decisions;
begin
  if not private.is_moderator() then raise exception 'not_moderator'; end if;
  if char_length(trim(review_appeal.words)) = 0 then raise exception 'need_words'; end if;
  select * into d from public.decisions x where x.id = review_appeal.decision and x.appeal_at is not null and x.appeal_done_at is null for update;
  if d.id is null then raise exception 'no_appeal'; end if;
  if d.moderator_id = me or d.about_id = me then raise exception 'other_moderator'; end if;
  update public.decisions x set appeal_by = me, appeal_yes = yes, appeal_reply = left(trim(review_appeal.words), 1000), appeal_done_at = now() where x.id = d.id;
  if yes then
    -- Снимаем паузу, только если её поставило это решение.
    if exists (select 1 from public.suspensions s where s.id = d.about_id and s.decision_id = d.id) then perform private.resume(d.about_id); end if;
    perform private.release(d.kind, d.target_id);
  end if;
  perform private.notify(d.about_id, 'appeal_done', null, null, jsonb_build_object('decision', d.id, 'yes', yes, 'words', trim(review_appeal.words), 'title', d.title));
end $$;

-- Что со мной: пусто, если всё хорошо. Заодно снимает паузу, срок которой вышел.
create function public.my_hold() returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); s public.suspensions;
begin
  select * into s from public.suspensions x where x.id = me;
  if s.id is null then return null; end if;
  if s.until <= now() then perform private.resume(me); return null; end if;
  return (select jsonb_build_object('until', s.until, 'decision', d.id, 'rule', d.rule, 'words', d.words, 'title', d.title, 'at', s.created_at,
    'appeal', case when d.appeal_done_at is not null then 'done' when d.appeal_at is not null then 'sent' when d.about_id = me and d.created_at > now() - interval '30 days' then 'open' else 'late' end, 'reply', d.appeal_reply)
    from (select 1) one left join public.decisions d on d.id = s.decision_id);
end $$;

-- Имена заблокированных: обычным запросом их не видно, а разблокировать как-то нужно.
create function public.my_blocks() returns table (id uuid, name text, created_at timestamptz) language sql stable security definer set search_path = '' as
$$ select b.blocked_id, p.name, b.created_at from public.blocks b join public.profiles p on p.id = b.blocked_id where b.owner_id = (select auth.uid()) order by b.created_at desc $$;

-- ---------- Удаление аккаунта ----------

-- Файлы общих работ: они остаются соавтору, при удалении их не трогаем.
create function public.shared_files() returns setof text language sql stable security definer set search_path = '' as $$
  select unnest(array_remove(array[f.path, f.thumb_path], null)) from public.thing_files f join public.things t on t.id = f.thing_id
  where t.author_id = (select auth.uid()) and t.state = 'live' and exists (select 1 from public.thing_authors a join public.profiles p on p.id = a.profile_id where a.thing_id = t.id and a.ok and a.profile_id <> t.author_id and p.status = 'member')
$$;

create function public.delete_account() returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); at timestamptz;
begin
  if me is null then raise exception 'signed_out'; end if;
  -- Код из письма только что введён, значит это хозяин почты, а не тот, кто взял телефон.
  select (to_jsonb(u) ->> 'last_sign_in_at')::timestamptz into at from auth.users u where u.id = me;
  if at is null or at < now() - interval '15 minutes' then raise exception 'need_code'; end if;
  update public.things t set author_id = a.profile_id from (
      select distinct on (x.thing_id) x.thing_id, x.profile_id from public.thing_authors x join public.profiles p on p.id = x.profile_id where x.ok and p.status = 'member' and x.profile_id <> me order by x.thing_id, p.created_at) a
    where a.thing_id = t.id and t.author_id = me and t.state = 'live';
  insert into private.erased (id) values (me) on conflict do nothing;
  delete from auth.users where id = me;
end $$;

-- ---------- Фильтр слов: ничего не прячет сам, только зовёт человека ----------

create function private.scan(what text, target uuid, who uuid, body text, snap jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare why public.report_reason;
begin
  select s.reason into why from private.stop_words s where lower(body) ~ s.pattern order by private.urgency(s.reason) limit 1;
  if why is null or exists (select 1 from public.reports r where r.kind = what and r.target_id = target and r.reporter_id is null and (r.state = 'open' or r.reason = why)) then return; end if;
  insert into public.reports (kind, target_id, about_id, reason, urgency, snapshot) values (what, target, who, why, private.urgency(why), snap);
end $$;
create function private.on_words() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'things' then
    if new.state = 'live' then perform private.scan('thing', new.id, new.author_id, concat_ws(' ', new.title, new.body, new.how, new.question), jsonb_build_object('title', new.title, 'body', new.body, 'how', new.how)); end if;
  elsif tg_table_name = 'replies' then
    perform private.scan('reply', new.id, new.author_id, new.body, jsonb_build_object('body', new.body, 'thing', new.thing_id));
  elsif new.status = 'member' then
    perform private.scan('person', new.id, new.id, concat_ws(' ', new.name, new.can, new.near, new.focus), jsonb_build_object('title', new.name, 'handle', new.handle, 'body', concat_ws(' · ', new.can, new.near, new.focus)));
  end if;
  return new;
end $$;
create trigger on_words after insert or update of title, body, how, question, state on public.things for each row execute function private.on_words();
create trigger on_words after insert on public.replies for each row execute function private.on_words();
create trigger on_words after update of name, can, near, focus on public.profiles for each row execute function private.on_words();

-- Список короткий и дополняется строками в базе, без новой версии приложения.
insert into private.stop_words (pattern, reason) values
  ('(4[4-9]|5[0-2])[.,][0-9]{4,}[,; ]+(2[2-9]|3[0-9]|40)[.,][0-9]{4,}', 'place'),
  ('(позиці[їя]|позици[ия]) (зсу|всу|військ|ппо|пво)', 'place'),
  ('(куди|куда) (прилетіло|прилетело)', 'place'),
  ('(детск|дитяч)[а-яіїє]* порн|child porn|\ycsam\y', 'child'),
  ('казино|casino|1xbet|ставки на спорт|пасивний дохід|пассивный доход', 'spam'),
  ('(закладк|кладмен|мефедрон|амфетамін|амфетамин)', 'spam');

-- ---------- Уведомления: одно в день ----------

create function private.push(who uuid, words text, url text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace where n.nspname = 'net' and p.proname = 'http_post') then return; end if;
  execute 'select net.http_post(url := $1, body := $2)' using 'https://exp.host/--/api/v2/push/send'::text,
    (select jsonb_agg(jsonb_build_object('to', d.token, 'body', words, 'data', jsonb_build_object('url', url))) from private.devices d where d.owner_id = who having count(*) > 0);
end $$;

create function public.add_device(token text) returns void language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if auth.uid() is null then raise exception 'signed_out'; end if;
  if add_device.token !~ '^Expo(nent)?PushToken\[[^\]]{1,200}\]$' then raise exception 'bad_token'; end if;
  insert into private.devices (token, owner_id) values (add_device.token, auth.uid()) on conflict (token) do update set owner_id = excluded.owner_id, seen_at = now();
end $$;
create function public.drop_device(token text) returns void language sql security definer set search_path = '' as
$$ delete from private.devices d where d.token = drop_device.token and d.owner_id = auth.uid() $$;

-- Что скажет сегодняшнее уведомление. Пусто, если говорить не о чем: пустых напоминаний не шлём.
create function private.digest_words(who uuid, since timestamptz) returns text language plpgsql stable security definer set search_path = '' as $$
declare ru boolean; want jsonb; names text[]; n integer;
begin
  select a.locale = 'ru', coalesce(a.settings -> 'notify', '{}') into ru, want from public.accounts a where a.id = who;
  select count(*), array_agg(distinct p.name) filter (where p.name is not null) into n, names from public.notices x left join public.profiles p on p.id = x.from_id
    where x.owner_id = who and x.seen_at is null and x.created_at > since and coalesce(want ->> x.kind, 'true') <> 'false' and x.kind <> 'urgent';
  if n = 0 then return null; end if;
  if names is null then return case when ru then 'Есть ответ для тебя' else 'Є відповідь для тебе' end; end if;
  return case when ru then 'Сегодня для тебя: ' else 'Сьогодні для тебе: ' end || array_to_string(names[1:2], ', ')
    || case when cardinality(names) > 2 then case when ru then ' и ещё ' else ' і ще ' end || (cardinality(names) - 2) else '' end;
end $$;

create function private.digest() returns integer language plpgsql security definer set search_path = '' as $$
declare a record; here timestamp; late double precision; d date; words text; n integer := 0; last timestamptz;
begin
  for a in select c.id, c.timezone, c.notify_at from public.accounts c where coalesce(c.settings -> 'notify' ->> 'on', 'true') <> 'false' and exists (select 1 from private.devices x where x.owner_id = c.id) loop
    begin
      here := now() at time zone a.timezone;
      late := extract(epoch from here::time - a.notify_at); if late < 0 then late := late + 86400; end if;
      -- Свет пропал или сервер стоял: через час после выбранного времени уже не дёргаем, скажем завтра.
      if late >= 3600 then continue; end if;
      d := (here - make_interval(secs => late))::date;
      select g.sent_at into last from private.digests g where g.owner_id = a.id;
      if exists (select 1 from private.digests g where g.owner_id = a.id and g.day >= d) then continue; end if;
      words := private.digest_words(a.id, coalesce(last, now() - interval '7 days'));
      if words is null then continue; end if;
      insert into private.digests (owner_id, day) values (a.id, d) on conflict (owner_id) do update set day = excluded.day, sent_at = now();
      perform private.push(a.id, words, '/news'); n := n + 1;
    exception when others then raise warning 'digest %: %', a.id, sqlerrm; end;
  end loop;
  return n;
end $$;

-- Раз в сутки: снять паузы, срок которых вышел, и стереть то, что обещали не хранить дольше.
create function private.tidy() returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.resume(s.id) from public.suspensions s where s.until <= now();
  delete from public.reports r where r.state = 'done' and r.created_at < now() - interval '12 months';
  delete from public.decisions d where d.created_at < now() - interval '12 months' and not exists (select 1 from public.suspensions s where s.decision_id = d.id);
  delete from private.closed_mails c where c.until < now();
  delete from private.devices x where x.seen_at < now() - interval '60 days';
end $$;

revoke all on function private.hold(text, uuid), private.release(text, uuid), private.suspend(uuid, uuid, timestamptz), private.resume(uuid), private.report_target(text, uuid, uuid), private.scan(text, uuid, uuid, text, jsonb),
  private.push(uuid, text, text), private.digest_words(uuid, timestamptz), private.digest(), private.tidy(), private.urgency(public.report_reason) from public, anon, authenticated;
revoke all on function public.report(text, uuid, public.report_reason, text, uuid), public.decide(uuid, text, public.report_reason, text), public.appeal(uuid, text), public.review_appeal(uuid, boolean, text), public.my_hold(), public.my_blocks(), public.shared_files(), public.delete_account(), public.add_device(text), public.drop_device(text) from public, anon;
grant execute on function public.report(text, uuid, public.report_reason, text, uuid), public.decide(uuid, text, public.report_reason, text), public.appeal(uuid, text), public.review_appeal(uuid, boolean, text), public.my_hold(), public.my_blocks(), public.shared_files(), public.delete_account(), public.add_device(text), public.drop_device(text) to authenticated;

-- Расписание. В тестах этих расширений нет, в Supabase они встроены и бесплатны.
do $$ begin
  if exists (select 1 from pg_catalog.pg_available_extensions where name = 'pg_net') then create extension if not exists pg_net with schema extensions; end if;
  if exists (select 1 from pg_catalog.pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema pg_catalog;
    execute $j$select cron.schedule('digest', '*/15 * * * *', 'select private.digest()')$j$;
    execute $j$select cron.schedule('tidy', '20 3 * * *', 'select private.tidy()')$j$;
  end if;
end $$;
