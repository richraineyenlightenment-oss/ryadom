-- Общая основа. Владелец: тред «Основа». Остальные добавляют свои файлы, этот не правят.
-- Правило: у каждой таблицы включён RLS, всё, чего нет в политике, запрещено.

create type public.member_status as enum ('newcomer', 'applied', 'member', 'suspended');
create type public.thing_kind as enum ('work', 'sound', 'idea', 'meet');
create type public.thing_state as enum ('draft', 'entry', 'live', 'hidden');
create type public.thing_want as enum ('show', 'look', 'together', 'give');
create type public.world_part as enum ('color', 'font', 'tex', 'shape', 'move', 'sound');

-- ---------- Люди ----------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  handle text not null unique check (handle ~ '^[a-z0-9_]{3,24}$'),
  name text not null check (char_length(name) between 1 and 40),
  city text not null default '' check (char_length(city) <= 60),
  can text not null default '' check (char_length(can) <= 160),
  near text not null default '' check (char_length(near) <= 160),
  focus text not null default '' check (char_length(focus) <= 80),
  takes_orders boolean not null default false,
  status public.member_status not null default 'newcomer',
  created_at timestamptz not null default now()
);
comment on column public.profiles.focus is 'Чем занят сейчас';
comment on column public.profiles.status is 'Меняет только модератор: принять, приостановить';

-- Личное: видит только хозяин.
create table public.accounts (
  id uuid primary key references public.profiles (id) on delete cascade,
  locale text not null default 'uk' check (locale in ('uk', 'ru', 'en')),
  age_ok_at timestamptz,
  rules_ok_at timestamptz,
  immune boolean not null default false,
  notify_at time not null default '19:00',
  timezone text not null default 'Europe/Kyiv',
  settings jsonb not null default '{}'
);

create table public.moderators (id uuid primary key references public.profiles (id) on delete cascade);

create table public.blocks (
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner_id, blocked_id),
  check (owner_id <> blocked_id)
);
create index on public.blocks (blocked_id);

-- Дизайн автора: набор данных, а не код.
create table public.worlds (
  id uuid primary key references public.profiles (id) on delete cascade,
  a text not null default '#1f8dff' check (a ~ '^#[0-9a-f]{6}$'),
  b text not null default '#c9ff1f' check (b ~ '^#[0-9a-f]{6}$'),
  edge text not null default '#1f8dff' check (edge ~ '^#[0-9a-f]{6}$'),
  name text not null default '' check (char_length(name) <= 40),
  fx text not null default 'stamp' check (fx ~ '^[a-z_]{2,24}$'),
  font text not null default 'commissioner',
  tex text not null default 'none',
  shape smallint not null default 26 check (shape between 0 and 40),
  motif text not null default 'drop',
  move text not null default 'float',
  extra jsonb not null default '{}',
  sound_thing_id uuid,
  poster_path text,
  updated_at timestamptz not null default now()
);

-- След: кусок чужого мира, который живёт у тебя.
create table public.marks (
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  part public.world_part not null,
  from_id uuid not null references public.profiles (id) on delete cascade,
  thing_id uuid,
  created_at timestamptz not null default now(),
  primary key (owner_id, part),
  check (owner_id <> from_id)
);
create index on public.marks (from_id);

-- ---------- Вещи ----------

create table public.topics (
  id text primary key check (id ~ '^[a-z_]{2,24}$'),
  name_uk text not null,
  name_ru text not null,
  sort smallint not null default 0
);

create table public.profile_topics (
  profile_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  topic_id text not null references public.topics (id) on delete cascade,
  makes boolean not null default false,
  primary key (profile_id, topic_id)
);
comment on column public.profile_topics.makes is 'true: сам это умеет, false: просто близко';

