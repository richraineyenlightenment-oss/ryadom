-- Отклики больше не делятся на сильное и слабое место: слова и, по желанию, место вещи.
-- replies.tone = 'weak' теперь значит только «Только автору». Ответ и «Да, реально» его не открывают: только show_reply().
-- Поэтому место не обязательно, а things.hope никого не останавливает. Остальное тело on_echo прежнее.
comment on column public.replies.tone is 'weak: «Только автору», остальным виден лишь при shown. hit: старые строки, ничего не значит';
comment on column public.things.hope is 'Больше не используется';

create or replace function private.on_echo() returns trigger language plpgsql security definer set search_path = '' as $$
declare t record;
begin
  -- Повтор из очереди: строка уже дошла. Пусть скажет «дубль», а не «слишком много».
  if exists (select 1 from public.replies r where r.id = new.id) then return new; end if;
  select x.ear into t from public.things x where x.id = new.thing_id;
  if t.ear = 'share' then raise exception 'echo_closed'; end if;
  if new.anchor is not null and not private.good_place(new.thing_id, new.anchor) then raise exception 'bad_place'; end if;
  -- Одновременные вставки одного человека идут по очереди, иначе предел обходится параллельно.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('echo' || new.author_id::text, 0));
  if (select count(*) from public.replies r where r.author_id = new.author_id and r.created_at > now() - interval '24 hours') >= 60
    or (select count(*) from public.replies r where r.author_id = new.author_id and r.thing_id = new.thing_id and r.created_at > now() - interval '24 hours') >= 10 then raise exception 'too_many'; end if;
  return new;
end $$;

-- ---------- «Только автору» открывает одно явное действие ----------

alter table public.replies add column shown boolean not null default false;
comment on column public.replies.shown is 'Автор вещи показал всем отклик «Только автору». Пишет только show_reply()';
-- Что по прежнему правилу уже видели все, остаётся видимым.
update public.replies set shown = true where tone = 'weak' and (helped or answer is not null);

drop policy "отклик открывает автор" on public.replies;
create policy "отклик открывает автор" on public.replies as restrictive for select to authenticated using (
  author_id = (select auth.uid()) or private.owns_thing(thing_id) or (private.ear_open(thing_id) and (tone is distinct from 'weak' or shown)));

create function public.show_reply(reply uuid, yes boolean) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); r public.replies;
begin
  select x.* into r from public.replies x join public.things t on t.id = x.thing_id where x.id = show_reply.reply and x.tone = 'weak' and t.author_id = me and x.author_id <> me for update of x;
  if not found or private.is_held('reply', r.id) or private.blocked(r.author_id) then raise exception 'no_reply'; end if;
  if not private.is_member() then raise exception 'not_member'; end if;
  update public.replies x set shown = coalesce(yes, false) where x.id = r.id;
end $$;
revoke all on function public.show_reply(uuid, boolean) from public, anon;
grant execute on function public.show_reply(uuid, boolean) to authenticated;
