-- Phase 2 · the daily spark:
--   1. security: push helpers are trigger-internal, not client-callable
--   2. daily question with locked reveal + forgiving couple-level streak
--   3. solo space: an invite creates the couple immediately, so the inviter
--      can seed places/todos/moments before their person joins

-- ---------------------------------------------------------------------------
-- 1 · Lock down notification helpers (defense in depth)
-- ---------------------------------------------------------------------------
revoke execute on function send_push(uuid[], text, text) from anon, authenticated;
revoke execute on function partner_ids(uuid, uuid) from anon, authenticated;
revoke execute on function actor_name(uuid) from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2 · Daily question
-- ---------------------------------------------------------------------------
create table daily_questions (
  id     serial primary key,
  prompt text not null
);
alter table daily_questions enable row level security;
create policy daily_questions_select on daily_questions for select
  using (auth.uid() is not null);

insert into daily_questions (prompt) values
  ('What made you smile today?'),
  ('What''s a tiny thing I do that you secretly love?'),
  ('If we had a free weekend and no budget limit, where are we going?'),
  ('What song reminds you of us right now?'),
  ('What''s your favorite photo of the two of us, and why?'),
  ('What did you think the first time you saw me?'),
  ('What''s one thing you want us to try together this month?'),
  ('Coffee date or midnight snack run — and why?'),
  ('What''s something I taught you without realizing it?'),
  ('Which of our dates would you relive tomorrow?'),
  ('What''s a food you''d never share — even with me?'),
  ('When did you last feel really proud of me?'),
  ('What''s our most ridiculous inside joke?'),
  ('If our love story were a movie, what would it be called?'),
  ('What''s one thing you were nervous to tell me early on?'),
  ('What do I do when I think no one''s watching?'),
  ('Which city should we grow old in?'),
  ('What''s the best gift I''ve ever given you — big or tiny?'),
  ('What smell instantly reminds you of me?'),
  ('What''s a habit of mine you''ve started copying?'),
  ('If we opened a little shop together, what would we sell?'),
  ('What''s your favorite way I say I love you without words?'),
  ('What was your first impression of my friends?'),
  ('What''s one adventure on your bucket list for us?'),
  ('When do I look most attractive to you?'),
  ('What''s a small kindness I did that you never mentioned?'),
  ('If we could teleport anywhere for dinner tonight, where?'),
  ('What''s the hardest thing we''ve gotten through together?'),
  ('What nickname would you give me if you had to pick a new one?'),
  ('What''s something you want to be asked more often?'),
  ('Which meal that we''ve shared do you still think about?'),
  ('What''s your favorite ordinary moment with me?'),
  ('If I were a dessert, which one would I be?'),
  ('What''s one dream you''ve never said out loud?'),
  ('What do you hope never changes about us?'),
  ('What''s the most spontaneous thing we''ve done?'),
  ('When did you know this was something real?'),
  ('What''s a skill you''d love us to learn together?'),
  ('What tiny detail about me did you notice first?'),
  ('If we had a theme song that played when we entered rooms, what is it?'),
  ('What''s your favorite thing to do with me on a lazy Sunday?'),
  ('What''s one way I''ve changed you for the better?'),
  ('Which fictional couple are we most like?'),
  ('What would you cook for me if you had to impress me tonight?'),
  ('What''s a place we''ve been that you want to go back to?'),
  ('What worry melts away when we''re together?'),
  ('If we buried a time capsule today, what one thing goes in it?'),
  ('What''s the funniest thing I''ve ever said half-asleep?'),
  ('What tradition should we start, just the two of us?'),
  ('What''s one thing about your day you haven''t told me yet?'),
  ('How do you want to be comforted on a terrible day?'),
  ('What''s my most confusing habit?'),
  ('What''s a compliment you''ve been meaning to give me?'),
  ('If today repeated forever, what one thing should we do in it?'),
  ('What''s something new you want to know about me?'),
  ('Which of my outfits is your favorite?'),
  ('What are you looking forward to most in our next year?'),
  ('What''s the bravest thing you''ve seen me do?'),
  ('If we swapped phones for a day, what would surprise me?'),
  ('What made you feel loved this week?');

create table daily_answers (
  id            uuid primary key default gen_random_uuid(),
  couple_id     uuid not null references couples (id) on delete cascade,
  question_date date not null,
  question_id   int not null references daily_questions (id),
  user_id       uuid not null references users (id) on delete cascade,
  body          text not null,
  created_at    timestamptz not null default now(),
  unique (couple_id, question_date, user_id)
);
create index daily_answers_couple_idx on daily_answers (couple_id, question_date desc);

alter table daily_answers enable row level security;
-- Members can see rows (needed for realtime); the app reads through
-- get_daily_state(), which enforces the both-must-answer reveal.
create policy daily_answers_select on daily_answers for select
  using (is_couple_member(couple_id));
-- Writes go through answer_daily() only.

create function todays_question_id(p_couple uuid) returns int
language sql stable security definer set search_path = public as $$
  select id from daily_questions
  order by id
  offset abs(hashtext(p_couple::text || current_date::text)) % greatest((select count(*) from daily_questions), 1)
  limit 1;
$$;
revoke execute on function todays_question_id(uuid) from anon, authenticated;

-- Forgiving couple streak: consecutive days BOTH answered; an incomplete
-- today doesn't break it (yesterday keeps it alive).
create function daily_streak(p_couple uuid) returns int
language plpgsql stable security definer set search_path = public as $$
declare
  d date := current_date;
  n int := 0;