create table public.things (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind public.thing_kind not null default 'work',
  state public.thing_state not null default 'draft',
  want public.thing_want not null default 'show',
  title text not null check (char_length(title) between 1 and 80),
  craft text not null default '' check (char_length(craft) <= 40),
  body text not null default '' check (char_length(body) <= 600),
  how text not null default '' check (char_length(how) <= 2000),
  tools text not null default '' check (char_length(tools) <= 400),
  question text not null default '' check (char_length(question) <= 200),
  from_thing_id uuid references public.things (id) on delete set null,
  poster text,
  created_at timestamptz not null default now(),
  live_at timestamptz
);
comment on column public.things.craft is 'Что это одним словом: бит, шитьё, фото';
comment on column public.things.how is 'Как появилась. Это и есть вход для новичка';
comment on column public.things.tools is 'Что сделал сам, а что инструмент, включая ИИ';
comment on column public.things.from_thing_id is 'Чью идею забрал или что продолжил';
create index on public.things (author_id, live_at desc);
create index on public.things (state, live_at desc);

alter table public.worlds add foreign key (sound_thing_id) references public.things (id) on delete set null;
alter table public.marks add foreign key (thing_id) references public.things (id) on delete set null;

create table public.thing_topics (
  thing_id uuid not null references public.things (id) on delete cascade,
  topic_id text not null references public.topics (id) on delete cascade,
  primary key (thing_id, topic_id)
);
create index on public.thing_topics (topic_id);

