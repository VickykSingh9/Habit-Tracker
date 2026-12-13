# Habit Tracker — Phase 1 & 2 Specification

## 1. Frozen Version 1 Scope (Phase 1)

- **Target Users**: Students and young professionals building daily/weekly routines (study, exercise, reading, sleep).
- **Core Goal**: Log a day in under 10 seconds (1-tap check & undo), create first habit in under 1 minute, zero lost or duplicate check-ins.
- **Tracking Model**: Binary (**Done / Not Done**) only.
- **Schedule Edit Rule**: Updating a habit's `schedule_days` applies from **today forward**; past days remain evaluated against the schedule active on those dates via `habit_schedules` history.
- **Out of Scope for v1**: Social feeds, leaderboards, wearable sync, payments, AI coaching, numeric count targets.

### Must-Have Features (v1 Core)
1. **Authentication**: Email/password and Google OAuth via Supabase Auth, plus a local **Demo Mode** fallback when Supabase credentials are not configured.
2. **Manage Habits**: Create, edit, archive/unarchive, and delete habits (name, icon, color, daily or chosen weekdays, optional reminder time).
3. **Today View**: Displays only habits scheduled for the selected day (Today, Yesterday, or 2 days ago), progress bar, 1-tap check & undo, and quick add button.
4. **Streaks**: Instant calculation of Current Streak and Best Streak from check-ins and schedule history.
5. **History (Habit Detail)**: Monthly calendar showing Done, Missed, Unscheduled, and Pending (Today) states, plus Weekly/Monthly/All-time completion rates.
6. **Settings**: Time zone preference, theme (Light/Dark), archived habits management, CSV/JSON export, and account deletion.

---

## 2. Screen Flows & Visual Design (Phase 2)

### Five Core Screens
1. **Sign In / Onboarding**: Clean card with Email/Password, Google Sign-In, and "Try Demo Mode". First-time users with 0 habits see quick-start templates + 1-minute creation flow.
2. **Today**: Top date bar (`Today`, `Yesterday`, `2d ago`), daily progress bar, due habits list with 1-tap check/undo, floating `+` add button.
3. **Add / Edit Habit Modal**: Name input, icon grid, color swatches, Daily vs. Custom Weekdays toggle (`Mon–Sun`), optional reminder time, Archive/Delete controls.
4. **Habit Detail**: Header with habit badge & Edit trigger, Current & Best Streak cards, Weekly/Monthly completion stats, interactive Monthly Calendar.
5. **Settings**: Profile/Auth status, Time zone picker, Theme toggle, Archived habits drawer/list, CSV Export, Account deletion with confirmation.

### Visual Direction
- **Layout**: Mobile-first (`360px` minimum width, single-column `max-w-xl` centered container with bottom navigation on mobile and clean top/side header on desktop).
- **Typography**: Clean geometric sans (`Plus Jakarta Sans` / `Inter` fallback) with tabular numerals for streaks and percentages.
- **Palette**: Warm alabaster light surface (`#F8F9FA`) / deep slate dark mode (`#0F172A`), crisp card surfaces, emerald (`#10B981`) for completion, amber (`#F59E0B`) for active streaks, plus 8 curated habit accent colors.

---

## 3. Database Schema & Streak Rules (Phase 2)

### Tables (PostgreSQL / Supabase)
- `users`: `id (uuid PK, refs auth.users)`, `email`, `name`, `timezone (text, default 'UTC')`, `theme (text, default 'system')`, `created_at`
- `habits`: `id (uuid PK)`, `user_id (uuid FK -> users.id)`, `name`, `icon`, `color`, `schedule_days (smallint[])`, `reminder_time (time nullable)`, `archived (boolean default false)`, `created_date (date)`, `created_at`
- `habit_schedules`: `id (uuid PK)`, `habit_id (uuid FK -> habits.id)`, `schedule_days (smallint[])`, `effective_from (date)`, `created_at` — Unique on `(habit_id, effective_from)` so editing a schedule today updates today's snapshot and preserves earlier snapshots.
- `check_ins`: `id (uuid PK)`, `habit_id (uuid FK -> habits.id)`, `date (date)`, `created_at` — Unique on `(habit_id, date)` to prevent duplicate check-ins.

### Streak & Completion Rate Rules
1. **Weekday Indexing**: `0 = Sunday, 1 = Monday, ..., 6 = Saturday` (matches JavaScript `Date.prototype.getDay()`).
2. **Schedule Lookup for Date `D`**:
   - If `D < habit.created_date`, the habit did not exist yet (neither scheduled nor missed).
   - Otherwise, pick the `habit_schedules` row with the greatest `effective_from <= D` (or fallback to the earliest row if created on `created_date`).
   - Habit is **due on `D`** iff `weekday(D)` is in that row's `schedule_days`.
3. **Unscheduled Days**: Never break a streak and are excluded from completion rate denominators.
4. **Today Grace Rule**: `today` (in the user's configured `timezone`) does **not** count as missed until the day ends.
   - **Current Streak**: Walk backward from `yesterday`: count consecutive due days that have a check-in, stopping at the first due day without a check-in. If `today` is due and checked in, add `+1` (or if `today` is not due yet checked in, don't break). Wait: if `today` is due and NOT checked in yet, the streak earned up through `yesterday` remains intact!
   - **Best Streak**: Scan all dates from `habit.created_date` through `today`. Skip unscheduled days. For scheduled days: increment `running` on check-in; reset `running = 0` on missed past scheduled days (`date < today`). Track `max(best, running)`.
5. **Backfill Window**: Users can add/remove check-ins only for `today`, `today - 1 day`, and `today - 2 days` (`[today - 2, today]`).
6. **Completion Rate**: `completed_due_days / total_due_days` over the period (e.g., current week Mon–Sun or current month), where `today` is included in `total_due_days` only if checked in (or once the day has ended), so an unchecked morning doesn't falsely show a miss.
