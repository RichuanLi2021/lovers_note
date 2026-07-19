-- Zone background photo (couple-shared), partner-preference notebook,
-- and a public avatars bucket for profile photos.

alter table couples add column background_path text;

-- The couple sets their Zone background through this RPC (couples table has
-- no direct update policy).
create function set_zone_background(p_path text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_couple_id uuid := live_couple_id(auth.uid());
begin
  if v_couple_id is null then
    raise exception 'no_active_couple';
  end if;
  update couples set background_path = p_path
  where id = v_couple_id and status = 'active';
end;
$$;

-- Notebook about each partner: likes, dislikes, allergies, hobbies, idols…
create table preference_notes (
  id         uuid primary key default gen_random_uuid(),
  couple_id  uuid not null references couples (id) on delete cascade,
  about_user uuid not null references users (id) on delete cascade,
  category   text not null default 'other',
  body       text not null,
  created_by uuid not null references users (id),
  created_at timestamptz not null default now()
);
create index preference_notes_couple_idx on preference_notes (couple_id, about_user);

alter table preference_notes enable row level security;

create policy preference_notes_select on preference_notes for select
  using (is_couple_member(couple_id));
create policy preference_notes_insert on preference_notes for insert
  with check (is_couple_member(couple_id) and couple_is_writable(couple_id) and created_by = auth.uid());
create policy preference_notes_update on preference_notes for update
  using (is_couple_member(couple_id) and couple_is_writable(couple_id));
create policy preference_notes_delete on preference_notes for delete
  using (is_couple_member(couple_id) and couple_is_writable(couple_id));

-- Public avatars bucket: anyone can view, each user manages their own folder.
do $$
begin
  insert into storage.buckets (id, name, public)
  values ('avatars', 'avatars', true)
  on conflict (id) do nothing;

  create policy avatars_select on storage.objects for select
    using (bucket_id = 'avatars');
  create policy avatars_insert on storage.objects for insert
    with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
  create policy avatars_update on storage.objects for update
    using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
  create policy avatars_delete on storage.objects for delete
    using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
exception
  when insufficient_privilege then
    raise notice 'Skipped avatars bucket/policies (insufficient privilege) — create via Dashboard → Storage.';
end;
$$;
