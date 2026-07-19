-- Re-heal: recreate public.users rows for any auth users whose profile row
-- was deleted manually (idempotent — same backfill as migration 0002).
insert into public.users (id, display_name)
select
  au.id,
  coalesce(
    nullif(au.raw_user_meta_data ->> 'display_name', ''),
    nullif(split_part(coalesce(au.email, ''), '@', 1), ''),
    nullif(au.phone, ''),
    'Someone'
  )
from auth.users au
left join public.users u on u.id = au.id
where u.id is null;
