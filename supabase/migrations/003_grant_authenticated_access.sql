-- Phase 3/6 Fix: Explicit Postgres table privileges for the authenticated role
-- Required when Supabase Data API does not auto-grant privileges on new public tables.
-- Row-Level Security (RLS) still restricts every row to auth.uid().

grant usage on schema public to anon, authenticated;

grant select, insert, update, delete on table public.users to authenticated;
grant select, insert, update, delete on table public.habits to authenticated;
grant select, insert, update, delete on table public.habit_schedules to authenticated;
grant select, insert, update, delete on table public.check_ins to authenticated;
grant select, insert, update, delete on table public.push_subscriptions to authenticated;

grant execute on function public.is_within_backfill_window(uuid, date) to authenticated;
grant execute on function public.delete_own_account() to authenticated;
