-- Лента без конца, «Зацепило», оценка людьми и повторы. Владелец: направление «Лента».
-- Оценивают только люди. Считается доля: скольких зацепило из тех, кому вещь принесла лента. Цифру видит только команда вещи.

-- ---------- Метка вещи ----------

-- Писать её с телефона нельзя: права на вещи выданы по столбцам, этого среди них нет.
alter table public.things add column stage text not null default 'new' check (stage in ('new', 'rising', 'praised', 'plain'));
comment on column public.things.stage is 'Метка ленты: новое, набирает, признано. plain: без метки, показывать нечего';

-- ---------- Таблицы ----------

alter table public.feed_picks drop constraint feed_picks_why_check;
alter table public.feed_picks add constraint feed_picks_why_check check (why in ('follow', 'known', 'mark', 'wrote', 'kept', 'topic', 'asks', 'first', 'far', 'new', 'rising', 'praised', 'again'));
alter table public.feed_picks alter column place type integer;
alter table public.feed_picks add column cup text check (cup in ('fans', 'strangers')), add column counted boolean not null default false;
comment on column public.feed_picks.cup is 'Чей это голос в оценке вещи: подписчика или незнакомого. Пусто: друг или команда, в счёт не идёт';
comment on column public.feed_picks.counted is 'Человек долистал до вещи. Недолистанное вернётся как новое';
update public.feed_picks set counted = true, current = false;
create index on public.feed_picks (owner_id, place);

-- Сколько показов этого человека уже посчитано за сутки: чтобы никто не утопил чужую долю пустым листанием.
alter table public.feed_tastes add column counted integer not null default 0;

create table public.feed_hooks (
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  thing_id uuid not null references public.things (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner_id, thing_id)
);
create index on public.feed_hooks (thing_id);

-- Корень: одна и та же вещь одного автора, сколько бы раз её ни выложили. Счёт ведётся по корню и переживает удаление вещи.
create table public.feed_roots (
  thing_id uuid primary key references public.things (id) on delete cascade,
  root uuid not null
);
create index on public.feed_roots (root);
create table public.feed_scores (
  root uuid primary key,
  author_id uuid not null references public.profiles (id) on delete cascade,
  stage text not null default 'new' check (stage in ('new', 'rising', 'praised', 'plain')),
  novice boolean not null default true,
  fans_seen integer not null default 0, fans_hooked integer not null default 0,
  new_seen integer not null default 0, new_hooked integer not null default 0
);
-- Отпечатки главного файла вещи: картинки, звука, видео или текста.
create table public.feed_prints (
  root uuid not null references public.feed_scores (root) on delete cascade,
  kind text not null check (kind in ('image', 'audio', 'bytes', 'text')),
  print text not null check (char_length(print) <= 400),
  seconds real,
  primary key (root, kind, print)
);
create index on public.feed_prints (kind, print);
-- Обычная доля: отдельно для новичков и опытных, для подписчиков и незнакомых.
create table private.feed_rates (novice boolean, cup text, rate real not null, at timestamptz not null default '-infinity', primary key (novice, cup));
insert into private.feed_rates (novice, cup, rate) values (true, 'fans', 0.3), (false, 'fans', 0.3), (true, 'strangers', 0.15), (false, 'strangers', 0.15);

alter table public.feed_hooks enable row level security;
alter table public.feed_roots enable row level security;
alter table public.feed_scores enable row level security;
alter table public.feed_prints enable row level security;
alter table private.feed_rates enable row level security;
revoke all on public.feed_hooks, public.feed_roots, public.feed_scores, public.feed_prints from anon, authenticated;
revoke all on private.feed_rates from public, anon, authenticated;
grant select on public.feed_hooks to authenticated;
grant all on public.feed_hooks, public.feed_roots, public.feed_scores, public.feed_prints to service_role;
create policy "своё зацепило" on public.feed_hooks for select to authenticated using (owner_id = (select auth.uid()));

-- ---------- Повторы ----------

