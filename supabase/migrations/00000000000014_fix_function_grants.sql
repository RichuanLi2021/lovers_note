-- Follow-up to 13: revoking from anon/authenticated is not enough — functions
-- are EXECUTE-granted to PUBLIC by default, which those roles inherit.
-- Internal helpers must not be client-callable at all.
revoke execute on function send_push(uuid[], text, text) from public;
revoke execute on function partner_ids(uuid, uuid) from public;
revoke execute on function actor_name(uuid) from public;
revoke execute on function todays_question_id(uuid) from public;
revoke execute on function daily_streak(uuid) from public;
revoke execute on function generate_invite_code() from public;
revoke execute on function finalize_end_of_story() from public;
revoke execute on function award_time_milestones() from public;
