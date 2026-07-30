-- Read receipts for to-do notes.
--
-- The indicator next to a creator's name has three states, and the hollow one
-- can't be derived from the notes alone — it needs to know whether the OTHER
-- partner has opened the thread since the latest note was written:
--   (nothing)      no notes on this to-do
--   ● filled green the newest note has not been read by its recipient
--   ○ hollow green the newest note has been read
create table todo_note_reads (
  couple_id    uuid not null references couples (id) on delete cascade,
  todo_id      uuid not null references todos (id) on delete cascade,
  user_id      uuid not null references users (id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (todo_id, user_id)
);
create index todo_note_reads_couple_idx on todo_note_reads (couple_id);

alter table todo_note_reads enable row level security;

-- Both partners can see each other's read state — that is the whole point of
-- a receipt — but you may only write your own.
create policy todo_note_reads_select on todo_note_reads for select
  using (couple_id in (select couple_id from couple_members where user_id = (select auth.uid())));

create policy todo_note_reads_insert on todo_note_reads for insert
  with check (
    user_id = (select auth.uid())
    and couple_id in (select couple_id from couple_members where user_id = (select auth.uid()))
  );

create policy todo_note_reads_update on todo_note_reads for update
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

alter publication supabase_realtime add table todo_note_reads;
