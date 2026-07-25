-- One-off cleanup: uploads made before the base64 upload fix were written as
-- 0-byte files (React Native's fetch(uri).arrayBuffer() returns empty for
-- local files). They exist but render as nothing. Remove them and null every
-- reference so the app shows clean placeholders instead of invisible images.
do $$
declare
  r record;
begin
  for r in
    select id, name
    from storage.objects
    where bucket_id = 'moments'
      and coalesce((metadata ->> 'size')::bigint, 0) = 0
  loop
    delete from moments where storage_path = r.name;
    update couple_places set photo_path = null where photo_path = r.name;
    update couples set background_path = null where background_path = r.name;
    delete from storage.objects where id = r.id;
  end loop;

  for r in
    select id, name
    from storage.objects
    where bucket_id = 'avatars'
      and coalesce((metadata ->> 'size')::bigint, 0) = 0
  loop
    update users set avatar_url = null where avatar_url like '%' || r.name;
    delete from storage.objects where id = r.id;
  end loop;
exception
  when insufficient_privilege then
    raise notice 'Skipped empty-upload purge (insufficient privilege on storage.objects).';
end;
$$;
