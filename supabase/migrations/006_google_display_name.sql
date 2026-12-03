-- 006_google_display_name.sql: Google sign-in sends the user's name as 'full_name'
-- (or 'name'), not 'display_name'. Use whichever is present for the new profile.
-- The role stays hard-coded to 'customer', exactly as in 002.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data ->> 'display_name',
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      ''
    )
  );

  insert into public.user_roles (user_id, role)
  values (new.id, 'customer');

  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
