import {
  Bell,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  Flame,
  LayoutList,
  List,
  Plus,
  Sparkles,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { formatDisplayDate, formatLongDate, formatScheduleSummary, shiftDateString } from '../lib/dates'
import { calculateHabitStats, isHabitScheduledOnDate } from '../lib/streaks'
import type { CheckIn, Habit, HabitDraft, HabitSchedule } from '../types/habit'
import { HabitIcon } from './HabitIcon'
import { OnboardingCard } from './OnboardingCard'
import { TodayCompactList } from './TodayCompactList'
import { TodayMonthGrid } from './TodayMonthGrid'

type TodayViewMode = 'cards' | 'compact' | 'month'

const VIEW_MODE_STORAGE_KEY = 'cadence_today_view_mode_v1'

function readStoredViewMode(): TodayViewMode {
  try {
    const saved = localStorage.getItem(VIEW_MODE_STORAGE_KEY)
    if (saved === 'cards' || saved === 'compact' || saved === 'month') return saved
  } catch {
    // Ignore storage errors
  }
  return 'cards'
}

interface TodayViewProps {
  habits: Habit[]
  schedules: HabitSchedule[]
  checkIns: CheckIn[]
  todayStr: string
  selectedDate: string
  onSelectDate: (date: string) => void
  onToggleCheckIn: (habitId: string, date: string, currentlyChecked: boolean) => Promise<void>
  onOpenHabitDetail: (habitId: string) => void
  onOpenAddModal: () => void
  onQuickCreate: (draft: HabitDraft) => Promise<void>
  busyHabitId: string | null
  creatingHabit: boolean
}

export function TodayView({
  habits,
  schedules,
  checkIns,
  todayStr,
  selectedDate,
  onSelectDate,
  onToggleCheckIn,
  onOpenHabitDetail,
  onOpenAddModal,
  onQuickCreate,
  busyHabitId,
  creatingHabit,
}: TodayViewProps) {
  const [viewMode, setViewMode] = useState<TodayViewMode>(() => readStoredViewMode())
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!menuOpen) return
    const handlePointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [menuOpen])

  function selectViewMode(mode: TodayViewMode) {
    setViewMode(mode)
    setMenuOpen(false)
    try {
      localStorage.setItem(VIEW_MODE_STORAGE_KEY, mode)
    } catch {
      // Ignore storage errors
    }
  }

  const activeHabits = habits.filter((h) => !h.archived)

  // Quick 3-day window allowed by PRD: Today, Yesterday, 2 days ago
  const dateOptions = [
    { date: todayStr, label: 'Today' },
    { date: shiftDateString(todayStr, -1), label: 'Yesterday' },
    { date: shiftDateString(todayStr, -2), label: '2 days ago' },
  ]

  const schedulesByHabit = new Map<string, HabitSchedule[]>()
  for (const s of schedules) {
    const arr = schedulesByHabit.get(s.habitId) ?? []
    arr.push(s)
    schedulesByHabit.set(s.habitId, arr)
  }

  const checkInDatesByHabit = new Map<string, Set<string>>()
  for (const c of checkIns) {
    const set = checkInDatesByHabit.get(c.habitId) ?? new Set<string>()
    set.add(c.date)
    checkInDatesByHabit.set(c.habitId, set)
  }

  const dueHabits = activeHabits.filter((h) =>
    isHabitScheduledOnDate(h, schedulesByHabit.get(h.id) ?? [], selectedDate),
  )

  const completedCount = dueHabits.filter(
    (h) => checkInDatesByHabit.get(h.id)?.has(selectedDate) ?? false,
  ).length
  const totalCount = dueHabits.length
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0

  return (
    <div className="space-y-5">
      {/* Header + View Switcher Dropdown + 3-day backfill switcher */}
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              {viewMode === 'cards' ? formatDisplayDate(selectedDate, todayStr) : 'Habits'}
            </p>
            <h1 className="mt-0.5 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
              {viewMode === 'cards' ? formatLongDate(selectedDate) : formatLongDate(todayStr)}
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* View Mode Dropdown */}
            {activeHabits.length > 0 && (
              <div ref={menuRef} className="relative">
                <button
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  aria-label="Switch habit view"
                  onClick={() => setMenuOpen((o) => !o)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {viewMode === 'cards' ? (
                    <LayoutList className="h-4 w-4" />
                  ) : viewMode === 'compact' ? (
                    <List className="h-4 w-4" />
                  ) : (
                    <CalendarDays className="h-4 w-4" />
                  )}
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                </button>

                {menuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 z-40 mt-2 w-48 overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-700 dark:bg-slate-900"
                  >
                    {(
                      [
                        { id: 'cards', label: 'Cards', icon: LayoutList },
                        { id: 'compact', label: 'Compact list', icon: List },
                        { id: 'month', label: 'Month', icon: CalendarDays },
                      ] as { id: TodayViewMode; label: string; icon: typeof LayoutList }[]
                    ).map((item) => {
                      const Icon = item.icon
                      const active = viewMode === item.id
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="menuitemradio"
                          aria-checked={active}
                          onClick={() => selectViewMode(item.id)}
                          className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold transition ${
                            active
                              ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white'
                              : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800/60'
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <Icon className="h-4 w-4" />
                            {item.label}
                          </span>
                          {active && <Check className="h-4 w-4 text-emerald-500" />}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={onOpenAddModal}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-600 active:scale-[0.98] sm:px-3.5 sm:text-sm"
            >
              <Plus className="h-4 w-4" />
              <span>Add</span>
              <span className="hidden sm:inline">habit</span>
            </button>
          </div>
        </div>

        {viewMode === 'cards' && (
          <div className="inline-flex w-full rounded-xl bg-slate-200/70 p-1 dark:bg-slate-800/80">
            {dateOptions.map((opt) => {
              const active = selectedDate === opt.date
              return (
                <button
                  key={opt.date}
                  type="button"
                  onClick={() => onSelectDate(opt.date)}
                  className={`flex-1 rounded-lg py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* Onboarding for brand new / zero-habit users */}
      {activeHabits.length === 0 ? (
        <OnboardingCard
          onQuickAdd={onQuickCreate}
          onCustomAdd={onOpenAddModal}
          busy={creatingHabit}
        />
      ) : viewMode === 'compact' ? (
        <TodayCompactList
          habits={activeHabits}
          schedulesByHabit={schedulesByHabit}
          checkInDatesByHabit={checkInDatesByHabit}
          todayStr={todayStr}
          busyHabitId={busyHabitId}
          onToggleCheckIn={onToggleCheckIn}
          onOpenHabitDetail={onOpenHabitDetail}
        />
      ) : viewMode === 'month' ? (
        <TodayMonthGrid
          habits={activeHabits}
          schedulesByHabit={schedulesByHabit}
          checkInDatesByHabit={checkInDatesByHabit}
          todayStr={todayStr}
          busyHabitId={busyHabitId}
          onToggleCheckIn={onToggleCheckIn}
          onOpenHabitDetail={onOpenHabitDetail}
        />
      ) : (
        <>
          {/* Progress Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {totalCount === 0
                  ? 'Rest day'
                  : completedCount === totalCount
                    ? 'All done for the day!'
                    : `${completedCount} of ${totalCount} completed`}
              </span>
              <span className="tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                {totalCount > 0 ? `${progressPct}%` : '—'}
              </span>
            </div>
            <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {/* Due Habit List */}
          {dueHabits.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-8 text-center dark:border-slate-700 dark:bg-slate-900/50">
              <Sparkles className="mx-auto h-7 w-7 text-slate-400" />
              <p className="mt-2 text-sm font-medium text-slate-700 dark:text-slate-300">
                Nothing scheduled for {formatDisplayDate(selectedDate, todayStr).toLowerCase()}.
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Unscheduled days never break your streaks.
              </p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {dueHabits.map((habit) => {
                const habitSchedules = schedulesByHabit.get(habit.id) ?? []
                const checkSet = checkInDatesByHabit.get(habit.id) ?? new Set<string>()
                const isDone = checkSet.has(selectedDate)
                const stats = calculateHabitStats(habit, habitSchedules, checkSet, todayStr)
                const isBusy = busyHabitId === habit.id
                const habitProgressPct = stats.weekRate.rate ?? stats.monthRate.rate

                return (
                  <li
                    key={habit.id}
                    className={`overflow-hidden rounded-2xl border transition ${
                      isDone
                        ? 'border-emerald-200 bg-emerald-50/60 dark:border-emerald-900/60 dark:bg-emerald-950/20'
                        : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-3 p-3">
                      {/* 1-tap Check / Undo Target */}
                      <button
                        type="button"
                        disabled={isBusy}
                        aria-label={isDone ? `Undo ${habit.name}` : `Complete ${habit.name}`}
                        aria-pressed={isDone}
                        onClick={() => void onToggleCheckIn(habit.id, selectedDate, isDone)}
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 transition active:scale-90 ${
                          isDone
                            ? 'border-transparent text-white shadow-xs'
                            : 'border-slate-300 bg-white text-transparent hover:border-emerald-400 dark:border-slate-600 dark:bg-slate-800'
                        }`}
                        style={isDone ? { backgroundColor: habit.color } : undefined}
                      >
                        <Check className="h-5 w-5 stroke-[2.75]" />
                      </button>

                      {/* Habit Info -> opens Habit Detail */}
                      <button
                        type="button"
                        onClick={() => onOpenHabitDetail(habit.id)}
                        className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span
                              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-white"
                              style={{ backgroundColor: habit.color }}
                            >
                              <HabitIcon icon={habit.icon} className="h-3.5 w-3.5" />
                            </span>
                            <span
                              className={`truncate text-sm font-semibold ${
                                isDone
                                  ? 'text-slate-500 line-through dark:text-slate-400'
                                  : 'text-slate-900 dark:text-white'
                              }`}
                            >
                              {habit.name}
                            </span>
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                            <span>{formatScheduleSummary(habit.scheduleDays)}</span>
                            {habit.reminderTime && (
                              <span className="inline-flex items-center gap-1">
                                <Bell className="h-3 w-3" />
                                {habit.reminderTime}
                              </span>
                            )}
                            {stats.monthRate.rate !== null && (
                              <span className="tabular-nums text-slate-400">
                                {stats.monthRate.completed}/{stats.monthRate.scheduled} mo
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {habitProgressPct !== null && (
                            <span className="rounded-full bg-slate-100 px-2 py-1 text-[11px] font-semibold tabular-nums text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                              {habitProgressPct}% wk
                            </span>
                          )}
                          {stats.currentStreak > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-1 text-xs font-semibold tabular-nums text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
                              <Flame className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                              {stats.currentStreak}d
                            </span>
                          )}
                          <ChevronRight className="h-4 w-4 text-slate-400" />
                        </div>
                      </button>
                    </div>

                    {habitProgressPct !== null && (
                      <div className="h-1 w-full bg-slate-100 dark:bg-slate-800/80">
                        <div
                          className="h-full transition-all duration-300"
                          style={{
                            width: `${habitProgressPct}%`,
                            backgroundColor: habit.color,
                          }}
                        />
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </>
      )}
    </div>
  )
}
