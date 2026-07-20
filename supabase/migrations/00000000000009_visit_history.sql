-- Visits become a fact separate from the plan lifecycle: a couple can revisit
-- a place they've been to, so being "been there" must not overwrite an open
-- proposal. visited_at now means "last visit"; visit_count tracks how many.
alter table couple_places add column visit_count int not null default 0;

update couple_places set visit_count = 1 where status = 'been_there' and visit_count = 0;