create function private.same_print(kind text, a text, a_seconds real, b text, b_seconds real, near integer) returns boolean language plpgsql immutable set search_path = '' as $$
begin
  if a = b and (kind <> 'audio' or abs(a_seconds - b_seconds) <= 0.3) then return true; end if;
  if kind = 'image' then return bit_count(('x' || a)::bit(64) # ('x' || b)::bit(64)) <= near; end if;
  if kind = 'audio' then return abs(a_seconds - b_seconds) <= 0.3 and (select count(*) > 0 and count(*) = count(x.v) and count(*) = count(y.v) and avg(abs(x.v::numeric - y.v::numeric)) <= near / 2.5
    from unnest(string_to_array(a, ',')) with ordinality x (v, n) full join unnest(string_to_array(b, ',')) with ordinality y (v, n) on y.n = x.n); end if;
  return false;
end $$;

-- Отпечаток главного файла: звук важнее картинки, картинка важнее слов. Пусто: сравнивать нечего.
create function private.print_of(thing uuid) returns table (kind text, print text, seconds real) language plpgsql stable security definer set search_path = '' as $$
declare f public.thing_files; words text;
begin
  select * into f from public.thing_files x where x.thing_id = thing order by (x.kind = 'audio') desc, (x.kind = 'image') desc, x.sort, x.id limit 1;
  if f.id is null then
    select lower(regexp_replace(t.body, '[^[:alnum:]]', '', 'g')) into words from public.things t where t.id = thing;
    if char_length(words) >= 40 then return query select 'text', md5(words), null::real; end if;
  elsif f.kind = 'image' then
    -- На почти пустой картинке отпечаток ничего не значит.
    if f.meta ->> 'print' ~ '^[0-9a-f]{16}$' and bit_count(('x' || (f.meta ->> 'print'))::bit(64)) between 8 and 56 then return query select 'image', f.meta ->> 'print', null::real; end if;
  elsif f.kind = 'audio' then
    if f.seconds is not null and jsonb_typeof(f.meta -> 'wave') = 'array' and jsonb_array_length(f.meta -> 'wave') between 8 and 100
      and not exists (select 1 from jsonb_array_elements_text(f.meta -> 'wave') w where w !~ '^[0-9]{1,3}$') then
      return query select 'audio', (select string_agg(w.v, ',' order by w.n) from jsonb_array_elements_text(f.meta -> 'wave') with ordinality w (v, n)), f.seconds; end if;
  elsif f.bytes >= 50000 then return query select 'bytes', f.kind || ':' || f.bytes, null::real; end if;
end $$;

-- Найти корень вещи. Повтор у того же автора продолжает прежний счёт, копия у другого зовёт модератора, но сама не прячется.
create function private.link_root(thing uuid) returns void language plpgsql security definer set search_path = '' as $$
declare t public.things; p record; found_root uuid; other record;
begin
  select * into t from public.things x where x.id = thing and x.state = 'live'; if t.id is null then return; end if;
  perform pg_advisory_xact_lock(hashtextextended(t.author_id::text, 2));
  select * into p from private.print_of(thing);
  if p.kind is not null then
    select f.root into found_root from public.feed_prints f join public.feed_scores s on s.root = f.root
      where s.author_id = t.author_id and f.kind = p.kind and private.same_print(p.kind, f.print, f.seconds, p.print, p.seconds, 5)
      order by (f.root = (select r.root from public.feed_roots r where r.thing_id = thing)) desc nulls last, f.root limit 1;
  end if;
  found_root := coalesce(found_root, (select r.root from public.feed_roots r where r.thing_id = thing), thing);
  insert into public.feed_scores (root, author_id) values (found_root, t.author_id) on conflict do nothing;
  insert into public.feed_roots (thing_id, root) values (thing, found_root) on conflict (thing_id) do update set root = excluded.root;
  update public.things x set stage = s.stage from public.feed_scores s where x.id = thing and s.root = found_root and x.stage <> s.stage;
  if p.kind is null then return; end if;
  insert into public.feed_prints (root, kind, print, seconds) values (found_root, p.kind, p.print, p.seconds) on conflict do nothing;
  select o.id, o.title into other from public.feed_prints f join public.feed_roots r on r.root = f.root join public.things o on o.id = r.thing_id
    where o.author_id <> t.author_id and o.state = 'live' and o.live_at < t.live_at and f.kind = p.kind and private.same_print(p.kind, f.print, f.seconds, p.print, p.seconds, 2)
      and t.from_thing_id is distinct from o.id and not private.on_team(o.id, t.author_id) and not private.on_team(thing, o.author_id)
    order by o.live_at limit 1;
  if other.id is not null and not exists (select 1 from public.reports r where r.kind = 'thing' and r.target_id = thing and r.reporter_id is null and r.reason = 'stolen') then
    insert into public.reports (kind, target_id, about_id, reason, urgency, snapshot) values ('thing', thing, t.author_id, 'stolen', private.urgency('stolen'), jsonb_build_object('title', t.title, 'body', t.body, 'how', t.how, 'same_as', other.id, 'same_title', other.title));
  end if;
end $$;

create function private.on_feed_thing() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.state = 'live' and (tg_op = 'INSERT' or old.state <> 'live' or old.body <> new.body) then perform private.link_root(new.id); end if;
  return new;
end $$;
create trigger on_feed_thing after insert or update of state, body on public.things for each row execute function private.on_feed_thing();
create function private.on_feed_file() returns trigger language plpgsql security definer set search_path = '' as $$
begin perform private.link_root(new.thing_id); return new; end $$;
create trigger on_feed_file after insert or update of path, meta, sort, seconds on public.thing_files for each row execute function private.on_feed_file();
-- Вещь перешла к соавтору: счёт идёт вместе с ней.
create function private.on_feed_heir() returns trigger language plpgsql security definer set search_path = '' as $$
begin update public.feed_scores s set author_id = new.author_id from public.feed_roots r where r.thing_id = new.id and s.root = r.root; return new; end $$;
create trigger on_feed_heir after update of author_id on public.things for each row when (old.author_id is distinct from new.author_id) execute function private.on_feed_heir();

insert into public.feed_scores (root, author_id) select id, author_id from public.things where state = 'live';
insert into public.feed_roots (thing_id, root) select id, id from public.things where state = 'live';

-- ---------- Оценка ----------

-- Обычная доля вещи. Каждая вещь весит одинаково, иначе её задавал бы автор с самой большой аудиторией.
create function private.feed_rates_now() returns void language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from private.feed_rates r where r.at < now() - interval '10 minutes' order by r.novice, r.cup for update skip locked;
  if not found then return; end if;
  update private.feed_rates r set at = now(), rate = least(0.8, greatest(0.02, (coalesce(x.total, 0) + 20 * (case r.cup when 'fans' then 0.3 else 0.15 end)) / (coalesce(x.n, 0) + 20)))
  from private.feed_rates k left join (
    select s.novice, c.cup, count(*) as n, sum(c.hooked::real / c.seen) as total from public.feed_scores s
      cross join lateral (values ('fans', s.fans_seen, s.fans_hooked), ('strangers', s.new_seen, s.new_hooked)) c (cup, seen, hooked) where c.seen >= 20 group by 1, 2
  ) x on x.novice = k.novice and x.cup = k.cup where r.novice = k.novice and r.cup = k.cup;
end $$;

-- Две чаши: подписчики и незнакомые. Каждая сравнивается с обычной для такой же чаши, потом поровну.
create function private.restage(what uuid) returns void language plpgsql security definer set search_path = '' as $$
declare s public.feed_scores; k record; n integer := 0; seen integer := 0; lift real := 0; spread real := 0; level text; person uuid;
begin
  select * into s from public.feed_scores where root = what for update; if s.root is null then return; end if;
  -- Новички сравниваются с новичками. У общей вещи смотрим на самого опытного в команде.
  select coalesce(max(w.n), 0) < 3 into s.novice from (
    select (select count(*) from public.things o where o.author_id = m.who and o.state = 'live') as n from (
      select s.author_id as who union select a.profile_id from public.feed_roots r join public.thing_authors a on a.thing_id = r.thing_id and a.ok where r.root = what) m) w;
  for k in select r.rate as m, c.seen, c.hooked from private.feed_rates r join (values ('fans', s.fans_seen, s.fans_hooked), ('strangers', s.new_seen, s.new_hooked)) c (cup, seen, hooked) on c.cup = r.cup where r.novice = s.novice and c.seen >= 20 loop
    n := n + 1; seen := seen + k.seen;
    lift := lift + ((k.hooked + 10 * k.m) / (k.seen + 10) - k.m) / (1 - k.m); -- десять условных обычных показов гасят везение первых
    spread := spread + k.m * (1 - k.m) / (k.seen + 10) / (1 - k.m) ^ 2;
  end loop;
  if n > 0 then lift := lift / n; spread := sqrt(spread) / n; end if;
  level := case
    when s.stage = 'praised' then 'praised' -- признание не отбирают
    when n = 0 or (s.new_seen < 20 and s.fans_seen < 60) then 'new'
    when seen >= 60 and lift >= greatest(0.2, 3 * spread) then 'praised'
    when lift >= greatest(0.1, 1.8 * spread) then 'rising'
    else 'plain' end;
  update public.feed_scores set stage = level, novice = s.novice where root = what;
  if level = s.stage then return; end if;
  update public.things t set stage = level from public.feed_roots r where r.root = what and t.id = r.thing_id;
  if level in ('rising', 'praised') then
    select r.thing_id into person from public.feed_roots r join public.things t on t.id = r.thing_id where r.root = what and t.state = 'live' order by t.live_at desc limit 1;
    if person is not null and not exists (select 1 from public.notices x join public.feed_roots r on r.thing_id = x.thing_id where r.root = what and x.kind = 'stage' and x.data ->> 'stage' = level) then
      perform private.notify(s.author_id, 'stage', null, person, jsonb_build_object('stage', level)); end if;
  end if;
end $$;

-- Посчитать показы, до которых человек долистал. Не больше 400 за сутки от одного человека.
create function private.count_shows(me uuid, upto integer) returns void language plpgsql security definer set search_path = '' as $$
declare room integer; ids uuid[]; r uuid; today date := (now() at time zone 'utc')::date;
begin
  update public.feed_tastes set day = today, counted = 0 where owner_id = me and day is distinct from today;
  select 400 - counted into room from public.feed_tastes where owner_id = me;
  with done as (update public.feed_picks set counted = true where owner_id = me and current and not counted and place <= upto returning thing_id, cup, place),
    fair as (select d.*, row_number() over (order by d.place) as n from done d where d.cup is not null),
    sums as (select r.root, count(*) filter (where f.cup = 'fans') as fans, count(*) filter (where f.cup = 'strangers') as others from fair f join public.feed_roots r on r.thing_id = f.thing_id where f.n <= room group by r.root),
    held as (select s.root, x.fans, x.others from public.feed_scores s join sums x on x.root = s.root order by s.root for update of s),
    put as (update public.feed_scores s set fans_seen = s.fans_seen + h.fans, new_seen = s.new_seen + h.others from held h where s.root = h.root returning s.root),
    spent as (update public.feed_tastes set counted = counted + (select count(*) from fair) where owner_id = me)
  select array_agg(p.root order by p.root) into ids from put p;
  foreach r in array coalesce(ids, '{}') loop perform private.restage(r); end loop;
end $$;

-- «Зацепило»: одно нажатие, второе снимает. Минуса нет. Возвращает, стоит ли отметка теперь.
create function public.hook(thing uuid) returns boolean language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); base uuid; bowl text; step integer; at_place integer;
begin
  if not private.is_member() then raise exception 'not_member'; end if;
  if not private.sees_thing(thing) or not exists (select 1 from public.things t where t.id = thing and t.state = 'live') then raise exception 'no_thing'; end if;
  if private.on_team(thing, me) then raise exception 'own_thing'; end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text, 3));
  select r.root into base from public.feed_roots r where r.thing_id = thing;
  delete from public.feed_hooks h where h.owner_id = me and h.thing_id = thing; step := case when found then -1 else 1 end;
  if step = 1 then
    if (select count(*) from public.feed_hooks h where h.owner_id = me and h.created_at > now() - interval '1 day') >= 20 then raise exception 'too_many_hooks'; end if;
    insert into public.feed_hooks (owner_id, thing_id) values (me, thing);
  end if;
  -- В долю идёт только тот, кому вещь принесла лента. Пришедший по ссылке прибавляет к числу, но не к доле.
  select p.cup, p.place into bowl, at_place from public.feed_picks p where p.owner_id = me and p.thing_id = thing;
  if bowl is not null then
    perform 1 from public.feed_tastes f where f.owner_id = me for update;
    update public.feed_picks p set counted = true where p.owner_id = me and p.thing_id = thing and not p.counted;
    update public.feed_scores s set fans_seen = fans_seen + (case when found and bowl = 'fans' then 1 else 0 end), new_seen = new_seen + (case when found and bowl = 'strangers' then 1 else 0 end),
      fans_hooked = greatest(0, fans_hooked + case when bowl = 'fans' then step else 0 end), new_hooked = greatest(0, new_hooked + case when bowl = 'strangers' then step else 0 end) where s.root = base;
    perform private.restage(base);
  end if;
  return step = 1;