-- Файлы вещи: шаги пути и версии. path — ключ в хранилище things.
create table public.thing_files (
  id uuid primary key default gen_random_uuid(),
  thing_id uuid not null references public.things (id) on delete cascade,
  kind text not null default 'image' check (kind in ('image', 'audio', 'video', 'file')),
  path text not null,
  thumb_path text,
  label text not null default '' check (char_length(label) <= 60),
  sort smallint not null default 0,
  width integer,
  height integer,
  seconds real,
  bytes bigint,
  meta jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index on public.thing_files (thing_id, sort);

-- Общая работа: имена всех, кто делал. Соавтор подтверждает сам.
create table public.thing_authors (
  thing_id uuid not null references public.things (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  part text not null default '' check (char_length(part) <= 60),
  ok boolean not null default false,
  primary key (thing_id, profile_id)
);

-- Ответ словами. anchor ставит его на место: {"file":id,"t":12.5} или {"file":id,"x":0.4,"y":0.7}.
create table public.replies (
  id uuid primary key default gen_random_uuid(),
  thing_id uuid not null references public.things (id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null default '' check (char_length(body) <= 1000),
  anchor jsonb,
  drawing jsonb,
  helped boolean not null default false,
  created_at timestamptz not null default now(),
  check (body <> '' or drawing is not null)
);
comment on column public.replies.helped is 'Автор вещи отметил: помогло. Главная цифра проекта';
create index on public.replies (thing_id, created_at);

create table public.saves (
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  thing_id uuid not null references public.things (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner_id, thing_id)
);

-- ---------- Разговоры: общие для мессенджера и кругов ----------

create type public.talk_kind as enum ('direct', 'circle');
create type public.talk_state as enum ('asked', 'open', 'closed');

create table public.talks (
  id uuid primary key default gen_random_uuid(),
  kind public.talk_kind not null default 'direct',
  state public.talk_state not null default 'asked',
  thing_id uuid references public.things (id) on delete set null,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  last_at timestamptz not null default now()
);
comment on table public.talks is 'Разговор начинается с вещи и открывается, когда согласны оба';

create table public.talk_members (
  talk_id uuid not null references public.talks (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  accepted boolean not null default false,
  read_at timestamptz,
  joined_at timestamptz not null default now(),
  primary key (talk_id, profile_id)
);
create index on public.talk_members (profile_id);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  talk_id uuid not null references public.talks (id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind text not null default 'text' check (kind in ('text', 'image', 'audio', 'voice', 'file', 'thing', 'reply')),
  body text not null default '' check (char_length(body) <= 8000),
  file jsonb,
  ref_id uuid,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  gone_at timestamptz
);
create index on public.messages (talk_id, created_at desc);

-- Поводы для одного уведомления в день.
create table public.notices (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind ~ '^[a-z_]{2,40}$'),
  from_id uuid references public.profiles (id) on delete cascade,
  thing_id uuid references public.things (id) on delete cascade,
  data jsonb not null default '{}',
  created_at timestamptz not null default now(),
  seen_at timestamptz
);
create index on public.notices (owner_id, created_at desc);

-- ---------- Проверки. security definer, чтобы политики не ходили по кругу ----------

create schema private;
grant usage on schema private to anon, authenticated, service_role;

create function private.is_moderator() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.moderators where id = (select auth.uid())) $$;

create function private.is_member() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.profiles where id = (select auth.uid()) and status = 'member') $$;

create function private.blocked(other uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.blocks where (owner_id = (select auth.uid()) and blocked_id = other) or (owner_id = other and blocked_id = (select auth.uid()))) $$;

create function private.owns_thing(thing uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.things where id = thing and author_id = (select auth.uid())) $$;

create function private.sees_thing(thing uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (
  select 1 from public.things t join public.profiles p on p.id = t.author_id
  where t.id = thing and (t.author_id = (select auth.uid()) or private.is_moderator()
    or (t.state = 'live' and p.status = 'member' and not private.blocked(t.author_id)))) $$;

create function private.in_talk(talk uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.talk_members where talk_id = talk and profile_id = (select auth.uid())) $$;

-- Писать можно в открытый разговор, где никто никого не заблокировал. Пока он не открыт, пишет только тот, кто начал, и один раз.
create function private.may_write(talk uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select private.is_member() and private.in_talk(talk) and exists (
  select 1 from public.talks t where t.id = talk and (
    (t.state = 'open' and (t.kind = 'circle' or not exists (select 1 from public.talk_members m where m.talk_id = talk and private.blocked(m.profile_id))))
    or (t.state = 'asked' and t.created_by = (select auth.uid())
      and not exists (select 1 from public.messages x where x.talk_id = talk)
      and not exists (select 1 from public.talk_members m where m.talk_id = talk and private.blocked(m.profile_id))))) $$;

-- Ссылаться можно только на свой файл, иначе через чужой путь открывалось бы чужое закрытое.
create function private.own_path(path text) returns boolean language sql stable set search_path = '' as
$$ select coalesce(split_part(path, '/', 1) = (select auth.uid())::text, false) $$;

revoke all on all functions in schema private from public;
grant execute on all functions in schema private to anon, authenticated, service_role;

-- Повод для уведомления. Вызывать из своих триггеров; себе и через блокировку не приходит.
create function private.notify(owner uuid, what text, who uuid, thing uuid default null, extra jsonb default '{}') returns void
language plpgsql security definer set search_path = '' as $$
begin
  if owner is null or owner = who then return; end if;
  if exists (select 1 from public.blocks where (owner_id = owner and blocked_id = who) or (owner_id = who and blocked_id = owner)) then return; end if;
  insert into public.notices (owner_id, kind, from_id, thing_id, data) values (owner, what, who, thing, extra);
end $$;
revoke all on function private.notify(uuid, text, uuid, uuid, jsonb) from public, anon, authenticated;

-- ---------- Триггеры ----------

-- Новый вход создаёт профиль, личные настройки и мир.
create function private.on_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, handle, name) values (new.id, 'u' || substr(md5(new.id::text), 1, 12), 'Новий');
  insert into public.accounts (id) values (new.id);
  insert into public.worlds (id) values (new.id);
  return new;
end $$;
create trigger on_user after insert on auth.users for each row execute function private.on_user();

-- Вещь новичка не попадает в общий показ, пока его не приняли.
create function private.on_thing() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.state = 'live' and not exists (select 1 from public.profiles where id = new.author_id and status = 'member') then
    raise exception 'not_member' using hint = 'Сначала вход через свою вещь (state = entry)';
  end if;
  if tg_op = 'UPDATE' and old.state = 'hidden' and new.state <> 'hidden' and auth.uid() is not null and not private.is_moderator() then
    raise exception 'hidden_by_moderator';
  end if;
  if new.state = 'live' and new.live_at is null then new.live_at := now(); end if;
  return new;
end $$;
create trigger on_thing before insert or update on public.things for each row execute function private.on_thing();

create function private.on_reply() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.notify((select author_id from public.things where id = new.thing_id), 'reply', new.author_id, new.thing_id, jsonb_build_object('reply', new.id));
  return new;
end $$;
create trigger on_reply after insert on public.replies for each row execute function private.on_reply();

create function private.on_mark() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.notify(new.from_id, 'mark', new.owner_id, new.thing_id, jsonb_build_object('part', new.part));
  return new;
end $$;
create trigger on_mark after insert or update of from_id on public.marks for each row execute function private.on_mark();

create function private.on_message() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.talks set last_at = new.created_at where id = new.talk_id;
  return new;
end $$;
create trigger on_message after insert on public.messages for each row execute function private.on_message();

-- ---------- Кто что может ----------

alter table public.profiles enable row level security;
alter table public.accounts enable row level security;
alter table public.moderators enable row level security;
alter table public.blocks enable row level security;
alter table public.worlds enable row level security;
alter table public.marks enable row level security;
alter table public.topics enable row level security;
alter table public.profile_topics enable row level security;
alter table public.things enable row level security;
alter table public.thing_topics enable row level security;
alter table public.thing_files enable row level security;
alter table public.thing_authors enable row level security;
alter table public.replies enable row level security;
alter table public.saves enable row level security;
alter table public.talks enable row level security;
alter table public.talk_members enable row level security;
alter table public.messages enable row level security;
alter table public.notices enable row level security;

-- Права на столбцы: статус, даты и «помогло» нельзя подправить напрямую.
revoke all on all tables in schema public from anon, authenticated;
grant select on public.profiles, public.worlds, public.marks, public.topics, public.profile_topics, public.things, public.thing_topics, public.thing_files, public.thing_authors to anon;
grant select on all tables in schema public to authenticated;
grant update (handle, name, city, can, near, focus, takes_orders) on public.profiles to authenticated;
grant update (locale, age_ok_at, rules_ok_at, immune, notify_at, timezone, settings) on public.accounts to authenticated;
grant insert (owner_id, blocked_id), delete on public.blocks to authenticated;
grant update (a, b, edge, name, fx, font, tex, shape, motif, move, extra, sound_thing_id, poster_path, updated_at) on public.worlds to authenticated;
grant insert (owner_id, part, from_id, thing_id), update (from_id, thing_id), delete on public.marks to authenticated;
grant insert, update, delete on public.profile_topics to authenticated;
grant insert (id, author_id, kind, state, want, title, craft, body, how, tools, question, from_thing_id, poster), update (kind, state, want, title, craft, body, how, tools, question, from_thing_id, poster), delete on public.things to authenticated;
grant insert, delete on public.thing_topics to authenticated;
grant insert, update, delete on public.thing_files to authenticated;
grant insert (thing_id, profile_id, part), update (part, ok), delete on public.thing_authors to authenticated;
grant insert (id, thing_id, author_id, body, anchor, drawing), update (helped), delete on public.replies to authenticated;
grant insert (owner_id, thing_id), delete on public.saves to authenticated;
grant update (read_at) on public.talk_members to authenticated;
grant insert (id, talk_id, author_id, kind, body, file, ref_id), update (body, edited_at, gone_at) on public.messages to authenticated;
grant update (seen_at), delete on public.notices to authenticated;
grant all on all tables in schema public to service_role;

create policy "видны участники" on public.profiles for select using (id = (select auth.uid()) or (status = 'member' and not private.blocked(id)) or private.is_moderator());
create policy "правит хозяин" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "личное видит хозяин" on public.accounts for select to authenticated using (id = (select auth.uid()));
create policy "личное правит хозяин" on public.accounts for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "модератор знает о себе" on public.moderators for select to authenticated using (id = (select auth.uid()));

create policy "свои блокировки" on public.blocks for select to authenticated using (owner_id = (select auth.uid()));
create policy "заблокировать" on public.blocks for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "разблокировать" on public.blocks for delete to authenticated using (owner_id = (select auth.uid()));

create policy "миры видны с хозяином" on public.worlds for select using (exists (select 1 from public.profiles p where p.id = worlds.id));
create policy "мир правит хозяин" on public.worlds for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "следы видны с хозяином" on public.marks for select using (exists (select 1 from public.profiles p where p.id = owner_id) and exists (select 1 from public.profiles p where p.id = from_id));
create policy "взять след" on public.marks for insert to authenticated with check (owner_id = (select auth.uid()) and exists (select 1 from public.profiles p where p.id = from_id));
create policy "сменить след" on public.marks for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()) and exists (select 1 from public.profiles p where p.id = from_id));
create policy "убрать след" on public.marks for delete to authenticated using (owner_id = (select auth.uid()));

