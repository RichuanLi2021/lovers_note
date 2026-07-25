-- Dev-only data fix: make partner-test@example.com the partner in
-- dev-tester1@example.com's live couple, preserving that couple's data.
-- No-ops on any database where these test accounts don't exist.
do $$
declare
  v_tester uuid;
  v_partner uuid;
  v_couple uuid;
begin
  select id into v_tester from auth.users where email = 'dev-tester1@example.com';
  select id into v_partner from auth.users where email = 'partner-test@example.com';
  if v_tester is null or v_partner is null then
    raise notice 'dev pairing skipped: test accounts not found';
    return;
  end if;

  -- Drop any live couple partner-test is in (except the tester's own).
  delete from couples
  where id in (
    select cm.couple_id
    from couple_members cm
    join couples c on c.id = cm.couple_id
    where cm.user_id = v_partner and c.status in ('active', 'last_chapter')
  )
  and id not in (select couple_id from couple_members where user_id = v_tester);

  select cm.couple_id into v_couple
  from couple_members cm
  join couples c on c.id = cm.couple_id
  where cm.user_id = v_tester and c.status in ('active', 'last_chapter')
  limit 1;

  if v_couple is null then
    insert into couples (mode) values ('lovers') returning id into v_couple;
    insert into couple_members (couple_id, user_id) values (v_couple, v_tester), (v_couple, v_partner);
  elsif not exists (
    select 1 from couple_members where couple_id = v_couple and user_id = v_partner
  ) then
    -- Swap the old partner out, keep every couple_id-scoped row intact.
    update couple_members set user_id = v_partner
    where couple_id = v_couple and user_id <> v_tester;
  end if;
end;
$$;
