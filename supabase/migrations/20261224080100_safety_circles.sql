-- Правки по замечаниям сообществ и основы.
-- «Закладка» здесь чаще для книги, её могли и сшить. Ловим только покупку.
delete from private.stop_words where pattern = '(закладк|кладмен|мефедрон|амфетамін|амфетамин)';
insert into private.stop_words (pattern, reason) values ('кладмен|мефедрон|амфетам[іи]н|(купить|купити|продам|куплю) закладк', 'spam');

-- Показанное рядом прячется по срочной жалобе. was хранит посиделку: другие посиделки этого человека не задеты.
create function private.beside_held(person uuid, wave uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.held h where h.kind = 'beside' and h.target_id = person and h.was = wave::text) $$;
revoke all on function private.beside_held(uuid, uuid) from public, anon;
grant execute on function private.beside_held(uuid, uuid) to authenticated, service_role;
create policy "спрятанное рядом" on public.wave_people as restrictive for select to authenticated using (profile_id = (select auth.uid()) or private.is_moderator() or not private.beside_held(profile_id, wave_id));

create or replace function public.report(kind text, target uuid, reason public.report_reason, words text default '', extra uuid default null) returns void language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare me uuid := auth.uid(); who uuid; snap jsonb; hide boolean := false; old uuid; u smallint := private.urgency(report.reason);
begin
  if me is null then raise exception 'signed_out'; end if;
  if (select count(*) from public.reports r where r.reporter_id = me and r.created_at > now() - interval '1 day') >= 30 then raise exception 'too_many'; end if;
  select t.about, t.snap into who, snap from private.report_target(report.kind, report.target, report.extra) t;
  -- Срочное прячем сразу. Кто уже трижды поднимал такую тревогу зря, тому сразу не верим; вещь, которую человек проверил и оставил, повторно сама не прячется.
  -- Круг одной жалобой не закрываем: в нём до пятидесяти человек. Модератора зовём так же срочно.
  if report.reason in ('child', 'intimate', 'place') and report.kind <> 'circle' and private.is_member()
    and not exists (select 1 from public.decisions d where d.kind = report.kind and d.target_id = report.target and d.action = 'keep')
    and (select count(*) from public.reports r join public.decisions d on d.id = r.decision_id where r.reporter_id = me and r.hidden and d.action = 'keep') < 3
  then
    if report.kind = 'beside' then
      insert into public.held (kind, target_id, was) values ('beside', report.target, report.extra::text) on conflict (kind, target_id) do update set was = excluded.was;
      hide := true;
    else hide := private.hold(report.kind, report.target); end if;
  end if;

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

create or replace function public.decide(report uuid, action text, rule public.report_reason, words text) returns uuid language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare me uuid := auth.uid(); r public.reports; d uuid; till timestamptz; bad boolean := decide.action in ('hide', 'pause', 'close'); one uuid; was_hidden boolean;
begin
  if not private.is_moderator() then raise exception 'not_moderator'; end if;
  select * into r from public.reports x where x.id = decide.report and x.state = 'open' for update;
  if r.id is null then raise exception 'no_report'; end if;
  if r.about_id = me or r.reporter_id = me then raise exception 'other_moderator'; end if;
  if decide.action not in ('keep', 'warn', 'hide', 'pause', 'close') or (decide.action = 'hide' and r.kind = 'person') or (decide.action in ('pause', 'close') and r.about_id is null)
    or (decide.action in ('pause', 'close') and exists (select 1 from public.moderators m where m.id = r.about_id)) then raise exception 'bad_action'; end if;
  if decide.action <> 'keep' and char_length(trim(decide.words)) = 0 then raise exception 'need_words'; end if;

  if decide.action = 'pause' then till := now() + interval '7 days'; end if;
  insert into public.decisions (moderator_id, about_id, about_name, kind, target_id, title, action, rule, words, until)
    values (me, r.about_id, coalesce((select p.name from public.profiles p where p.id = r.about_id), ''), r.kind, r.target_id, coalesce(r.snapshot ->> 'title', left(r.snapshot ->> 'body', 80), ''), decide.action, decide.rule, left(trim(decide.words), 1000), till) returning id into d;
  was_hidden := private.is_held(r.kind, r.target_id);
  -- Показанное рядом живёт семь дней, поэтому убираем его совсем.
  if bad and r.kind = 'beside' then
    delete from public.wave_people w where w.profile_id = r.target_id and w.wave_id::text = r.snapshot ->> 'wave';
    perform private.release(r.kind, r.target_id);
  elsif bad then perform private.hold(r.kind, r.target_id); else perform private.release(r.kind, r.target_id); end if;
  if decide.action in ('pause', 'close') then perform private.suspend(r.about_id, d, till); end if;

  if decide.action <> 'keep' or was_hidden then
    perform private.notify(r.about_id, case decide.action when 'keep' then 'kept' when 'warn' then 'warned' when 'hide' then 'removed' when 'pause' then 'paused' else 'closed' end, null, null,
      jsonb_build_object('decision', d, 'kind', r.kind, 'title', coalesce(r.snapshot ->> 'title', ''), 'rule', decide.rule, 'words', trim(decide.words), 'until', till));
  end if;
  for one in update public.reports x set state = 'done', decision_id = d where x.kind = r.kind and x.target_id = r.target_id and x.state = 'open' returning x.reporter_id loop
    perform private.notify(one, 'report_done', null, null, jsonb_build_object('acted', decide.action <> 'keep', 'removed', bad and r.kind <> 'person', 'kind', r.kind));
  end loop;
  return d;
end $$;

-- У круга нет хозяина, обжаловать некому: вернуть его может сам модератор, и это видно в журнале.
create function public.give_back(decision uuid) returns void language plpgsql security definer set search_path = '' as $$
declare d public.decisions;
begin
  if not private.is_moderator() then raise exception 'not_moderator'; end if;
  select * into d from public.decisions x where x.id = give_back.decision and x.about_id is null and x.action = 'hide' and x.appeal_done_at is null for update;
  if d.id is null then raise exception 'no_report'; end if;
  update public.decisions x set appeal_by = auth.uid(), appeal_yes = true, appeal_done_at = now() where x.id = d.id;
  perform private.release(d.kind, d.target_id);
end $$;
revoke all on function public.give_back(uuid) from public, anon;
grant execute on function public.give_back(uuid) to authenticated;
