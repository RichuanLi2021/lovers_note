-- Lovers Note — core schema
-- Tenancy model: every couple-scoped table carries couple_id; RLS makes
-- cross-couple reads impossible at the database layer (PLAN.md §5/§7/§9).

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

create type couple_status as enum ('active', 'last_chapter', 'disconnected', 'archived');
create type couple_mode as enum ('talking_stage', 'lovers');
create type place_visit_status as enum ('want_to_go', 'planned', 'been_there');
create type media_type as enum ('photo', 'video', 'audio');
create type interaction_target as enum ('place', 'moment', 'todo', 'review');
create type interaction_kind as enum ('comment', 'reaction');
create type recur_type as enum ('none', 'monthly', 'yearly');
create type moderation_status as enum ('pending', 'approved', 'removed');
create type report_status as enum ('open', 'reviewing', 'resolved', 'dismissed');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- Profile row, 1:1 with auth.users (id IS the auth uid — standard profiles pattern).
create table users (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  avatar_url   text,
  birthday     date,
  city         text,
  notif_prefs  jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now()
);

create table couples (
  id                   uuid primary key default gen_random_uuid(),
  status               couple_status not null default 'active',
  mode                 couple_mode not null default 'lovers',
  anniversary          date,
  started_at           timestamptz not null default now(),
  last_chapter_at      timestamptz,
  cooldown_days        int not null default 7 check (cooldown_days >= 7),
  disconnect_initiator uuid references users (id),
  created_at           timestamptz not null default now()
);

create table couple_members (
  couple_id uuid not null references couples (id) on delete cascade,
  user_id   uuid not null references users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (couple_id, user_id)
);
create index couple_members_user_idx on couple_members (user_id);

create table invites (
  id            uuid primary key default gen_random_uuid(),
  code          text not null unique,
  inviter_id    uuid not null references users (id) on delete cascade,
  proposed_mode couple_mode not null default 'lovers',
  expires_at    timestamptz not null default now() + interval '72 hours',
  claimed_by    uuid references users (id),
  claimed_at    timestamptz,
  created_at    timestamptz not null default now()
);

create table important_dates (
  id         uuid primary key default gen_random_uuid(),
  couple_id  uuid not null references couples (id) on delete cascade,
  label      text not null,
  date       date not null,
  recur      recur_type not null default 'yearly',
  created_by uuid not null references users (id),
  created_at timestamptz not null default now()
);
create index important_dates_couple_idx on important_dates (couple_id);

create table milestones (
  id         uuid primary key default gen_random_uuid(),
  couple_id  uuid not null references couples (id) on delete cascade,
  badge_key  text not null,
  awarded_at timestamptz not null default now(),
  seen_by    jsonb not null default '[]'::jsonb,
  unique (couple_id, badge_key)
);

create table places (
  id              uuid primary key default gen_random_uuid(),
  google_place_id text unique,
  name            text not null,
  category        text,
  lat             double precision,
  lng             double precision,
  city            text,
  address         text,
  photo_ref       text,
  is_custom       boolean not null default false,
  created_by      uuid references users (id),
  created_at      timestamptz not null default now()
);

