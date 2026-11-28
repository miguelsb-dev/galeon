-- Grants for Supabase roles (fixes "permission denied for table …")
grant usage on schema public to postgres, anon, authenticated, service_role;

grant select, insert, update, delete on table public.profiles to anon, authenticated, service_role;
grant select, insert, update, delete on table public.friendships to anon, authenticated, service_role;
grant select, insert, update, delete on table public.messages to anon, authenticated, service_role;
grant select, insert, update, delete on table public.presence to anon, authenticated, service_role;

grant usage, select on all sequences in schema public to anon, authenticated, service_role;