end $$;

-- Цифра для команды вещи. Имён нет ни у кого: иначе отметки начнут менять одну на другую.
create function public.thing_score(thing uuid) returns table (hooks integer, shown integer, twin uuid) language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.on_team(thing, auth.uid()) then return; end if;
  return query select (select count(distinct h.owner_id)::integer from public.feed_hooks h join public.feed_roots x on x.thing_id = h.thing_id where x.root = r.root), s.fans_seen + s.new_seen,
    (select x.thing_id from public.feed_roots x join public.things t on t.id = x.thing_id where x.root = r.root and x.thing_id <> thing and t.state = 'live' order by t.live_at, t.id limit 1)
    from public.feed_roots r join public.feed_scores s on s.root = r.root where r.thing_id = thing;
end $$;

-- ---------- Лента ----------

-- Следующая порция. Копия для показа без сервера: src/features/feed/pick.ts, их сверяет тест.
-- upto: до какого места человек долистал. anew: начать сверху, недолистанное вернётся в подбор.
create function public.feed_more(anew boolean, upto integer) returns integer language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare me uuid := auth.uid(); wide smallint; quota int[]; last_place integer; n integer; old integer := 0;
begin
  if me is null then raise exception 'signed_out'; end if;
  insert into public.feed_tastes (owner_id) values (me) on conflict do nothing;
  select f.reach into wide from public.feed_tastes f where f.owner_id = me for update;
  perform private.feed_rates_now();
  perform private.count_shows(me, coalesce(upto, 0));
  select coalesce(max(p.place), 0) into last_place from public.feed_picks p where p.owner_id = me;
  if anew then
    delete from public.feed_picks where owner_id = me and current and not counted;
    update public.feed_picks set current = false where owner_id = me and current;
  end if;
  -- свои, новое, набирает, признано, близкая тема, неожиданное
  quota := case wide when 0 then array[3, 2, 1, 1, 0, 1] when 2 then array[1, 2, 1, 1, 0, 3] else array[2, 2, 1, 1, 1, 1] end;
  insert into public.feed_picks (owner_id, thing_id, place, why, topic_id, cup)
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
  follow as (select f as id from private.feed_followed(me) f),
  pals as (select f as id from private.friends() f),
  gone as (
    select coalesce(r.root, x.thing_id) as root from (
      select p.thing_id from public.feed_picks p where p.owner_id = me union select h.thing_id from public.feed_hooks h where h.owner_id = me union select s.thing_id from public.saves s where s.owner_id = me
      union select r.thing_id from public.replies r where r.author_id = me union select a.thing_id from public.thing_authors a where a.profile_id = me and a.ok
    ) x left join public.feed_roots r on r.thing_id = x.thing_id
  ),
  pool as (
    select t.id, t.author_id, t.want, t.live_at, t.stage, coalesce(s.new_seen, 0) as seen from public.things t join public.profiles p on p.id = t.author_id
      left join public.feed_roots r on r.thing_id = t.id left join public.feed_scores s on s.root = r.root
    where t.state = 'live' and p.status = 'member' and t.author_id <> me and not private.blocked(t.author_id)
      and coalesce(r.root, t.id) not in (select root from gone)
      and not exists (select 1 from public.feed_less l where l.owner_id = me and l.person_id = t.author_id)
      and not exists (select 1 from public.feed_roots x join public.things o on o.id = x.thing_id where x.root = r.root and o.state = 'live' and (o.live_at, o.id) > (t.live_at, t.id))
  ),
  -- Свежее и то новое, что показали меньше всего: старая непоказанная вещь не тонет под потоком.
  fresh as ((select * from pool order by live_at desc, id limit 400) union (select * from pool where stage = 'new' order by seen, live_at desc, id limit 200)),
  signs as (
    select f.*, (f.want in ('look', 'together') and not exists (select 1 from public.replies r where r.thing_id = f.id)) as asks,
      (select count(*) from public.feed_picks c join public.things o on o.id = c.thing_id where c.owner_id = me and c.current and o.author_id = f.author_id) as had,
      exists (select 1 from public.thing_topics tt where tt.thing_id = f.id and tt.topic_id in (select topic_id from less_topics)) as lessened,
      (select tt.topic_id from public.thing_topics tt join public.topics tp on tp.id = tt.topic_id where tt.thing_id = f.id and tt.topic_id in (select topic_id from mine) order by tp.sort, tp.id limit 1) as shared,
      case when f.author_id in (select id from pals) then null when f.author_id in (select id from follow) then 'fans' else 'strangers' end as bowl,
      case when f.author_id in (select id from follow) then 'follow'
        when f.author_id in (select profile_id from known) or f.author_id in (select id from pals) then 'known'
        when exists (select 1 from public.marks m where m.owner_id = me and m.from_id = f.author_id) then 'mark'
        when exists (select 1 from public.replies r join public.things o on o.id = r.thing_id where r.author_id = me and o.author_id = f.author_id) then 'wrote'
        when exists (select 1 from public.saves s join public.things o on o.id = s.thing_id where s.owner_id = me and o.author_id = f.author_id) then 'kept' end as own
    from fresh f
  ),
  named as (
    select s.*, case when s.own is not null then 1 when s.stage = 'new' then 2 when s.stage = 'rising' then 3 when s.stage = 'praised' then 4 when s.shared is not null then 5 else 6 end as lane,
      coalesce(s.own, case when s.stage = 'new' then case when not exists (select 1 from public.things o where o.author_id = s.author_id and o.state = 'live' and o.id <> s.id) then 'first' else 'new' end
        when s.stage in ('rising', 'praised') then s.stage when s.shared is not null then 'topic' when s.asks then 'asks' else 'far' end) as reason
    from signs s
  ),
  capped as (
    select x.*, row_number() over (partition by x.author_id order by x.live_at desc, x.id) as by_author, row_number() over (partition by x.lessened order by x.live_at desc, x.id) as by_less from named x
  ),
  -- Внутри ряда оценка вверх не двигает. Новое идёт от того, что показали меньше.
  lined as (
    select c.*, row_number() over (partition by c.lane order by c.by_author, c.had, case when c.lane = 2 then c.seen else 0 end, c.live_at desc, c.id) as n
    from capped c where not c.lessened or c.by_less = 1
  ),
  -- Вторая вещь одного человека идёт только после первых вещей всех остальных: много работ не даёт больше места.
  taken as (select l.* from lined l order by l.by_author, (l.n <= quota[l.lane]) desc, case when wide = 2 then -l.lane else l.lane end, l.n limit 8)
  select me, k.id, last_place + row_number() over (order by k.n, k.lane), k.reason, case when k.reason = 'topic' then k.shared end, case when private.on_team(k.id, me) or exists (select 1 from public.thing_authors a join pals on pals.id = a.profile_id where a.thing_id = k.id and a.ok) then null else k.bowl end from taken k;
  get diagnostics n = row_count;

  -- Новое кончилось: дальше то, что было показано раньше всего. В оценку второй раз не идёт.
  if n < 8 then
    with was as (
      select p.thing_id, row_number() over (order by p.place, p.thing_id) as i from public.feed_picks p join public.things t on t.id = p.thing_id join public.profiles a on a.id = t.author_id
      where p.owner_id = me and not p.current and t.state = 'live' and a.status = 'member' and not private.blocked(t.author_id)
        and not exists (select 1 from public.feed_less l where l.owner_id = me and (l.person_id = t.author_id or l.topic_id in (select tt.topic_id from public.thing_topics tt where tt.thing_id = t.id)))
      order by p.place, p.thing_id limit 8 - n
    )
    update public.feed_picks p set current = true, place = last_place + n + w.i, why = 'again', topic_id = null from was w where p.owner_id = me and p.thing_id = w.thing_id;
    get diagnostics old = row_count;
  end if;
  return n + old;