create table couple_places (
  id           uuid primary key default gen_random_uuid(),
  couple_id    uuid not null references couples (id) on delete cascade,
  place_id     uuid not null references places (id) on delete cascade,
  status       place_visit_status not null default 'want_to_go',
  planned_for  date,
  visited_at   date,
  private_note text,
  created_by   uuid not null references users (id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (couple_id, place_id)
);
create index couple_places_couple_idx on couple_places (couple_id);

create table reviews (
  id         uuid primary key default gen_random_uuid(),
  place_id   uuid not null references places (id) on delete cascade,
  couple_id  uuid not null references couples (id) on delete cascade,
  user_id    uuid not null references users (id) on delete cascade,
  stars      smallint not null check (stars between 1 and 5),
  dims       jsonb not null default '{}'::jsonb, -- {romance, price_for_two, quiet, would_return}
  body       text,
  is_public  boolean not null default true,
  moderation moderation_status not null default 'approved',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (place_id, user_id)
);
create index reviews_place_idx on reviews (place_id);
create index reviews_couple_idx on reviews (couple_id);

-- Always couple-private: the pair's banter on places/moments/todos/reviews.
create table interactions (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid not null references couples (id) on delete cascade,
  target_type interaction_target not null,
  target_id   uuid not null,
  user_id     uuid not null references users (id) on delete cascade,
  kind        interaction_kind not null,
  body        text,
  emoji       text,
  created_at  timestamptz not null default now(),
  check (kind <> 'comment' or body is not null),
  check (kind <> 'reaction' or emoji is not null)
);
create index interactions_target_idx on interactions (couple_id, target_type, target_id);

create table todos (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid not null references couples (id) on delete cascade,
  title       text not null,
  note        text,
  place_id    uuid references places (id),
  target_date date,
  done_at     timestamptz,
  done_by     uuid references users (id),
  position    double precision not null default 0,
  created_by  uuid not null references users (id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index todos_couple_idx on todos (couple_id);

create table moments (
  id               uuid primary key default gen_random_uuid(),
  couple_id        uuid not null references couples (id) on delete cascade,
  uploader_id      uuid not null references users (id) on delete cascade,
  media_type       media_type not null,
  storage_path     text not null,
  caption          text,
  taken_at         timestamptz,
  place_id         uuid references places (id),
  share_on_breakup boolean not null default true, -- ownership flag, set at upload (PLAN.md §3.7)
  created_at       timestamptz not null default now()
);
create index moments_couple_idx on moments (couple_id, created_at desc);

create table status_messages (
  id         uuid primary key default gen_random_uuid(),
  couple_id  uuid not null references couples (id) on delete cascade,
  author_id  uuid not null references users (id) on delete cascade,
  body       text not null,
  emoji      text,
  until      timestamptz,
  created_at timestamptz not null default now()
);
create index status_messages_couple_idx on status_messages (couple_id, created_at desc);

create table end_of_story (
  id            uuid primary key default gen_random_uuid(),
  couple_id     uuid not null references couples (id) on delete cascade,
  initiated_by  uuid not null references users (id),
  initiated_at  timestamptz not null default now(),
  cooldown_days int not null check (cooldown_days >= 7),
  effective_at  timestamptz not null,
  withdrawn_at  timestamptz,
  purge_after   date
);
create index end_of_story_couple_idx on end_of_story (couple_id);

create table blocks (
  blocker_id uuid not null references users (id) on delete cascade,
  blocked_id uuid not null references users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);

create table reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references users (id) on delete cascade,
  target_type text not null,
  target_id   uuid not null,
  reason      text not null,
  status      report_status not null default 'open',
  created_at  timestamptz not null default now()
);

create table weekly_lists (
  id           uuid primary key default gen_random_uuid(),
  city         text not null,
  week_of      date not null,
  category     text not null,
  entries      jsonb not null default '[]'::jsonb,
  generated_at timestamptz not null default now(),
  unique (city, week_of, category)
);

-- ---------------------------------------------------------------------------
-- updated_at maintenance
-- ---------------------------------------------------------------------------

create function set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger couple_places_updated_at before update on couple_places
  for each row execute function set_updated_at();
create trigger reviews_updated_at before update on reviews
  for each row execute function set_updated_at();
create trigger todos_updated_at before update on todos
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------------
-- Profile bootstrap: create public.users row on signup
-- ---------------------------------------------------------------------------

create function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.users (id, display_name)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), split_part(new.email, '@', 1))
  );
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- ---------------------------------------------------------------------------
-- RLS helpers (security definer to avoid policy recursion)
-- ---------------------------------------------------------------------------

create function is_couple_member(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from couple_members
    where couple_id = c and user_id = auth.uid()
  );
$$;

create function shares_couple_with(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from couple_members a
    join couple_members b using (couple_id)
    where a.user_id = auth.uid() and b.user_id = other
  );
$$;