create policy "темы видны всем" on public.topics for select using (true);
create policy "темы человека" on public.profile_topics for select using (exists (select 1 from public.profiles p where p.id = profile_id));
create policy "свои темы" on public.profile_topics for all to authenticated using (profile_id = (select auth.uid())) with check (profile_id = (select auth.uid()));

create policy "вещи" on public.things for select using (author_id = (select auth.uid()) or private.is_moderator() or (state = 'live' and exists (select 1 from public.profiles p where p.id = author_id and p.status = 'member')));
create policy "положить вещь" on public.things for insert to authenticated with check (author_id = (select auth.uid()) and state <> 'hidden' and (private.is_member() or state in ('draft', 'entry')));
create policy "править вещь" on public.things for update to authenticated using (author_id = (select auth.uid())) with check (author_id = (select auth.uid()) and state <> 'hidden' and (private.is_member() or state in ('draft', 'entry')));
create policy "убрать вещь" on public.things for delete to authenticated using (author_id = (select auth.uid()));

create policy "темы вещи" on public.thing_topics for select using (private.sees_thing(thing_id));
create policy "свои темы вещи" on public.thing_topics for insert to authenticated with check (private.owns_thing(thing_id));
create policy "убрать тему вещи" on public.thing_topics for delete to authenticated using (private.owns_thing(thing_id));