end $$;
drop function public.today();

-- «Новые имена»: у кого меньше трёх вещей, по последней вещи от каждого.
create function public.fresh_names() returns setof uuid language sql stable security invoker set search_path = '' as $$
  select x.id from (
    select t.id, t.live_at, count(*) over (partition by t.author_id) as works, row_number() over (partition by t.author_id order by t.live_at desc, t.id) as n
    from public.things t where t.state = 'live' and t.author_id is distinct from (select auth.uid())
      and not exists (select 1 from public.feed_less l where l.owner_id = (select auth.uid()) and l.person_id = t.author_id)
  ) x where x.works < 3 and x.n = 1 order by x.live_at desc, x.id limit 60
$$;
-- «По вайбу»: цвет главной картинки и темы. Настроение, музыку и смысл функция не понимает.
create function public.vibe(tone text, topics text[]) returns setof uuid language sql stable security invoker set search_path = '' as $$
  select x.id from (
    select t.id, t.live_at, row_number() over (partition by t.author_id order by t.live_at desc, t.id) as n from public.things t
    where t.state = 'live' and t.author_id is distinct from (select auth.uid()) and (tone is not null or cardinality(topics) > 0)
      and not exists (select 1 from public.feed_less l where l.owner_id = (select auth.uid()) and l.person_id = t.author_id)
      and (tone is null or (select f.meta -> 'tones' ? tone from public.thing_files f where f.thing_id = t.id and f.kind = 'image' order by f.sort, f.id limit 1))
      and (coalesce(cardinality(topics), 0) = 0 or exists (select 1 from public.thing_topics tt where tt.thing_id = t.id and tt.topic_id = any (topics)))
  ) x order by x.n, x.live_at desc, x.id limit 60
$$;

revoke all on function private.same_print(text, text, real, text, real, integer), private.print_of(uuid), private.link_root(uuid), private.on_feed_thing(), private.on_feed_file(), private.on_feed_heir(),
  private.feed_rates_now(), private.restage(uuid), private.count_shows(uuid, integer) from public, anon, authenticated;
revoke all on function public.hook(uuid), public.thing_score(uuid), public.feed_more(boolean, integer), public.fresh_names(), public.vibe(text, text[]) from public, anon;
grant execute on function public.hook(uuid), public.thing_score(uuid), public.feed_more(boolean, integer), public.fresh_names(), public.vibe(text, text[]) to authenticated;
