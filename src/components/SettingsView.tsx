import {
  ArchiveRestore,
  Bell,
  BellOff,
  Download,
  ExternalLink,
  Globe,
  LogOut,
  MessageSquare,
  Monitor,
  Moon,
  RotateCcw,
  Smartphone,
  Sun,
  Trash2,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { COMMON_TIMEZONES } from '../lib/constants'
import { detectBrowserTimezone } from '../lib/dates'
import {
  disableNotificationsAndPush,
  enableNotificationsAndPush,
  getNotificationPermission,
  hasActivePushSubscription,
  isIosDevice,
  isNotificationSupported,
  isStandalonePwa,
  sendTestNotification,
} from '../lib/notifications'
import { clearRecentErrors, getRecentErrors } from '../lib/telemetry'
import { exportHabitsAsCsv } from '../services/dataService'
import type { CheckIn, Habit, ThemeMode, UserProfile } from '../types/habit'

interface SettingsViewProps {
  profile: UserProfile
  habits: Habit[]
  checkIns: CheckIn[]
  canInstallPwa: boolean
  onInstallPwa: () => Promise<void>
  onUpdatePreferences: (
    updates: Partial<Pick<UserProfile, 'timezone' | 'theme' | 'name'>>,
  ) => Promise<void>
  onUnarchiveHabit: (habit: Habit) => Promise<void>
  onDeleteHabit: (habit: Habit) => Promise<void>
  onSignOut: () => Promise<void>
  onDeleteAccount: () => Promise<void>
  onResetDemo?: () => void
}

export function SettingsView({
  profile,
  habits,
  checkIns,
  canInstallPwa,
  onInstallPwa,
  onUpdatePreferences,
  onUnarchiveHabit,
  onDeleteHabit,
  onSignOut,
  onDeleteAccount,
  onResetDemo,
}: SettingsViewProps) {
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false)
  const [busy, setBusy] = useState(false)
  const [pushEnabled, setPushEnabled] = useState(false)
  const [pushMessage, setPushMessage] = useState<string | null>(null)
  const [pushError, setPushError] = useState<string | null>(null)
  const [errorCount, setErrorCount] = useState(() => getRecentErrors().length)

  const archivedHabits = habits.filter((h) => h.archived)
  const detectedTz = detectBrowserTimezone()
  const timezoneOptions = Array.from(
    new Set([profile.timezone, detectedTz, ...COMMON_TIMEZONES]),
  ).filter(Boolean)

  const ios = isIosDevice()
  const standalone = isStandalonePwa()
  const permission = getNotificationPermission()
  const feedbackHref =
    (import.meta.env.VITE_FEEDBACK_URL as string | undefined) ||
    'mailto:feedback@cadence-habits.app?subject=Cadence%20Habit%20Tracker%20Feedback'

  useEffect(() => {
    hasActivePushSubscription(profile).then(setPushEnabled).catch(() => setPushEnabled(false))
  }, [profile])

  function handleExportCsv() {
    const csv = exportHabitsAsCsv(habits, checkIns)
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `cadence-habits-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  async function handleEnableNotifications() {
    setPushError(null)
    setPushMessage(null)
    try {
      const res = await enableNotificationsAndPush(profile)
      setPushEnabled(true)
      setPushMessage(
        res.mode === 'webpush'
          ? 'Push notifications enabled for this device.'
          : 'Browser reminders enabled! Keep the app pinned or open to receive alerts.',
      )
    } catch (err) {
      setPushError(err instanceof Error ? err.message : 'Could not enable notifications.')
    }
  }

  async function handleDisableNotifications() {
    setPushError(null)
    setPushMessage(null)
    await disableNotificationsAndPush(profile)
    setPushEnabled(false)
    setPushMessage('Reminders disabled on this device.')
  }

  async function handleTestNotification() {
    setPushError(null)
    try {
      await sendTestNotification('Cadence Reminder', 'Your habit reminder is working!')
      setPushMessage('Test notification triggered.')
    } catch (err) {
      setPushError(err instanceof Error ? err.message : 'Could not show test notification.')
    }
  }

  async function handleAccountDeletion() {
    setBusy(true)
    try {
      await onDeleteAccount()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Settings
        </h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          Customize reminders, PWA install, theme, timezone, exports, and account.
        </p>
      </div>

      {/* Account Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
              {profile.name || 'User'}
              {profile.isDemo && (
                <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                  Demo Mode
                </span>
              )}
            </p>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">{profile.email}</p>
          </div>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <LogOut className="h-3.5 w-3.5" />
            {profile.isDemo ? 'Exit demo' : 'Sign out'}
          </button>
        </div>

        {profile.isDemo && onResetDemo && (
          <div className="mt-3 border-t border-slate-100 pt-3 dark:border-slate-800">
            <button
              type="button"
              onClick={onResetDemo}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset demo sample habits
            </button>
          </div>
        )}
      </div>

      {/* PWA Install & Push Reminders */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              <Bell className="h-3.5 w-3.5" />
              Reminders &amp; App Install
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {isNotificationSupported()
                ? `Browser permission: ${permission}`
                : 'Notifications are not supported in this browser.'}
            </p>
          </div>

          {canInstallPwa && !standalone && (
            <button
              type="button"
              onClick={() => void onInstallPwa()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-white dark:text-slate-900"
            >
              <Smartphone className="h-3.5 w-3.5" />
              Install app
            </button>
          )}
        </div>

        {ios && !standalone && (
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            On iPhone/iPad, tap <strong>Share -&gt; Add to Home Screen</strong> first so Web Push
            notifications can work.
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          {pushEnabled ? (
            <button
              type="button"
              onClick={() => void handleDisableNotifications()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <BellOff className="h-3.5 w-3.5" />
              Disable reminders
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleEnableNotifications()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-600"
            >
              <Bell className="h-3.5 w-3.5" />
              Enable reminders
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleTestNotification()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Send test notification
          </button>
        </div>

        {pushMessage && (
          <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
            {pushMessage}
          </p>
        )}
        {pushError && (
          <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
            {pushError}
          </p>
        )}
      </div>

      {/* Theme */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Theme
        </h2>
        <div className="mt-2.5 grid grid-cols-3 gap-2">
          {(
            [
              { id: 'system', label: 'System', icon: Monitor },
              { id: 'light', label: 'Light', icon: Sun },
              { id: 'dark', label: 'Dark', icon: Moon },
            ] as { id: ThemeMode; label: string; icon: typeof Sun }[]
          ).map((opt) => {
            const Icon = opt.icon
            const active = profile.theme === opt.id
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => void onUpdatePreferences({ theme: opt.id })}
                className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition ${
                  active
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {opt.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Timezone */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <label
          htmlFor="timezone-select"
          className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
        >
          <Globe className="h-3.5 w-3.5" />
          Time zone
        </label>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Dates, streaks, and reminders follow this time zone.
        </p>
        <select
          id="timezone-select"
          value={profile.timezone}
          onChange={(e) => void onUpdatePreferences({ timezone: e.target.value })}
          className="mt-2.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          {timezoneOptions.map((tz) => (
            <option key={tz} value={tz}>
              {tz}
            </option>
          ))}
        </select>
      </div>

      {/* Archived Habits */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Archived habits ({archivedHabits.length})
        </h2>
        {archivedHabits.length === 0 ? (
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Archived habits are hidden from Today while preserving their history.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {archivedHabits.map((h) => (
              <li
                key={h.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-800/60"
              >
                <span className="truncate text-sm font-medium text-slate-700 dark:text-slate-200">
                  {h.name}
                </span>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void onUnarchiveHabit(h)}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
                  >
                    <ArchiveRestore className="h-3.5 w-3.5" />
                    Restore
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeleteHabit(h)}
                    aria-label={`Delete ${h.name}`}
                    className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Feedback & Diagnostics */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white">
              <MessageSquare className="h-4 w-4 text-slate-400" />
              Send feedback
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Share bugs or ideas to help improve Cadence.
            </p>
          </div>
          <a
            href={feedbackHref}
            target="_blank"
            rel="noreferrer"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Feedback
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <span>Client error log: {errorCount} recorded</span>
          {errorCount > 0 && (
            <button
              type="button"
              onClick={() => {
                clearRecentErrors()
                setErrorCount(0)
              }}
              className="font-medium text-emerald-600 hover:underline dark:text-emerald-400"
            >
              Clear log
            </button>
          )}
        </div>
      </div>

      {/* Export & Account Deletion */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">Export history</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Download all check-ins as a CSV file.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>

        <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
          {!confirmDeleteAccount ? (
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-rose-600 dark:text-rose-400">
                  Delete account
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Permanently removes your habits and check-in history.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmDeleteAccount(true)}
                className="shrink-0 rounded-xl border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400 dark:hover:bg-rose-950/40"
              >
                Delete
              </button>
            </div>
          ) : (
            <div className="rounded-xl bg-rose-50 p-3 dark:bg-rose-950/40">
              <p className="text-xs font-medium text-rose-800 dark:text-rose-200">
                Are you sure? This deletes all your data and cannot be undone.
              </p>
              <div className="mt-2.5 flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteAccount(false)}
                  className="rounded-lg bg-white px-3 py-1.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleAccountDeletion()}
                  className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                >
                  Yes, delete permanently
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
