-- Security fix: award_badge() and refresh_top_places() were reachable from the
-- client. Both are SECURITY DEFINER and award_badge takes an arbitrary
-- couple_id, so any signed-in user could write badges into ANY couple.
--
-- Revoking from `public` alone is not enough on Supabase: the platform grants
-- EXECUTE on new public-schema functions to `anon` and `authenticated` through
-- default privileges, and those grants survive a PUBLIC revoke. Both must go.

revoke execute on function award_badge(uuid, text) from public, anon, authenticated;
revoke execute on function refresh_top_places() from public, anon, authenticated;

-- Re-assert the earlier lockdowns against the same default-privilege path.
revoke execute on function send_push(uuid[], text, text) from public, anon, authenticated;
revoke execute on function partner_ids(uuid, uuid) from public, anon, authenticated;
revoke execute on function actor_name(uuid) from public, anon, authenticated;
revoke execute on function todays_question_id(uuid) from public, anon, authenticated;
revoke execute on function daily_streak(uuid) from public, anon, authenticated;
revoke execute on function generate_invite_code() from public, anon, authenticated;
revoke execute on function finalize_end_of_story() from public, anon, authenticated;
revoke execute on function award_time_milestones() from public, anon, authenticated;

-- Remove any badge written through the hole (keys the engine never emits).
delete from milestones
where badge_key not like 'days\_%'
  and badge_key not like 'month\_%'
  and badge_key not like 'year\_%'
  and badge_key not like 'checkin\_%'
  and badge_key not like 'target\_%';
