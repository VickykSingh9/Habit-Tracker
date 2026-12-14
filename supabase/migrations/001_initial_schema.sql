-- Habit Tracker v1 Initial Schema & Row-Level Security
-- Matches PRD + Phase 1-2 Spec (binary check-ins, schedule history, 2-day backfill, RLS)

create extension if not exists "pgcrypto";

-- 1. Users profile table (1:1 with auth.users)
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  name text not null default '',
  timezone text not null default 'UTC',
  theme text not null default 'system' check (theme in ('light', 'dark', 'system')),
  created_at timestamptz not null default now()
);

-- Automatically create a profile row when a user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (id, email, name, timezone)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(coalesce(new.email, ''), '@', 1)),
    coalesce(nullif(new.raw_user_meta_data->>'timezone', ''), 'UTC')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. Habits table
create table if not exists public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  icon text not null default 'sparkles',
  color text not null default '#10B981',
  schedule_days smallint[] not null default '{0,1,2,3,4,5,6}'
    check (
      cardinality(schedule_days) >= 1
      and schedule_days <@ array[0,1,2,3,4,5,6]::smallint[]
    ),
  reminder_time time,
  archived boolean not null default false,
  created_date date not null default current_date,
  created_at timestamptz not null default now()
);

create index if not exists idx_habits_user_archived on public.habits(user_id, archived);

-- 3. Schedule history table (preserves past schedules when a habit is edited)
create table if not exists public.habit_schedules (
  id uuid primary key default gen_random_uuid(),
  habit_id uuid not null references public.habits(id) on delete cascade,
  schedule_days smallint[] not null
    check (
      cardinality(schedule_days) >= 1
      and schedule_days <@ array[0,1,2,3,4,5,6]::smallint[]
    ),
  effective_from date not null,
  created_at timestamptz not null default now(),
  constraint uq_habit_schedules_effective unique (habit_id, effective_from)
);

create index if not exists idx_habit_schedules_lookup
  on public.habit_schedules(habit_id, effective_from desc);

-- Seed initial schedule snapshot when a habit is created
create or replace function public.seed_initial_habit_schedule()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.habit_schedules (habit_id, schedule_days, effective_from)
  values (new.id, new.schedule_days, new.created_date)
  on conflict (habit_id, effective_from) do nothing;
  return new;
end;
$$;

drop trigger if exists on_habit_created_seed_schedule on public.habits;
create trigger on_habit_created_seed_schedule
  after insert on public.habits
  for each row execute function public.seed_initial_habit_schedule();

-- 4. Check-ins table (unique (habit_id, date) prevents duplicates)
create table if not exists public.check_ins (
  id uuid primary key default gen_random_uuid(),
  habit_id uuid not null references public.habits(id) on delete cascade,
  date date not null,
  created_at timestamptz not null default now(),
  constraint uq_check_ins_habit_date unique (habit_id, date)
);

create index if not exists idx_check_ins_habit_date on public.check_ins(habit_id, date desc);

-- Helper: check if a date is within [today - 2, today] in the habit owner's timezone
create or replace function public.is_within_backfill_window(p_habit_id uuid, p_date date)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.habits h
    join public.users u on u.id = h.user_id
    where h.id = p_habit_id
      and h.user_id = auth.uid()
      and p_date between ((now() at time zone coalesce(nullif(u.timezone, ''), 'UTC'))::date - 2)
                     and ((now() at time zone coalesce(nullif(u.timezone, ''), 'UTC'))::date)
  );
$$;

revoke all on function public.is_within_backfill_window(uuid, date) from public;
grant execute on function public.is_within_backfill_window(uuid, date) to authenticated;

-- 5. Row-Level Security
alter table public.users enable row level security;
alter table public.habits enable row level security;
alter table public.habit_schedules enable row level security;
alter table public.check_ins enable row level security;

-- Users policies
drop policy if exists "users_select_own" on public.users;
create policy "users_select_own" on public.users
  for select to authenticated using ((select auth.uid()) = id);

drop policy if exists "users_insert_own" on public.users;
create policy "users_insert_own" on public.users
  for insert to authenticated with check ((select auth.uid()) = id);

drop policy if exists "users_update_own" on public.users;
create policy "users_update_own" on public.users
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

drop policy if exists "users_delete_own" on public.users;
create policy "users_delete_own" on public.users
  for delete to authenticated using ((select auth.uid()) = id);

-- Habits policies
drop policy if exists "habits_select_own" on public.habits;
create policy "habits_select_own" on public.habits
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "habits_insert_own" on public.habits;
create policy "habits_insert_own" on public.habits
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "habits_update_own" on public.habits;
create policy "habits_update_own" on public.habits
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "habits_delete_own" on public.habits;
create policy "habits_delete_own" on public.habits
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Habit schedules policies
drop policy if exists "habit_schedules_select_own" on public.habit_schedules;
create policy "habit_schedules_select_own" on public.habit_schedules
  for select to authenticated using (
    exists (select 1 from public.habits h where h.id = habit_id and h.user_id = (select auth.uid()))
  );

drop policy if exists "habit_schedules_insert_own" on public.habit_schedules;
create policy "habit_schedules_insert_own" on public.habit_schedules
  for insert to authenticated with check (
    exists (select 1 from public.habits h where h.id = habit_id and h.user_id = (select auth.uid()))
  );

drop policy if exists "habit_schedules_update_own" on public.habit_schedules;
create policy "habit_schedules_update_own" on public.habit_schedules
  for update to authenticated using (
    exists (select 1 from public.habits h where h.id = habit_id and h.user_id = (select auth.uid()))
  ) with check (
    exists (select 1 from public.habits h where h.id = habit_id and h.user_id = (select auth.uid()))
  );

drop policy if exists "habit_schedules_delete_own" on public.habit_schedules;
create policy "habit_schedules_delete_own" on public.habit_schedules
  for delete to authenticated using (
    exists (select 1 from public.habits h where h.id = habit_id and h.user_id = (select auth.uid()))
  );

-- Check-ins policies (enforce ownership + 2-day backfill window on write/delete)
drop policy if exists "check_ins_select_own" on public.check_ins;
create policy "check_ins_select_own" on public.check_ins
  for select to authenticated using (
    exists (select 1 from public.habits h where h.id = habit_id and h.user_id = (select auth.uid()))
  );

drop policy if exists "check_ins_insert_own" on public.check_ins;
create policy "check_ins_insert_own" on public.check_ins
  for insert to authenticated with check (public.is_within_backfill_window(habit_id, date));

drop policy if exists "check_ins_update_own" on public.check_ins;
create policy "check_ins_update_own" on public.check_ins
  for update to authenticated
  using (public.is_within_backfill_window(habit_id, date))
  with check (public.is_within_backfill_window(habit_id, date));

drop policy if exists "check_ins_delete_own" on public.check_ins;
create policy "check_ins_delete_own" on public.check_ins
  for delete to authenticated using (public.is_within_backfill_window(habit_id, date));

-- 6. Self-service account deletion RPC
create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;
  delete from auth.users where id = v_uid;
end;
$$;

revoke all on function public.delete_own_account() from public;
grant execute on function public.delete_own_account() to authenticated;
