-- Visit log: one row per actual visit, so the detail screen can show the
-- full history (most recent first) and a mistaken "Yes, we did" can be
-- undone precisely. couple_places.visit_count / visited_at stay as
-- denormalized fast-path fields maintained by the app.
create table place_visits (
  id              uuid primary key default gen_random_uuid(),
  couple_id       uuid not null references couples (id) on delete cascade,
  couple_place_id uuid not null references couple_places (id) on delete cascade,
  visited_on      date not null default current_date,
  recorded_by     uuid not null references users (id),
  created_at      timestamptz not null default now()
);
create index place_visits_place_idx on place_visits (couple_place_id, visited_on desc);

alter table place_visits enable row level security;

create policy place_visits_select on place_visits for select
  using (is_couple_member(couple_id));
create policy place_visits_insert on place_visits for insert
  with check (is_couple_member(couple_id) and couple_is_writable(couple_id) and recorded_by = auth.uid());
create policy place_visits_delete on place_visits for delete
  using (is_couple_member(couple_id) and couple_is_writable(couple_id));

-- Backfill: one log row per already-visited entry (best available date).
insert into place_visits (couple_id, couple_place_id, visited_on, recorded_by)
select couple_id, id, coalesce(visited_at, current_date), created_by
from couple_places
where visit_count > 0;
