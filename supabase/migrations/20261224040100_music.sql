-- Музыка. Свои треки живут в things и thing_files, здесь только чужие песни на полке человека.
-- Самой музыки не храним: ссылка в сервис, название и строка «за что люблю».
create table public.songs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  service text not null check (service in ('apple', 'spotify', 'youtube', 'soundcloud', 'bandcamp', 'deezer')),
  -- Только адреса самих сервисов, иначе под видом песни можно подложить любую ссылку.
  url text not null check (char_length(url) <= 400 and case service
    when 'apple' then url ~ '^https://music\.apple\.com/'
    when 'spotify' then url ~ '^https://(open\.spotify\.com|spotify\.link)/'
    when 'youtube' then url ~ '^https://(music|www)\.youtube\.com/'
    when 'soundcloud' then url ~ '^https://(on\.)?soundcloud\.com/'
    when 'bandcamp' then url ~ '^https://[a-z0-9-]+\.bandcamp\.com/'
    when 'deezer' then url ~ '^https://(www|link)\.deezer\.com/' end),
  title text not null check (char_length(title) between 1 and 160),
  artist text not null default '' check (char_length(artist) <= 160),
  cover text not null default '' check (cover = '' or (char_length(cover) <= 400 and cover ~ '^https://[a-z0-9-]+\.mzstatic\.com/')),
  why text not null default '' check (char_length(why) <= 200),
  created_at timestamptz not null default now(),
  unique (owner_id, url)
);
comment on table public.songs is 'Чужая песня карточкой: ссылка в сервис. Отрывок берётся у Apple в момент нажатия и не сохраняется';
create index on public.songs (owner_id, created_at desc);

alter table public.songs enable row level security;
revoke all on public.songs from anon, authenticated;
grant select on public.songs to anon, authenticated;
grant insert (id, owner_id, service, url, title, artist, cover, why), update (why), delete on public.songs to authenticated;
grant all on public.songs to service_role;

create policy "песни видны с хозяином" on public.songs for select using (exists (select 1 from public.profiles p where p.id = owner_id));
create policy "положить песню" on public.songs for insert to authenticated with check (owner_id = (select auth.uid()) and private.is_member());
create policy "поправить строку" on public.songs for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "убрать песню" on public.songs for delete to authenticated using (owner_id = (select auth.uid()));