-- The caller's live (not disconnected/archived) couple, if any.
create function live_couple_id(u uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select cm.couple_id
  from couple_members cm
  join couples c on c.id = cm.couple_id
  where cm.user_id = u and c.status in ('active', 'last_chapter')
  limit 1;
$$;

-- Writes are frozen once a couple leaves 'active' (Last Chapter freeze, PLAN.md §3.7).
create function couple_is_writable(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from couples where id = c and status = 'active');
$$;

-- ---------------------------------------------------------------------------
-- Row-Level Security
-- ---------------------------------------------------------------------------

alter table users enable row level security;
alter table couples enable row level security;
alter table couple_members enable row level security;
alter table invites enable row level security;
alter table important_dates enable row level security;
alter table milestones enable row level security;
alter table places enable row level security;
alter table couple_places enable row level security;
alter table reviews enable row level security;
alter table interactions enable row level security;
alter table todos enable row level security;
alter table moments enable row level security;
alter table status_messages enable row level security;
alter table end_of_story enable row level security;
alter table blocks enable row level security;
alter table reports enable row level security;
alter table weekly_lists enable row level security;

-- users: yourself + your partner
create policy users_select on users for select
  using (id = auth.uid() or shares_couple_with(id));
create policy users_update on users for update
  using (id = auth.uid()) with check (id = auth.uid());

-- couples/members: readable by members; created only via claim_invite() (security definer)
create policy couples_select on couples for select
  using (is_couple_member(id));
create policy couple_members_select on couple_members for select
  using (user_id = auth.uid() or is_couple_member(couple_id));

-- invites: inviter sees their own; creation/claiming via RPCs only
create policy invites_select on invites for select
  using (inviter_id = auth.uid());

-- couple-scoped content
create policy important_dates_select on important_dates for select
  using (is_couple_member(couple_id));
create policy important_dates_insert on important_dates for insert
  with check (is_couple_member(couple_id) and couple_is_writable(couple_id) and created_by = auth.uid());
create policy important_dates_update on important_dates for update
  using (is_couple_member(couple_id) and couple_is_writable(couple_id));
create policy important_dates_delete on important_dates for delete
  using (is_couple_member(couple_id) and couple_is_writable(couple_id));

create policy milestones_select on milestones for select
  using (is_couple_member(couple_id));
-- no insert policy: milestones are awarded server-side only

create policy places_select on places for select
  using (auth.uid() is not null);
create policy places_insert on places for insert
  with check (auth.uid() is not null and created_by = auth.uid());

create policy couple_places_select on couple_places for select
  using (is_couple_member(couple_id));
create policy couple_places_insert on couple_places for insert
  with check (is_couple_member(couple_id) and couple_is_writable(couple_id) and created_by = auth.uid());
create policy couple_places_update on couple_places for update
  using (is_couple_member(couple_id) and couple_is_writable(couple_id));
create policy couple_places_delete on couple_places for delete
  using (is_couple_member(couple_id) and couple_is_writable(couple_id));

-- reviews: the public layer — everyone reads approved public reviews,
-- members always read their own
create policy reviews_select on reviews for select
  using (
    (is_public and moderation = 'approved' and auth.uid() is not null)
    or is_couple_member(couple_id)
  );
create policy reviews_insert on reviews for insert
  with check (is_couple_member(couple_id) and couple_is_writable(couple_id) and user_id = auth.uid());
create policy reviews_update on reviews for update
  using (user_id = auth.uid() and couple_is_writable(couple_id));
create policy reviews_delete on reviews for delete
  using (user_id = auth.uid());

create policy interactions_select on interactions for select
  using (is_couple_member(couple_id));
create policy interactions_insert on interactions for insert
  with check (is_couple_member(couple_id) and couple_is_writable(couple_id) and user_id = auth.uid());
create policy interactions_delete on interactions for delete
  using (user_id = auth.uid());

create policy todos_select on todos for select
  using (is_couple_member(couple_id));
create policy todos_insert on todos for insert
  with check (is_couple_member(couple_id) and couple_is_writable(couple_id) and created_by = auth.uid());
create policy todos_update on todos for update
  using (is_couple_member(couple_id) and couple_is_writable(couple_id));
create policy todos_delete on todos for delete
  using (is_couple_member(couple_id) and couple_is_writable(couple_id));

create policy moments_select on moments for select
  using (is_couple_member(couple_id));
create policy moments_insert on moments for insert
  with check (is_couple_member(couple_id) and couple_is_writable(couple_id) and uploader_id = auth.uid());
create policy moments_delete on moments for delete
  using (uploader_id = auth.uid());

create policy status_messages_select on status_messages for select
  using (is_couple_member(couple_id));
create policy status_messages_insert on status_messages for insert
  with check (is_couple_member(couple_id) and couple_is_writable(couple_id) and author_id = auth.uid());
create policy status_messages_delete on status_messages for delete
  using (author_id = auth.uid());

create policy end_of_story_select on end_of_story for select
  using (is_couple_member(couple_id));
-- mutations via RPCs only

create policy blocks_select on blocks for select
  using (blocker_id = auth.uid());
create policy blocks_insert on blocks for insert
  with check (blocker_id = auth.uid());
create policy blocks_delete on blocks for delete
  using (blocker_id = auth.uid());

create policy reports_select on reports for select
  using (reporter_id = auth.uid());
create policy reports_insert on reports for insert
  with check (reporter_id = auth.uid());

create policy weekly_lists_select on weekly_lists for select
  using (auth.uid() is not null);

-- ---------------------------------------------------------------------------
-- Pairing RPCs
-- ---------------------------------------------------------------------------

-- 6 chars, unambiguous alphabet (no 0/O/1/I/L)
create function generate_invite_code() returns text
language plpgsql as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_code text;
begin
  loop
    v_code := (
      select string_agg(substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1), '')
      from generate_series(1, 6)
    );
    exit when not exists (select 1 from invites where invites.code = v_code);
  end loop;
  return v_code;
