-- 打卡 check-ins + richer badge system + custom milestone target + plan categories.
--
-- Badges all land in the existing `milestones` table (same celebration modal,
-- same push trigger, same seen_by tracking) under new key families:
--   month_1 / month_3 / month_6 / year_1 / year_2 / year_3  — time together
--   checkin_3 / checkin_7 / checkin_30                       — both-partner flame
--   target_<days>                                            — the couple's own goal

alter table couples add column milestone_target int
  check (milestone_target is null or milestone_target > 0);

alter table couple_places add column plan_category text not null default 'togo';

-- ---------------------------------------------------------------------------
-- Check-ins: one row per partner per day; a day "counts" when both showed up.
-- ---------------------------------------------------------------------------
create table checkins (
  couple_id uuid not null references couples (id) on delete cascade,
  user_id   uuid not null references users (id) on delete cascade,
  day       date not null default current_date,
  primary key (couple_id, user_id, day)
);

alter table checkins enable row level security;
create policy checkins_select on checkins for select
  using (couple_id in (select couple_id from couple_members where user_id = (select auth.uid())));
-- writes go through record_checkin() only

create function award_badge(p_couple uuid, p_key text) returns text[]
language plpgsql security definer set search_path = public as $$
begin
  insert into milestones (couple_id, badge_key) values (p_couple, p_key)
  on conflict (couple_id, badge_key) do nothing;
  if found then
    return array[p_key];
  end if;
  return '{}';
end;
$$;
revoke execute on function award_badge(uuid, text) from public;

/**
 * Called when the app opens. Records today's presence, computes the
 * both-partner flame streak (forgiving: an incomplete today doesn't break a
 * streak alive yesterday), and awards any badges that are now due.
 */
create function record_checkin() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_couple  uuid := live_couple_id(auth.uid());
  v_streak  int := 0;
  v_days    int;
  v_target  int;
  v_awarded text[] := '{}';
begin
  if v_couple is null then
    return null;
  end if;

  insert into checkins (couple_id, user_id, day)
  values (v_couple, auth.uid(), current_date)
  on conflict do nothing;

  with complete_days as (
    select day from checkins
    where couple_id = v_couple and day <= current_date
    group by day
    having count(distinct user_id) = 2
  ),
  grouped as (
    select day, day + (row_number() over (order by day desc))::int as grp
    from complete_days
  )
  select coalesce((
    select count(*)::int from grouped
    where grp = (
      select grp from grouped
      where day >= current_date - 1
      order by day desc
      limit 1
    )
  ), 0)
  into v_streak;

  -- 打卡 flame badges: 3 / 7 / 30 consecutive both-in days (30 is the max).
  if v_streak >= 3 then v_awarded := v_awarded || award_badge(v_couple, 'checkin_3'); end if;
  if v_streak >= 7 then v_awarded := v_awarded || award_badge(v_couple, 'checkin_7'); end if;
  if v_streak >= 30 then v_awarded := v_awarded || award_badge(v_couple, 'checkin_30'); end if;

  -- Time-together ladder + the couple's own target.
  select (current_date - c.anniversary + 1), c.milestone_target
  into v_days, v_target
  from couples c
  where c.id = v_couple and c.anniversary is not null;

  if v_days is not null then
    if v_days >= 30 then v_awarded := v_awarded || award_badge(v_couple, 'month_1'); end if;
    if v_days >= 90 then v_awarded := v_awarded || award_badge(v_couple, 'month_3'); end if;
    if v_days >= 180 then v_awarded := v_awarded || award_badge(v_couple, 'month_6'); end if;
    if v_days >= 365 then v_awarded := v_awarded || award_badge(v_couple, 'year_1'); end if;
    if v_days >= 730 then v_awarded := v_awarded || award_badge(v_couple, 'year_2'); end if;
    if v_days >= 1095 then v_awarded := v_awarded || award_badge(v_couple, 'year_3'); end if;
    if v_target is not null and v_days >= v_target then
      v_awarded := v_awarded || award_badge(v_couple, 'target_' || v_target);
    end if;
  end if;

  return jsonb_build_object('streak', v_streak, 'awarded', to_jsonb(v_awarded));
end;
$$;

/** The couple picks their own next milestone (any number of days); null resets. */
create function set_milestone_target(p_days int) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_couple uuid := live_couple_id(auth.uid());
begin
  if v_couple is null then
    raise exception 'no_active_couple';
  end if;
  if p_days is not null and p_days <= 0 then
    raise exception 'invalid_target';
  end if;
  update couples set milestone_target = p_days
  where id = v_couple and status = 'active';
end;
$$;
