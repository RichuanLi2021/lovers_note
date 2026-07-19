-- Mutual-agreement plans: a place becomes 'pending' when one partner proposes
-- a date; it moves to 'planned' only when the other partner confirms.
-- Also: an address per place entry so the route arrow can navigate precisely.
alter type place_visit_status add value if not exists 'pending';

alter table couple_places add column address text;
alter table couple_places add column proposed_by uuid references users (id);
