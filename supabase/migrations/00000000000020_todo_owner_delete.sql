-- To-dos are shared for viewing and checking off, but only the partner who
-- created one may delete it. Previously any couple member could delete any
-- to-do; the new UI hides the action, but a client guard is cosmetic — the
-- rule belongs here.
drop policy if exists todos_delete on todos;
create policy todos_delete on todos for delete
  using (
    created_by = (select auth.uid())
    and couple_id in (select couple_id from couple_members where user_id = (select auth.uid()))
    and exists (select 1 from couples c where c.id = couple_id and c.status = 'active')
  );
