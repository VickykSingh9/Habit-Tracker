# Cadence — Habit Tracker

A fast, mobile-first PWA habit tracker built with **React**, **Vite**, **TypeScript**, **Tailwind CSS**, **Supabase**, and **Vercel Functions**. Designed so logging a day takes under 10 seconds with 1-tap check & undo.

## Implemented Scope (Phases 1–8)

- **Auth & Local Demo Mode**: Email/password and Google OAuth via Supabase Auth, plus an instant local Demo Mode backed by `localStorage` when `.env.local` is unconfigured.
- **Today View**: Due-only daily habit list, `Today` / `Yesterday` / `2 days ago` 2-day backfill switcher, daily progress bar, and optimistic 1-tap check & undo.
- **Habit Management**: Add, edit, archive/unarchive, and delete habits with icon, color, daily or custom weekdays, and optional reminder time.
- **Forward-Only Schedule History**: Editing a habit's scheduled weekdays preserves past evaluations under their original schedule via `habit_schedules`.
- **Streaks & Statistics**: Current and best streaks (unscheduled-day protection + today grace rule), overall weekly & monthly completion rates on the Habits tab, and an interactive monthly calendar per habit.
- **PWA, Push Notifications & Reminders**: Installable manifest + Service Worker (`public/sw.js`), iOS Add-to-Home-Screen guidance, Web Push subscription storage, in-session reminder checks, and a Vercel Cron function (`api/send-reminders.ts`).
- **Polish & Launch Readiness**: Offline indicator banner, loading skeletons, React `ErrorBoundary`, lightweight client error telemetry (`src/lib/telemetry.ts`), CSV export, feedback link, and account deletion.

## Quick Start (Local Demo Mode)

```bash
npm install
npm run dev
```

Open the local URL and click **Launch Demo Mode** to explore immediately with pre-seeded habits, or clear/customize habits as needed.

## Cloud Setup (Supabase + Web Push + Vercel)

1. **Database & Row-Level Security**
   Create a Supabase project and execute both migrations in the Supabase SQL Editor:
   - [supabase/migrations/001_initial_schema.sql](supabase/migrations/001_initial_schema.sql)
   - [supabase/migrations/002_push_subscriptions.sql](supabase/migrations/002_push_subscriptions.sql)

2. **Authentication**
   In Supabase **Authentication -> Providers**, enable Email and optionally Google OAuth (set your site URL and redirect URL to your local/Vercel domain).

3. **VAPID Keys for Web Push**
   Generate a VAPID key pair once:
   ```bash
   npx web-push generate-vapid-keys
   ```

4. **Environment Variables**
   Copy `.env.example` to `.env.local` (and configure the same values in Vercel Project Settings):
   - Client (`VITE_*`): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_VAPID_PUBLIC_KEY`, optional `VITE_FEEDBACK_URL` / `VITE_ERROR_WEBHOOK_URL`
   - Server (Vercel Functions): `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `CRON_SECRET`

5. **Vercel Deployment & Reminders Cron**
   - [vercel.json](vercel.json) configures SPA routing and a daily cron (`0 9 * * *` compatible with Vercel Hobby) calling `/api/send-reminders`.
   - On Vercel Pro (or via an external scheduler calling `/api/send-reminders` with `Authorization: Bearer <CRON_SECRET>`), you can adjust the schedule to `*/15 * * * *` for 15-minute reminder precision.

## Scripts

- `npm run dev` — Start Vite development server
- `npm test` — Run Vitest unit tests (`dates`, `streaks`, and `notifications`)
- `npm run lint` — Run `oxlint`
- `npm run build` — Run TypeScript type-checking (`tsc -b`) and build `dist/`