end;
$$;

create function create_invite(p_mode couple_mode default 'lovers') returns invites
language plpgsql security definer set search_path = public as $$
declare
  v_invite invites;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  if live_couple_id(auth.uid()) is not null then
    raise exception 'already_paired';
  end if;

  -- expire any previous unclaimed invites from this user
  update invites set expires_at = now()
  where inviter_id = auth.uid() and claimed_by is null and expires_at > now();

  insert into invites (code, inviter_id, proposed_mode)
  values (generate_invite_code(), auth.uid(), p_mode)
  returning * into v_invite;

  return v_invite;
end;
$$;

create function claim_invite(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_invite invites;
  v_couple_id uuid;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  -- serialize competing claims of the same code
  select * into v_invite
  from invites
  where code = upper(trim(p_code))
  for update;

  if v_invite.id is null then
    raise exception 'invite_not_found';
  end if;
  if v_invite.claimed_by is not null or v_invite.expires_at <= now() then
    raise exception 'invite_expired';
  end if;
  if v_invite.inviter_id = auth.uid() then
    raise exception 'cannot_claim_own_invite';
  end if;
  if exists (
    select 1 from blocks
    where (blocker_id = v_invite.inviter_id and blocked_id = auth.uid())
       or (blocker_id = auth.uid() and blocked_id = v_invite.inviter_id)
  ) then
    raise exception 'invite_not_found'; -- indistinguishable from missing, by design
  end if;
  if live_couple_id(auth.uid()) is not null then
    raise exception 'already_paired';
  end if;
  if live_couple_id(v_invite.inviter_id) is not null then
    raise exception 'inviter_already_paired';
  end if;

  insert into couples (mode) values (v_invite.proposed_mode)
  returning id into v_couple_id;

  insert into couple_members (couple_id, user_id) values
    (v_couple_id, v_invite.inviter_id),
    (v_couple_id, auth.uid());

  update invites
  set claimed_by = auth.uid(), claimed_at = now()
  where id = v_invite.id;

  return v_couple_id;
end;
$$;

create function set_anniversary(p_date date) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_couple_id uuid := live_couple_id(auth.uid());
begin
  if v_couple_id is null then
    raise exception 'no_active_couple';
  end if;
  if p_date > current_date then
    raise exception 'anniversary_in_future';
  end if;
  update couples set anniversary = p_date
  where id = v_couple_id and status = 'active';
end;
$$;

-- ---------------------------------------------------------------------------
-- End of Story state machine (server-side; clients cannot skip the cooldown)
-- ---------------------------------------------------------------------------

create function initiate_end_of_story(p_cooldown_days int default 7) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare
  v_couple_id uuid := live_couple_id(auth.uid());
  v_effective timestamptz;
begin
  if v_couple_id is null then
    raise exception 'no_active_couple';
  end if;
  if p_cooldown_days < 7 then
    raise exception 'cooldown_too_short';
  end if;
  if exists (select 1 from couples where id = v_couple_id and status <> 'active') then
    raise exception 'already_in_last_chapter';
  end if;

  v_effective := now() + make_interval(days => p_cooldown_days);

  update couples
  set status = 'last_chapter',
      last_chapter_at = now(),
      cooldown_days = p_cooldown_days,
      disconnect_initiator = auth.uid()
  where id = v_couple_id;

  insert into end_of_story (couple_id, initiated_by, cooldown_days, effective_at)
  values (v_couple_id, auth.uid(), p_cooldown_days, v_effective);

  return v_effective;
end;
$$;

create function withdraw_end_of_story() returns void
language plpgsql security definer set search_path = public as $$
declare
  v_couple_id uuid := live_couple_id(auth.uid());
begin
  if v_couple_id is null then
    raise exception 'no_active_couple';
  end if;
  if not exists (
    select 1 from couples
    where id = v_couple_id and status = 'last_chapter' and disconnect_initiator = auth.uid()
  ) then
    raise exception 'not_initiator_or_not_last_chapter';
  end if;

  update end_of_story
  set withdrawn_at = now()
  where couple_id = v_couple_id and withdrawn_at is null;

  update couples
  set status = 'active', last_chapter_at = null, disconnect_initiator = null
  where id = v_couple_id;
end;
$$;

-- Cron target: flip expired Last Chapter couples to disconnected, stamp purge date.
create function finalize_end_of_story() returns int
language plpgsql security definer set search_path = public as $$
declare
  v_count int;
begin
  with due as (
    select e.couple_id, e.id as eos_id
    from end_of_story e
    join couples c on c.id = e.couple_id
    where c.status = 'last_chapter'
      and e.withdrawn_at is null
      and e.effective_at <= now()
  ),
  upd_eos as (
    update end_of_story e
    set purge_after = current_date + 90
    from due where e.id = due.eos_id
    returning 1
  )
  update couples c
  set status = 'disconnected'
  from due where c.id = due.couple_id;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- Time-based milestone engine (cron target; idempotent via unique constraint)
-- ---------------------------------------------------------------------------

create function award_time_milestones() returns int
language plpgsql security definer set search_path = public as $$
declare
  v_count int;
begin
  insert into milestones (couple_id, badge_key)
  select c.id, 'days_' || t.threshold
  from couples c
  cross join (values (100), (200), (365), (520), (730), (1000)) as t (threshold)
  where c.status = 'active'
    and c.mode = 'lovers'
    and c.anniversary is not null
    and (current_date - c.anniversary) >= t.threshold
  on conflict (couple_id, badge_key) do nothing;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Schedule crons if pg_cron is available (hosted Supabase: enable in Dashboard → Integrations)
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('finalize-end-of-story', '5 * * * *', 'select public.finalize_end_of_story()');
    perform cron.schedule('award-time-milestones', '0 8 * * *', 'select public.award_time_milestones()');
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Storage: private moments bucket, path convention <couple_id>/<uuid>.<ext>
-- ---------------------------------------------------------------------------

-- On some hosted Supabase projects the migration role doesn't own
-- storage.objects; skip gracefully rather than failing the whole migration —
-- the same policies can then be created in Dashboard → Storage → Policies.
do $$
begin
  insert into storage.buckets (id, name, public)
  values ('moments', 'moments', false)
  on conflict (id) do nothing;

  create policy moments_storage_select on storage.objects for select
    using (bucket_id = 'moments' and is_couple_member(((storage.foldername(name))[1])::uuid));
  create policy moments_storage_insert on storage.objects for insert
    with check (
      bucket_id = 'moments'
      and is_couple_member(((storage.foldername(name))[1])::uuid)
      and couple_is_writable(((storage.foldername(name))[1])::uuid)
    );
  create policy moments_storage_delete on storage.objects for delete
    using (bucket_id = 'moments' and owner = auth.uid());
exception
  when insufficient_privilege then
    raise notice 'Skipped moments bucket/policies (insufficient privilege) — create them via Dashboard → Storage.';
end;
$$;
