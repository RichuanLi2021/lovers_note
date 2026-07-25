-- Phase 1 · the reciprocity engine:
-- push tokens + partner-action notifications (pg_net → Expo push API),
-- realtime change feeds, and milestone seen-tracking.

create extension if not exists pg_net;

-- ---------------------------------------------------------------------------
-- Device push tokens (one row per device token, owned by its user)
-- ---------------------------------------------------------------------------
create table push_tokens (
  token      text primary key,
  user_id    uuid not null references users (id) on delete cascade,
  platform   text,
  updated_at timestamptz not null default now()
);
create index push_tokens_user_idx on push_tokens (user_id);

alter table push_tokens enable row level security;
create policy push_tokens_own on push_tokens
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Push helpers
-- ---------------------------------------------------------------------------

create function send_push(p_user_ids uuid[], p_title text, p_body text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_messages jsonb;
begin
  if p_user_ids is null or array_length(p_user_ids, 1) is null then
    return;
  end if;
  select jsonb_agg(jsonb_build_object(
    'to', t.token, 'title', p_title, 'body', p_body, 'sound', 'default'
  ))
  into v_messages
  from push_tokens t
  where t.user_id = any (p_user_ids);

  if v_messages is null then
    return;
  end if;

  perform net.http_post(
    url := 'https://exp.host/--/api/v2/push/send',
    body := v_messages,
    headers := '{"Content-Type": "application/json"}'::jsonb
  );
end;
$$;

create function partner_ids(p_couple uuid, p_actor uuid) returns uuid[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(user_id), '{}')
  from couple_members
  where couple_id = p_couple and user_id is distinct from p_actor;
$$;

create function actor_name(p_actor uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select display_name from users where id = p_actor), 'Your person');
$$;

-- ---------------------------------------------------------------------------
-- Partner-action triggers
-- ---------------------------------------------------------------------------

create function notify_on_todo() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_actor uuid;
begin
  if tg_op = 'INSERT' then
    v_actor := coalesce(auth.uid(), new.created_by);
    perform send_push(partner_ids(new.couple_id, v_actor),
      actor_name(v_actor) || ' added to your list ✨', new.title);
  elsif tg_op = 'UPDATE' and new.done_at is not null and old.done_at is null then
    v_actor := coalesce(auth.uid(), new.done_by);
    perform send_push(partner_ids(new.couple_id, v_actor),
      actor_name(v_actor) || ' checked something off ✅', new.title);
  end if;
  return new;
end;
$$;
create trigger todos_notify after insert or update on todos
  for each row execute function notify_on_todo();

create function notify_on_moment() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform send_push(partner_ids(new.couple_id, new.uploader_id),
    actor_name(new.uploader_id) || ' added a moment 📷',
    coalesce(new.caption, 'A new photo in your vault'));
  return new;
end;
$$;
create trigger moments_notify after insert on moments
  for each row execute function notify_on_moment();

create function notify_on_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform send_push(partner_ids(new.couple_id, new.author_id),
    actor_name(new.author_id) || ' left you a note 💌', new.body);
  return new;
end;
$$;
create trigger status_messages_notify after insert on status_messages
  for each row execute function notify_on_status();

create function notify_on_couple_place() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_actor uuid;
  v_place text;
begin
  select name into v_place from places where id = new.place_id;

  if tg_op = 'INSERT' then
    v_actor := coalesce(auth.uid(), new.created_by);
    perform send_push(partner_ids(new.couple_id, v_actor),
      actor_name(v_actor) || ' added a place 📍', coalesce(v_place, 'Somewhere new'));
  elsif tg_op = 'UPDATE' and new.status = 'pending' and old.status is distinct from 'pending' then
    v_actor := coalesce(auth.uid(), new.proposed_by);
    perform send_push(partner_ids(new.couple_id, v_actor),
      actor_name(v_actor) || ' proposed a date 💌',
      coalesce(v_place, 'A place') ||
      case when new.planned_for is not null then ' · ' || to_char(new.planned_for, 'Mon FMDD') else '' end);
  elsif tg_op = 'UPDATE' and new.status = 'planned' and old.status = 'pending' then
    v_actor := coalesce(auth.uid(), null);
    perform send_push(partner_ids(new.couple_id, v_actor),
      'It''s a date 🎉',
      coalesce(v_place, 'Your plan') ||
      case when new.planned_for is not null then ' · ' || to_char(new.planned_for, 'Mon FMDD') else '' end);
  end if;
  return new;
end;
$$;
create trigger couple_places_notify after insert or update on couple_places
  for each row execute function notify_on_couple_place();

create function notify_on_milestone() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_days text := replace(new.badge_key, 'days_', '');
begin
  perform send_push(partner_ids(new.couple_id, null),
    'Milestone unlocked 🏅', v_days || ' days together — open the Zone to celebrate');
  return new;
end;
$$;
create trigger milestones_notify after insert on milestones
  for each row execute function notify_on_milestone();

-- ---------------------------------------------------------------------------
-- Milestone celebrations: members may mark a milestone as seen
-- ---------------------------------------------------------------------------
create policy milestones_update on milestones
  for update using (is_couple_member(couple_id)) with check (is_couple_member(couple_id));

-- ---------------------------------------------------------------------------
-- Realtime: stream couple-scoped changes to subscribed clients (RLS applies)
-- ---------------------------------------------------------------------------
alter publication supabase_realtime add table
  todos, moments, status_messages, couple_places, couples,
  milestones, interactions, preference_notes;
