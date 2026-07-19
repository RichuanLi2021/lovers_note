-- Fix 42702 in generate_invite_code(): the local variable was named `code`,
-- making the bare reference in `where invites.code = code` ambiguous between
-- the variable and the column. Renamed to v_code.
create or replace function generate_invite_code() returns text
language plpgsql as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_code text;
begin
  loop
    v_code := (
      select string_agg(substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1), '')
      from generate_series(1, 6)
    );
    exit when not exists (select 1 from invites where invites.code = v_code);
  end loop;
  return v_code;
end;
$$;