begin
  if not exists (
    select 1 from daily_answers
    where couple_id = p_couple and question_date = d
    having count(distinct user_id) = 2
  ) then
    d := d - 1;
  end if;
  while exists (
    select 1 from daily_answers
    where couple_id = p_couple and question_date = d
    having count(distinct user_id) = 2
  ) loop
    n := n + 1;
    d := d - 1;
  end loop;
  return n;
end;
$$;
revoke execute on function daily_streak(uuid) from anon, authenticated;

create function get_daily_state() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_couple uuid := live_couple_id(auth.uid());
  v_qid int;
  v_prompt text;
  v_mine text;
  v_partner_answered boolean;
  v_partner_body text;
begin
  if v_couple is null then
    return null;
  end if;

  v_qid := todays_question_id(v_couple);
  select prompt into v_prompt from daily_questions where id = v_qid;

  select body into v_mine
  from daily_answers
  where couple_id = v_couple and question_date = current_date and user_id = auth.uid();

  select exists (
    select 1 from daily_answers
    where couple_id = v_couple and question_date = current_date and user_id <> auth.uid()
  ) into v_partner_answered;

  -- The locked reveal: their answer exists only once yours does.
  if v_mine is not null and v_partner_answered then
    select body into v_partner_body
    from daily_answers
    where couple_id = v_couple and question_date = current_date and user_id <> auth.uid();
  end if;

  return jsonb_build_object(
    'date', current_date,
    'question_id', v_qid,
    'prompt', v_prompt,
    'my_answer', v_mine,
    'partner_answered', v_partner_answered,
    'partner_answer', v_partner_body,
    'streak', daily_streak(v_couple)
  );
end;
$$;

create function answer_daily(p_body text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_couple uuid := live_couple_id(auth.uid());
  v_body text := trim(p_body);
  v_partner_answered boolean;
begin
  if v_couple is null then
    raise exception 'no_active_couple';
  end if;
  if v_body is null or v_body = '' then
    raise exception 'empty_answer';
  end if;
  if exists (
    select 1 from daily_answers
    where couple_id = v_couple and question_date = current_date and user_id = auth.uid()
  ) then
    raise exception 'already_answered';
  end if;

  insert into daily_answers (couple_id, question_date, question_id, user_id, body)
  values (v_couple, current_date, todays_question_id(v_couple), auth.uid(), v_body);

  select exists (
    select 1 from daily_answers
    where couple_id = v_couple and question_date = current_date and user_id <> auth.uid()
  ) into v_partner_answered;

  -- The reveal mechanic doing its retention job.
  if v_partner_answered then
    perform send_push(partner_ids(v_couple, auth.uid()),
      actor_name(auth.uid()) || ' answered — unlocked 💬', 'Today''s answers are open for both of you');
  else
    perform send_push(partner_ids(v_couple, auth.uid()),
      actor_name(auth.uid()) || ' answered today''s question 👀', 'Answer yours to unlock theirs');
  end if;

  return get_daily_state();
end;
$$;

alter publication supabase_realtime add table daily_answers;

-- ---------------------------------------------------------------------------
-- 3 · Solo space: invites carry their couple; claiming joins it
-- ---------------------------------------------------------------------------
alter table invites add column couple_id uuid references couples (id) on delete cascade;

create or replace function create_invite(p_mode couple_mode default 'lovers') returns invites
language plpgsql security definer set search_path = public as $$
declare
  v_invite invites;
  v_couple uuid;
  v_members int;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  v_couple := live_couple_id(auth.uid());
  if v_couple is not null then
    select count(*) into v_members from couple_members where couple_id = v_couple;
    if v_members >= 2 then
      raise exception 'already_paired';
    end if;
    -- Reuse the solo space; align its mode with this invite.
    update couples set mode = p_mode where id = v_couple;
  else
    insert into couples (mode) values (p_mode) returning id into v_couple;
    insert into couple_members (couple_id, user_id) values (v_couple, auth.uid());
  end if;

  update invites set expires_at = now()
  where inviter_id = auth.uid() and claimed_by is null and expires_at > now();

  insert into invites (code, inviter_id, proposed_mode, couple_id)
  values (generate_invite_code(), auth.uid(), p_mode, v_couple)
  returning * into v_invite;

  return v_invite;
end;
$$;

create or replace function claim_invite(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_invite invites;
  v_couple_id uuid;
  v_members int;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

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
    raise exception 'invite_not_found';
  end if;
  if live_couple_id(auth.uid()) is not null then
    raise exception 'already_paired';
  end if;

  if v_invite.couple_id is not null then
    -- Solo space: join the couple the inviter already lives in.
    select count(*) into v_members from couple_members where couple_id = v_invite.couple_id;
    if v_members <> 1 then
      raise exception 'inviter_already_paired';
    end if;
    if not exists (select 1 from couples where id = v_invite.couple_id and status = 'active') then
      raise exception 'invite_expired';
    end if;
    v_couple_id := v_invite.couple_id;
    insert into couple_members (couple_id, user_id) values (v_couple_id, auth.uid());
  else
    -- Legacy invite (pre-solo-space): create the couple for both now.
    if live_couple_id(v_invite.inviter_id) is not null then
      raise exception 'inviter_already_paired';
    end if;
    insert into couples (mode) values (v_invite.proposed_mode)
    returning id into v_couple_id;
    insert into couple_members (couple_id, user_id) values
      (v_couple_id, v_invite.inviter_id),
      (v_couple_id, auth.uid());
  end if;

  update invites
  set claimed_by = auth.uid(), claimed_at = now()
  where id = v_invite.id;

  return v_couple_id;
end;
$$;