create policy "файлы вещи" on public.thing_files for select using (private.sees_thing(thing_id));
create policy "свои файлы вещи" on public.thing_files for all to authenticated using (private.owns_thing(thing_id)) with check (private.owns_thing(thing_id) and private.own_path(path) and (thumb_path is null or private.own_path(thumb_path)));

create policy "соавторы видны" on public.thing_authors for select using (private.sees_thing(thing_id));
create policy "позвать соавтора" on public.thing_authors for insert to authenticated with check (private.owns_thing(thing_id) and not private.blocked(profile_id));
create policy "подтвердить соавторство" on public.thing_authors for update to authenticated using (profile_id = (select auth.uid())) with check (profile_id = (select auth.uid()));
create policy "убрать соавтора" on public.thing_authors for delete to authenticated using (profile_id = (select auth.uid()) or private.owns_thing(thing_id));

create policy "ответы" on public.replies for select to authenticated using (author_id = (select auth.uid()) or (private.sees_thing(thing_id) and not private.blocked(author_id)));
create policy "ответить" on public.replies for insert to authenticated with check (author_id = (select auth.uid()) and private.is_member() and private.sees_thing(thing_id));
create policy "отметить, что помогло" on public.replies for update to authenticated using (private.owns_thing(thing_id)) with check (private.owns_thing(thing_id));
create policy "убрать ответ" on public.replies for delete to authenticated using (author_id = (select auth.uid()) or private.owns_thing(thing_id));

