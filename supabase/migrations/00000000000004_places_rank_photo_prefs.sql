-- Proposal-04 build-out: drag ranking + place photos + per-user card color.
alter table couple_places add column position double precision not null default 0;
alter table couple_places add column photo_path text;
alter table users add column card_color text not null default 'blush';
