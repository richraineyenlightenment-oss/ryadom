-- Отклики больше не делятся на сильное и слабое место: слова и, по желанию, место вещи.
-- replies.tone = 'weak' теперь значит только «Только автору». Прежние закрытые отклики так и остаются закрытыми.
-- Поэтому место не обязательно, а things.hope никого не останавливает. Остальное тело on_echo прежнее.
comment on column public.replies.tone is 'weak: «Только автору», пока автор не ответит или не согласится. hit: старые строки, ничего не значит';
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
