import { BarChart3, Bell, CalendarCheck2, Check, Settings, Smartphone, WifiOff } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { AuthScreen } from './components/AuthScreen'
import { HabitDetailView } from './components/HabitDetailView'
import { HabitModal } from './components/HabitModal'
import { HabitsOverviewView } from './components/HabitsOverviewView'
import { SettingsView } from './components/SettingsView'
import { TodayView } from './components/TodayView'
import { getLocalDateString } from './lib/dates'
import { getErrorMessage } from './lib/errors'
import {
  enableNotificationsAndPush,
  findDueRemindersNow,
  getNotificationPermission,
  hasActivePushSubscription,
  markReminderSentLocally,
  sendTestNotification,
  syncExistingPushSubscription,
} from './lib/notifications'
import { isSupabaseConfigured, supabase } from './lib/supabase'
import { captureError } from './lib/telemetry'
import {
  type AppDataset,
  createHabit,
  deleteAccount,
  deleteHabit,
  enterDemoSession,
  isDemoSessionActive,
  loadAppDataset,
  resetDemoWorkspace,
  setHabitArchived,
  signOutUser,
  toggleCheckIn,
  updateHabit,
  updateUserPreferences,
} from './services/dataService'
import type { Habit, HabitDraft, ThemeMode, UserProfile } from './types/habit'

type ActiveTab = 'today' | 'habits' | 'settings'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

function applyTheme(theme: ThemeMode) {
  const root = document.documentElement
  const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
  const isDark = theme === 'dark' || (theme === 'system' && prefersDark)
  root.classList.toggle('dark', isDark)
}