create policy "сохранённое" on public.saves for select to authenticated using (owner_id = (select auth.uid()));
create policy "сохранить" on public.saves for insert to authenticated with check (owner_id = (select auth.uid()) and private.sees_thing(thing_id));
create policy "убрать из сохранённого" on public.saves for delete to authenticated using (owner_id = (select auth.uid()));

create policy "свои разговоры" on public.talks for select to authenticated using (private.in_talk(id));
create policy "кто в разговоре" on public.talk_members for select to authenticated using (private.in_talk(talk_id));
create policy "прочитал" on public.talk_members for update to authenticated using (profile_id = (select auth.uid())) with check (profile_id = (select auth.uid()));
create policy "сообщения" on public.messages for select to authenticated using (private.in_talk(talk_id));
create policy "написать" on public.messages for insert to authenticated with check (author_id = (select auth.uid()) and private.may_write(talk_id) and (file is null or private.own_path(file ->> 'path')));
create policy "поправить своё" on public.messages for update to authenticated using (author_id = (select auth.uid())) with check (author_id = (select auth.uid()));

create policy "свои поводы" on public.notices for select to authenticated using (owner_id = (select auth.uid()));
create policy "увидел повод" on public.notices for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "убрать повод" on public.notices for delete to authenticated using (owner_id = (select auth.uid()));

-- ---------- Действия, которым мало одной строки ----------

-- Начать разговор вокруг вещи. Возвращает уже существующий, если он есть.
create function public.start_talk(thing uuid, first text default '') returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); other uuid; found uuid;
begin
  if not private.is_member() then raise exception 'not_member'; end if;
  select author_id into other from public.things where id = thing and state = 'live';
  if other is null or other = me or not private.sees_thing(thing) then raise exception 'no_thing'; end if;
  perform pg_advisory_xact_lock(hashtextextended(least(me, other)::text || greatest(me, other)::text, 0));
  select t.id into found from public.talks t
    join public.talk_members a on a.talk_id = t.id and a.profile_id = me
    join public.talk_members b on b.talk_id = t.id and b.profile_id = other
    where t.kind = 'direct' order by t.created_at limit 1;
  if found is not null then return found; end if;
  insert into public.talks (thing_id, created_by) values (thing, me) returning id into found;
  insert into public.talk_members (talk_id, profile_id, accepted) values (found, me, true), (found, other, false);
  if first <> '' then insert into public.messages (talk_id, author_id, body) values (found, me, first); end if;
  perform private.notify(other, 'talk', me, thing, jsonb_build_object('talk', found));
  return found;
end $$;

