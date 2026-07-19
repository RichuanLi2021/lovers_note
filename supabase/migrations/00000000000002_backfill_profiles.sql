-- Backfill public.users for accounts created before the on_auth_user_created
-- trigger existed (idempotent).
insert into public.users (id, display_name)
select
  au.id,
  coalesce(nullif(au.raw_user_meta_data ->> 'display_name', ''), split_part(au.email, '@', 1))
from auth.users au
left join public.users u on u.id = au.id
where u.id is null;
