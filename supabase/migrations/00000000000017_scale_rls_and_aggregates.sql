-- Step 0 of the redesign: make the app survive scale before restyling it.
--
-- Problem: every couple-scoped policy called is_couple_member(couple_id) — a
-- SECURITY DEFINER function taking the row's own column. Postgres can neither
-- inline nor index that, and because the call is CORRELATED it re-runs for
-- every row: a sequential scan of a global table on every Zone open.
--
-- Fix: replace with an UNCORRELATED subquery. `couple_id in (select ... )`
-- has no reference to the outer row, so the planner evaluates it once as a
-- hashed SubPlan and can then use the couple_id index on each table.
-- auth.uid() is wrapped in (select ...) so it becomes a once-per-query InitPlan.
--
-- Exception: couple_members keeps the SECURITY DEFINER helper. A policy on
-- couple_members that selects from couple_members is infinite RLS recursion —
-- that recursion is the reason the helper exists in the first place.

-- ---------------------------------------------------------------------------
-- 1 · Hot read paths
-- ---------------------------------------------------------------------------

drop policy if exists couples_select on couples;
create policy couples_select on couples for select
  using (id in (select couple_id from couple_members where user_id = (select auth.uid())));

drop policy if exists couple_places_select on couple_places;
create policy couple_places_select on couple_places for select
  using (couple_id in (select couple_id from couple_members where user_id = (select auth.uid())));

drop policy if exists moments_select on moments;
create policy moments_select on moments for select
  using (couple_id in (select couple_id from couple_members where user_id = (select auth.uid())));

drop policy if exists todos_select on todos;
create policy todos_select on todos for select
  using (couple_id in (select couple_id from couple_members where user_id = (select auth.uid())));

drop policy if exists status_messages_select on status_messages;
create policy status_messages_select on status_messages for select
  using (couple_id in (select couple_id from couple_members where user_id = (select auth.uid())));

drop policy if exists interactions_select on interactions;
create policy interactions_select on interactions for select
  using (couple_id in (select couple_id from couple_members where user_id = (select auth.uid())));

drop policy if exists milestones_select on milestones;
create policy milestones_select on milestones for select
  using (couple_id in (select couple_id from couple_members where user_id = (select auth.uid())));

drop policy if exists important_dates_select on important_dates;
create policy important_dates_select on important_dates for select
  using (couple_id in (select couple_id from couple_members where user_id = (select auth.uid())));

drop policy if exists preference_notes_select on preference_notes;
create policy preference_notes_select on preference_notes for select
  using (couple_id in (select couple_id from couple_members where user_id = (select auth.uid())));

drop policy if exists daily_answers_select on daily_answers;
create policy daily_answers_select on daily_answers for select
  using (couple_id in (select couple_id from couple_members where user_id = (select auth.uid())));

drop policy if exists end_of_story_select on end_of_story;
create policy end_of_story_select on end_of_story for select
  using (couple_id in (select couple_id from couple_members where user_id = (select auth.uid())));

-- reviews: public layer stays global; the couple's own rows use the fast path
drop policy if exists reviews_select on reviews;
create policy reviews_select on reviews for select
  using (
    (is_public and moderation = 'approved' and (select auth.uid()) is not null)
    or couple_id in (select couple_id from couple_members where user_id = (select auth.uid()))
  );

-- ---------------------------------------------------------------------------
-- 2 · Write paths (single-row checks, but keep them index-friendly too)
-- ---------------------------------------------------------------------------

drop policy if exists couple_places_insert on couple_places;
create policy couple_places_insert on couple_places for insert
  with check (
    couple_id in (select couple_id from couple_members where user_id = (select auth.uid()))
    and exists (select 1 from couples c where c.id = couple_id and c.status = 'active')
    and created_by = (select auth.uid())
  );

drop policy if exists couple_places_update on couple_places;
create policy couple_places_update on couple_places for update
  using (
    couple_id in (select couple_id from couple_members where user_id = (select auth.uid()))
    and exists (select 1 from couples c where c.id = couple_id and c.status = 'active')
  );

drop policy if exists couple_places_delete on couple_places;
create policy couple_places_delete on couple_places for delete
  using (
    couple_id in (select couple_id from couple_members where user_id = (select auth.uid()))
    and exists (select 1 from couples c where c.id = couple_id and c.status = 'active')
  );

drop policy if exists todos_insert on todos;
create policy todos_insert on todos for insert
  with check (
    couple_id in (select couple_id from couple_members where user_id = (select auth.uid()))
    and exists (select 1 from couples c where c.id = couple_id and c.status = 'active')
    and created_by = (select auth.uid())
  );