export function App() {
  const [dataset, setDataset] = useState<AppDataset | null>(null)
  const [loading, setLoading] = useState(true)
  const [errorBanner, setErrorBanner] = useState<string | null>(null)
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  )
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [pushReady, setPushReady] = useState(true)
  const [bannerDismissed, setBannerDismissed] = useState(false)

  const [activeTab, setActiveTab] = useState<ActiveTab>('today')
  const [detailHabitId, setDetailHabitId] = useState<string | null>(null)
  const [selectedDate, setSelectedDate] = useState<string>('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null)
  const [busyHabitId, setBusyHabitId] = useState<string | null>(null)
  const [creatingHabit, setCreatingHabit] = useState(false)

  const applyLoadedDataset = useCallback((data: AppDataset | null) => {
    setDataset(data)
    if (data) {
      const today = getLocalDateString(data.profile.timezone)
      setSelectedDate((prev) => prev || today)
      applyTheme(data.profile.theme)
    } else {
      applyTheme('system')
    }
  }, [])

  const refreshData = useCallback(
    async (knownUser?: Parameters<typeof loadAppDataset>[1]) => {
      setLoading(true)
      setErrorBanner(null)
      try {
        const data = await loadAppDataset(isDemoSessionActive(), knownUser)
        applyLoadedDataset(data)
        if (data && window.location.hash === '#') {
          window.history.replaceState(null, '', window.location.pathname + window.location.search)
        }
      } catch (err) {
        captureError(err, 'refreshData')
        setErrorBanner(getErrorMessage(err, 'Failed to load habits.'))
      } finally {
        setLoading(false)
      }
    },
    [applyLoadedDataset],
  )

  useEffect(() => {
    let active = true
    loadAppDataset(isDemoSessionActive())
      .then((data) => {
        if (!active) return
        applyLoadedDataset(data)
      })
      .catch((err) => {
        if (!active) return
        captureError(err, 'initialLoad')
        setErrorBanner(getErrorMessage(err, 'Failed to load habits.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    if (!isSupabaseConfigured || !supabase) {
      return () => {
        active = false
      }
    }
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (isDemoSessionActive()) return
      if (!session) {
        setDataset(null)
        setDetailHabitId(null)
      } else {
        void refreshData(session.user)
      }
    })
    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [applyLoadedDataset, refreshData])

  useEffect(() => {
    if (!dataset) return
    applyTheme(dataset.profile.theme)
  }, [dataset])

  useEffect(() => {
    const onOnline = () => setIsOffline(false)
    const onOffline = () => setIsOffline(true)
    const onBeforeInstall = (e: Event) => {
      e.preventDefault()
      setInstallPrompt(e as BeforeInstallPromptEvent)
    }

    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
    }
  }, [])

  // Progressive in-session reminder check every 30s + silent push subscription sync
  useEffect(() => {
    if (!dataset) return

    if (getNotificationPermission() === 'granted') {
      void syncExistingPushSubscription(dataset.profile)
        .then(() => setPushReady(true))
        .catch(() => {})
    } else {
      void hasActivePushSubscription(dataset.profile)
        .then((active) => setPushReady(active))
        .catch(() => setPushReady(false))
    }

    if (getNotificationPermission() !== 'granted') return

    const checkReminders = () => {
      const today = getLocalDateString(dataset.profile.timezone)
      const due = findDueRemindersNow(
        dataset.habits,
        dataset.schedules,
        dataset.checkIns,
        dataset.profile.timezone,
        new Date(),
        1,
      )
      for (const habit of due) {
        if (markReminderSentLocally(habit.id, today)) {
          void sendTestNotification(habit.name, 'Time for your habit — tap to check it off.')
        }
      }
    }

    checkReminders()
    const timer = window.setInterval(checkReminders, 30_000)
    return () => window.clearInterval(timer)
  }, [dataset])

  async function handleEnableNotificationsQuick() {
    if (!dataset) return
    try {
      await enableNotificationsAndPush(dataset.profile)
      setPushReady(true)
      setBannerDismissed(true)
    } catch (err) {
      setErrorBanner(getErrorMessage(err, 'Could not enable notifications.'))
    }
  }

  async function handleInstallPwa() {
    if (!installPrompt) return
    await installPrompt.prompt()
    await installPrompt.userChoice
    setInstallPrompt(null)
  }

  function handleEnterDemo() {
    const demoData = enterDemoSession()
    setDataset(demoData)
    setSelectedDate(getLocalDateString(demoData.profile.timezone))
    setActiveTab('today')
    setDetailHabitId(null)
  }

  async function handleSaveHabit(draft: HabitDraft) {
    if (!dataset) return
    setCreatingHabit(true)
    setErrorBanner(null)
    try {
      if (editingHabit) {
        const { habit, updatedSchedule } = await updateHabit(dataset.profile, editingHabit, draft)
        setDataset((prev) => {
          if (!prev) return prev
          const nextSchedules = updatedSchedule
            ? [
                ...prev.schedules.filter(
                  (s) =>
                    !(
                      s.habitId === updatedSchedule.habitId &&
                      s.effectiveFrom === updatedSchedule.effectiveFrom
                    ),
                ),
                updatedSchedule,
              ]
            : prev.schedules
          return {
            ...prev,
            habits: prev.habits.map((h) => (h.id === habit.id ? habit : h)),
            schedules: nextSchedules,
          }
        })
      } else {
        const { habit, schedule } = await createHabit(dataset.profile, draft)
        setDataset((prev) =>
          prev
            ? {
                ...prev,
                habits: [...prev.habits, habit],
                schedules: [...prev.schedules, schedule],
              }
            : prev,
        )
      }

      // Like a normal app: prompt for notifications right when saving a habit with a reminder
      if (draft.reminderTime && getNotificationPermission() === 'default') {
        try {
          await enableNotificationsAndPush(dataset.profile)
          setPushReady(true)
        } catch {
          // User dismissed or declined; banner remains available
        }
      }
    } finally {
      setCreatingHabit(false)
    }
  }

  async function handleQuickCreate(draft: HabitDraft) {
    setEditingHabit(null)
    await handleSaveHabit(draft)
  }

  async function handleToggleCheckIn(
    habitId: string,
    date: string,
    currentlyChecked: boolean,
  ) {
    if (!dataset) return
    setBusyHabitId(habitId)
    setErrorBanner(null)

    const previousCheckIns = dataset.checkIns
    // Optimistic update for < 10s snappy 1-tap feedback
    setDataset((prev) => {
      if (!prev) return prev
      if (currentlyChecked) {
        return {
          ...prev,
          checkIns: prev.checkIns.filter((c) => !(c.habitId === habitId && c.date === date)),
        }
      }
      return {
        ...prev,
        checkIns: [
          ...prev.checkIns,
          {
            id: `optimistic-${habitId}-${date}`,
            habitId,
            date,
            createdAt: new Date().toISOString(),
          },
        ],
      }
    })

    try {
      const saved = await toggleCheckIn(dataset.profile, habitId, date, currentlyChecked)
      if (saved) {
        setDataset((prev) =>
          prev
            ? {
                ...prev,
                checkIns: prev.checkIns.map((c) =>
                  c.habitId === habitId && c.date === date ? saved : c,
                ),
              }
            : prev,
        )
      }
    } catch (err) {
      captureError(err, 'toggleCheckIn')
      setDataset((prev) => (prev ? { ...prev, checkIns: previousCheckIns } : prev))
      setErrorBanner(getErrorMessage(err, 'Could not update check-in.'))
    } finally {
      setBusyHabitId(null)
    }
  }

  async function handleArchiveToggle(habit: Habit) {
    if (!dataset) return
    const nextArchived = !habit.archived
    await setHabitArchived(dataset.profile, habit.id, nextArchived)
    setDataset((prev) =>
      prev
        ? {
            ...prev,
            habits: prev.habits.map((h) =>
              h.id === habit.id ? { ...h, archived: nextArchived } : h,
            ),
          }
        : prev,
    )
    if (nextArchived && detailHabitId === habit.id) {
      setDetailHabitId(null)
    }
  }

  async function handleDeleteHabit(habit: Habit) {
    if (!dataset) return
    await deleteHabit(dataset.profile, habit.id)
    setDataset((prev) =>
      prev
        ? {
            ...prev,
            habits: prev.habits.filter((h) => h.id !== habit.id),
            schedules: prev.schedules.filter((s) => s.habitId !== habit.id),
            checkIns: prev.checkIns.filter((c) => c.habitId !== habit.id),
          }
        : prev,
    )
    if (detailHabitId === habit.id) {
      setDetailHabitId(null)
    }
  }

  async function handleUpdatePreferences(
    updates: Partial<Pick<UserProfile, 'timezone' | 'theme' | 'name'>>,
  ) {
    if (!dataset) return
    const nextProfile = await updateUserPreferences(dataset.profile, updates)
    setDataset((prev) => (prev ? { ...prev, profile: nextProfile } : prev))
    if (updates.timezone) {
      setSelectedDate(getLocalDateString(updates.timezone))
    }
  }

  async function handleSignOut() {
    if (!dataset) return
    await signOutUser(Boolean(dataset.profile.isDemo))
    setDataset(null)
    setDetailHabitId(null)
  }

  async function handleDeleteAccount() {
    if (!dataset) return
    await deleteAccount(dataset.profile)
    setDataset(null)
    setDetailHabitId(null)
  }

  function handleResetDemo() {
    const fresh = resetDemoWorkspace()
    setDataset(fresh)
    setSelectedDate(getLocalDateString(fresh.profile.timezone))
    setDetailHabitId(null)
  }

  if (loading) {
    return (
      <div className="ambient-backdrop min-h-screen bg-[#f7f6f2] dark:bg-[#090b10]">
        <div className="mx-auto max-w-xl px-4 pt-6 space-y-4">
          <div className="h-8 w-40 animate-pulse rounded-xl bg-stone-200 dark:bg-white/10" />
          <div className="h-20 animate-pulse rounded-2xl bg-stone-200/80 dark:bg-white/[0.06]" />
          <div className="h-16 animate-pulse rounded-2xl bg-stone-200/70 dark:bg-white/[0.05]" />
          <div className="h-16 animate-pulse rounded-2xl bg-stone-200/60 dark:bg-white/[0.04]" />
        </div>
      </div>
    )
  }

  if (!dataset) {
    return (
      <AuthScreen
        onEnterDemo={handleEnterDemo}
        onAuthSuccess={refreshData}
        externalError={errorBanner}
      />
    )
  }

  const todayStr = getLocalDateString(dataset.profile.timezone)
  const activeSelectedDate = selectedDate || todayStr
  const detailHabit = detailHabitId
    ? dataset.habits.find((h) => h.id === detailHabitId) ?? null
    : null

  return (
    <div className="ambient-backdrop min-h-screen bg-[#f7f6f2] pb-28 text-slate-900 sm:pb-12 dark:bg-[#090b10] dark:text-slate-100">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-stone-200/70 bg-[#f7f6f2]/80 backdrop-blur-xl dark:border-white/[0.07] dark:bg-[#090b10]/80">
        <div className="mx-auto flex h-14 max-w-xl items-center justify-between px-4">
          <button
            type="button"
            onClick={() => {
              setDetailHabitId(null)
              setActiveTab('today')
            }}
            className="flex items-center gap-2.5 text-slate-900 dark:text-white"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 text-white shadow-[0_4px_14px_-2px_rgba(16,185,129,0.5)]">
              <Check className="h-4 w-4 stroke-[2.75]" />
            </span>
            <span className="font-display text-2xl tracking-tight">Cadence</span>
          </button>

          {/* Desktop Segmented Navigation */}
          <div className="flex items-center gap-2">
            {installPrompt && (
              <button
                type="button"
                onClick={() => void handleInstallPwa()}
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-500/20 dark:text-emerald-300"
              >
                <Smartphone className="h-3.5 w-3.5" />
                Install
              </button>
            )}
            <nav
              className="hidden items-center gap-1 rounded-full border border-stone-200/80 bg-white/80 p-1 backdrop-blur-md sm:flex dark:border-white/[0.08] dark:bg-white/[0.04]"
              aria-label="Primary navigation"
            >
            {(
              [
                { id: 'today', label: 'Today' },
                { id: 'habits', label: 'Progress' },
                { id: 'settings', label: 'Settings' },
              ] as { id: ActiveTab; label: string }[]
            ).map((tab) => {
              const active = !detailHabit && activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setDetailHabitId(null)
                    setActiveTab(tab.id)
                  }}
                  className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                    active
                      ? 'bg-emerald-500 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              )
            })}
            </nav>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-xl px-4 pt-5">
        {isOffline && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
            <WifiOff className="h-4 w-4 shrink-0" />
            <span>
              You&apos;re offline. {dataset.profile.isDemo ? 'Demo edits save locally.' : 'Changes will require a connection to sync.'}
            </span>
          </div>
        )}

        {!bannerDismissed &&
          !pushReady &&
          getNotificationPermission() !== 'unsupported' &&
          getNotificationPermission() !== 'denied' &&
          dataset.habits.some((h) => !h.archived && Boolean(h.reminderTime)) && (
            <div className="surface-card mb-4 flex items-center justify-between gap-3 p-3.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <Bell className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    Turn on reminder notifications
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Get notified at your scheduled time even when the app is closed.
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleEnableNotificationsQuick()}
                  className="rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-400"
                >
                  Allow
                </button>
                <button
                  type="button"
                  onClick={() => setBannerDismissed(true)}
                  className="rounded-lg px-2 py-1.5 text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  Later
                </button>
              </div>
            </div>
          )}

        {errorBanner && (
          <div className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
            <span>{errorBanner}</span>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              className="font-semibold underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {detailHabit ? (
          <HabitDetailView
            habit={detailHabit}
            schedules={dataset.schedules.filter((s) => s.habitId === detailHabit.id)}
            checkIns={dataset.checkIns.filter((c) => c.habitId === detailHabit.id)}
            todayStr={todayStr}
            onBack={() => setDetailHabitId(null)}
            onEdit={(h) => {
              setEditingHabit(h)
              setModalOpen(true)
            }}
            onToggleCheckIn={handleToggleCheckIn}
          />
        ) : activeTab === 'today' ? (
          <TodayView
            habits={dataset.habits}
            schedules={dataset.schedules}
            checkIns={dataset.checkIns}
            todayStr={todayStr}
            selectedDate={activeSelectedDate}
            onSelectDate={setSelectedDate}
            onToggleCheckIn={handleToggleCheckIn}
            onOpenHabitDetail={(id) => setDetailHabitId(id)}
            onOpenAddModal={() => {
              setEditingHabit(null)
              setModalOpen(true)
            }}
            onQuickCreate={handleQuickCreate}
            busyHabitId={busyHabitId}
            creatingHabit={creatingHabit}
          />
        ) : activeTab === 'habits' ? (
          <HabitsOverviewView
            habits={dataset.habits}
            schedules={dataset.schedules}
            checkIns={dataset.checkIns}
            todayStr={todayStr}
            onOpenDetail={(id) => setDetailHabitId(id)}
            onOpenEdit={(h) => {
              setEditingHabit(h)
              setModalOpen(true)
            }}
            onOpenAdd={() => {
              setEditingHabit(null)
              setModalOpen(true)
            }}
          />
        ) : (
          <SettingsView
            profile={dataset.profile}
            habits={dataset.habits}
            checkIns={dataset.checkIns}
            canInstallPwa={Boolean(installPrompt)}
            onInstallPwa={handleInstallPwa}
            onUpdatePreferences={handleUpdatePreferences}
            onUnarchiveHabit={handleArchiveToggle}
            onDeleteHabit={handleDeleteHabit}
            onSignOut={handleSignOut}
            onDeleteAccount={handleDeleteAccount}
            onResetDemo={dataset.profile.isDemo ? handleResetDemo : undefined}
          />
        )}
      </main>

      {/* Floating Mobile Bottom Dock (360px+) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-3 z-30 px-4 sm:hidden"
      >
        <div className="mx-auto grid max-w-sm grid-cols-3 rounded-2xl border border-stone-200/90 bg-white/90 p-1.5 shadow-xl backdrop-blur-xl dark:border-white/10 dark:bg-[#111520]/90">
          {(
            [
              { id: 'today', label: 'Today', icon: CalendarCheck2 },
              { id: 'habits', label: 'Progress', icon: BarChart3 },
              { id: 'settings', label: 'Settings', icon: Settings },
            ] as { id: ActiveTab; label: string; icon: typeof CalendarCheck2 }[]
          ).map((tab) => {
            const Icon = tab.icon
            const active = !detailHabit && activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setDetailHabitId(null)
                  setActiveTab(tab.id)
                }}
                className={`flex flex-col items-center gap-1 rounded-xl py-2 text-[11px] font-semibold transition ${
                  active
                    ? 'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            )
          })}
        </div>
      </nav>

      {/* Add / Edit Habit Modal */}
      {modalOpen && (
        <HabitModal
          habit={editingHabit}
          onClose={() => {
            setModalOpen(false)
            setEditingHabit(null)
          }}
          onSave={handleSaveHabit}
          onArchiveToggle={editingHabit ? handleArchiveToggle : undefined}
          onDelete={editingHabit ? handleDeleteHabit : undefined}
        />
      )}
    </div>
  )
}

export default App
