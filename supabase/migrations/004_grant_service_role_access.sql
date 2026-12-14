-- Grant explicit service_role privileges for server-side /api/send-reminders Cron function
grant all on table public.users to service_role;
grant all on table public.habits to service_role;
grant all on table public.check_ins to service_role;
grant all on table public.push_subscriptions to service_role;
grant all on table public.reminder_logs to service_role;