drop policy if exists todos_update on todos;
create policy todos_update on todos for update
  using (
    couple_id in (select couple_id from couple_members where user_id = (select auth.uid()))
    and exists (select 1 from couples c where c.id = couple_id and c.status = 'active')
  );

drop policy if exists todos_delete on todos;
create policy todos_delete on todos for delete
  using (
    couple_id in (select couple_id from couple_members where user_id = (select auth.uid()))
    and exists (select 1 from couples c where c.id = couple_id and c.status = 'active')
  );

drop policy if exists moments_insert on moments;
create policy moments_insert on moments for insert
  with check (
    couple_id in (select couple_id from couple_members where user_id = (select auth.uid()))
    and exists (select 1 from couples c where c.id = couple_id and c.status = 'active')
    and uploader_id = (select auth.uid())
  );

drop policy if exists status_messages_insert on status_messages;
create policy status_messages_insert on status_messages for insert
  with check (
    couple_id in (select couple_id from couple_members where user_id = (select auth.uid()))
    and exists (select 1 from couples c where c.id = couple_id and c.status = 'active')
    and author_id = (select auth.uid())
  );

drop policy if exists interactions_insert on interactions;
create policy interactions_insert on interactions for insert
  with check (
    couple_id in (select couple_id from couple_members where user_id = (select auth.uid()))
    and exists (select 1 from couples c where c.id = couple_id and c.status = 'active')
    and user_id = (select auth.uid())
  );

-- ---------------------------------------------------------------------------
-- 3 · Indexes the new predicates can actually use
-- ---------------------------------------------------------------------------
create index if not exists couple_places_couple_status_idx on couple_places (couple_id, status);
create index if not exists todos_couple_done_idx on todos (couple_id, done_at);
create index if not exists interactions_couple_kind_idx on interactions (couple_id, kind);
create index if not exists reviews_public_idx on reviews (place_id) where is_public and moderation = 'approved';
create index if not exists daily_answers_couple_date_idx on daily_answers (couple_id, question_date);

-- ---------------------------------------------------------------------------
-- 4 · top_places: materialize the global aggregate
--     Previously every Places-tab open aggregated the ENTIRE reviews table
--     plus a correlated EXISTS per place. Now it reads a tiny indexed view.
-- ---------------------------------------------------------------------------
create materialized view if not exists top_places_mv as
  select r.place_id,
         round(avg(r.stars)::numeric, 1) as avg_hearts,
         count(distinct r.couple_id) as couple_count
  from reviews r
  where r.is_public and r.moderation = 'approved'
  group by r.place_id;

create unique index if not exists top_places_mv_pk on top_places_mv (place_id);

create or replace function top_places(p_limit int default 20)
returns table (
  place_id     uuid,
  name         text,
  category     text,
  avg_hearts   numeric,
  couple_count bigint,
  saved        boolean
)
language sql stable security definer set search_path = public as $$
  with mine as (
    select cp.place_id
    from couple_places cp
    where cp.couple_id in (
      select couple_id from couple_members where user_id = (select auth.uid())
    )
  )
  select p.id, p.name, p.category, m.avg_hearts, m.couple_count,
         (p.id in (select place_id from mine)) as saved
  from top_places_mv m
  join places p on p.id = m.place_id
  order by m.avg_hearts desc, m.couple_count desc, p.name
  limit greatest(coalesce(p_limit, 20), 1);
$$;

create or replace function refresh_top_places() returns void
language plpgsql security definer set search_path = public as $$
begin
  refresh materialized view concurrently top_places_mv;
end;
$$;
revoke execute on function refresh_top_places() from public;

-- ---------------------------------------------------------------------------
-- 5 · daily_streak: one set-based query instead of one query per streak day
--     Same forgiving semantics — an unanswered today does not break a streak
--     that was alive yesterday.
-- ---------------------------------------------------------------------------
create or replace function daily_streak(p_couple uuid) returns int
language sql stable security definer set search_path = public as $$
  with complete_days as (
    select question_date
    from daily_answers
    where couple_id = p_couple and question_date <= current_date
    group by question_date
    having count(distinct user_id) = 2
  ),
  -- Consecutive descending dates share one (date + row_number) value.
  grouped as (
    select question_date,
           question_date + (row_number() over (order by question_date desc))::int as streak_group
    from complete_days
  )
  select coalesce((
    select count(*)::int
    from grouped
    where streak_group = (
      select streak_group from grouped
      where question_date >= current_date - 1
      order by question_date desc
      limit 1
    )
  ), 0);
$$;
revoke execute on function daily_streak(uuid) from public;

-- Keep the community list fresh without touching the read path.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('refresh-top-places', '*/10 * * * *', 'select public.refresh_top_places()');
  end if;
end;
$$;
