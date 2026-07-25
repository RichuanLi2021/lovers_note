-- Phase 3 · community layer: couples' public hearts aggregated into a
-- best-of list. Aggregates only — no names, no couple identities exposed.
create function top_places(p_limit int default 20)
returns table (
  place_id     uuid,
  name         text,
  category     text,
  avg_hearts   numeric,
  couple_count bigint,
  saved        boolean
)
language sql stable security definer set search_path = public as $$
  with agg as (
    select r.place_id,
           round(avg(r.stars)::numeric, 1) as avg_hearts,
           count(distinct r.couple_id) as couple_count
    from reviews r
    where r.is_public and r.moderation = 'approved'
    group by r.place_id
  )
  select p.id, p.name, p.category, a.avg_hearts, a.couple_count,
         exists (
           select 1
           from couple_places cp
           join couple_members cm
             on cm.couple_id = cp.couple_id and cm.user_id = auth.uid()
           where cp.place_id = p.id
         ) as saved
  from agg a
  join places p on p.id = a.place_id
  order by a.avg_hearts desc, a.couple_count desc, p.name
  limit greatest(coalesce(p_limit, 20), 1);
$$;