-- Согласиться или закрыть. Разговор открыт, когда согласны оба.
create function public.answer_talk(talk uuid, yes boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.in_talk(talk) then raise exception 'no_talk'; end if;
  if not exists (select 1 from public.talks where id = talk and kind = 'direct') then raise exception 'no_talk'; end if;
  update public.talk_members set accepted = yes where talk_id = talk and profile_id = auth.uid();
  update public.talks set state = case when not yes then 'closed'::public.talk_state
    when not exists (select 1 from public.talk_members where talk_id = talk and not accepted) then 'open' else 'asked' end where id = talk;
end $$;

-- Люди, с которыми уже говорил. Нужны ленте.
create function public.known_people() returns setof uuid language sql stable security definer set search_path = '' as $$
  select distinct b.profile_id from public.talks t
    join public.talk_members a on a.talk_id = t.id and a.profile_id = (select auth.uid())
    join public.talk_members b on b.talk_id = t.id and b.profile_id <> (select auth.uid())
  where t.kind = 'direct' and t.state = 'open' and not private.blocked(b.profile_id)
$$;

-- Три ступени человека: looking (ещё не начал: без аккаунта или без принятой вещи), first (первые вещи), maker (делает постоянно).
create function public.standing(person uuid) returns text language sql stable security definer set search_path = '' as $$
  select case when not exists (select 1 from public.profiles where id = person and status = 'member') then 'looking'
    when (select count(*) from public.things where author_id = person and state = 'live') < 3 then 'first' else 'maker' end
$$;

-- Принести вещь на вход.
create function public.apply_with(thing uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.owns_thing(thing) then raise exception 'no_thing'; end if;
  if exists (select 1 from public.things where id = thing and char_length(trim(how)) < 10) then raise exception 'tell_how'; end if;
  if not exists (select 1 from public.accounts where id = auth.uid() and age_ok_at is not null and rules_ok_at is not null) then raise exception 'need_consent'; end if;
  update public.things set state = 'entry' where id = thing and state = 'draft';
  update public.profiles set status = 'applied' where id = auth.uid() and status = 'newcomer';
end $$;

-- Ответ модератора. yes: участник, вещь выходит. no: вопрос вместо отказа.
create function public.review_entry(person uuid, yes boolean, words text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_moderator() then raise exception 'not_moderator'; end if;
  if char_length(trim(words)) = 0 then raise exception 'need_words'; end if;
  if not exists (select 1 from public.profiles where id = person and status = 'applied') then raise exception 'not_applied'; end if;
  if yes then
    update public.profiles set status = 'member' where id = person;
    update public.things set state = 'live' where author_id = person and state = 'entry';
  else
    update public.profiles set status = 'newcomer' where id = person;
    update public.things set state = 'draft' where author_id = person and state = 'entry';
  end if;
  insert into public.notices (owner_id, kind, from_id, data) values (person, case when yes then 'welcome' else 'tell_more' end, auth.uid(), jsonb_build_object('words', words));
end $$;

revoke all on function public.start_talk(uuid, text), public.answer_talk(uuid, boolean), public.known_people(), public.apply_with(uuid), public.review_entry(uuid, boolean, text) from public, anon;
grant execute on function public.start_talk(uuid, text), public.answer_talk(uuid, boolean), public.known_people(), public.apply_with(uuid), public.review_entry(uuid, boolean, text) to authenticated;

-- ---------- Хранилище. Путь всегда начинается с id хозяина ----------

insert into storage.buckets (id, name, public, file_size_limit) values
  ('things', 'things', false, 52428800), ('talks', 'talks', false, 52428800), ('worlds', 'worlds', true, 5242880);

create policy "класть в свою папку" on storage.objects for insert to authenticated with check (bucket_id in ('things', 'talks', 'worlds') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "менять своё" on storage.objects for update to authenticated using ((storage.foldername(name))[1] = (select auth.uid())::text) with check (bucket_id in ('things', 'talks', 'worlds') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "удалять своё" on storage.objects for delete to authenticated using ((storage.foldername(name))[1] = (select auth.uid())::text);
create policy "видеть файлы" on storage.objects for select using (
  (storage.foldername(name))[1] = (select auth.uid())::text or bucket_id = 'worlds'
  or (bucket_id = 'things' and exists (select 1 from public.thing_files f where name in (f.path, f.thumb_path)))
  or (bucket_id = 'talks' and exists (select 1 from public.messages m where m.file ->> 'path' = name)));

-- ---------- Живые обновления ----------

alter publication supabase_realtime add table public.messages, public.talks, public.talk_members, public.replies, public.notices;

insert into public.topics (id, name_uk, name_ru, sort) values
  ('seam', 'Роблять руками', 'Делают руками', 1), ('alive', 'Природа', 'Природа', 2), ('quiet', 'Кіно', 'Кино', 3),
  ('hum', 'Звук', 'Звук', 4), ('play', 'Ігри', 'Игры', 5);
