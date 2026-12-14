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

  // SVG Ring geometry
  const ringRadius = 26
  const ringCircumference = 2 * Math.PI * ringRadius
  const ringOffset = ringCircumference * (1 - progressPct / 100)

  return (
    <div className="space-y-5">
      {/* Header + View Switcher Dropdown + 3-day backfill switcher */}
      <div className="flex flex-col gap-3.5">
        <div className="flex items-end justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-600 dark:text-emerald-400">
              {viewMode === 'cards' ? formatDisplayDate(selectedDate, todayStr) : 'Your rituals'}
            </p>
            <h1 className="font-display mt-0.5 text-3xl leading-tight tracking-tight text-slate-900 sm:text-4xl dark:text-white">
              {viewMode === 'cards' ? formatLongDate(selectedDate) : formatLongDate(todayStr)}
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-2 pb-0.5">
            {/* View Mode Dropdown */}
            {activeHabits.length > 0 && (
              <div ref={menuRef} className="relative">
                <button
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  aria-label="Switch habit view"
                  onClick={() => setMenuOpen((o) => !o)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white/90 px-2.5 py-2 text-xs font-semibold text-slate-700 shadow-xs backdrop-blur-md transition hover:bg-white dark:border-white/10 dark:bg-white/[0.05] dark:text-slate-200 dark:hover:bg-white/10"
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
                    className="absolute right-0 z-40 mt-2 w-48 overflow-hidden rounded-2xl border border-stone-200 bg-white/95 p-1.5 shadow-xl backdrop-blur-xl dark:border-white/10 dark:bg-[#131722]/95"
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
                              ? 'bg-stone-100 text-slate-900 dark:bg-white/10 dark:text-white'
                              : 'text-slate-600 hover:bg-stone-50 dark:text-slate-300 dark:hover:bg-white/5'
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
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-semibold text-white shadow-[0_6px_18px_-4px_rgba(16,185,129,0.55)] transition hover:bg-emerald-400 active:scale-[0.98] sm:px-3.5 sm:text-sm"
            >
              <Plus className="h-4 w-4" />
              <span>Add</span>
              <span className="hidden sm:inline">habit</span>
            </button>
          </div>
        </div>

        {viewMode === 'cards' && (
          <div className="inline-flex w-full rounded-2xl border border-stone-200/80 bg-stone-200/50 p-1 backdrop-blur-sm dark:border-white/[0.06] dark:bg-white/[0.03]">
            {dateOptions.map((opt) => {
              const active = selectedDate === opt.date
              return (
                <button
                  key={opt.date}
                  type="button"
                  onClick={() => onSelectDate(opt.date)}
                  className={`flex-1 rounded-xl py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-white/10 dark:text-white'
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
          {/* Daily Completion Ring Summary Card */}
          <div className="surface-card relative overflow-hidden p-4">
            <div className="flex items-center gap-4">
              <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
                <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
                  <circle
                    cx="32"
                    cy="32"
                    r={ringRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="5.5"
                    className="text-stone-200/80 dark:text-white/10"
                  />
                  <circle
                    cx="32"
                    cy="32"
                    r={ringRadius}
                    fill="none"
                    stroke="url(#cadence-ring-grad)"
                    strokeWidth="5.5"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    className="transition-all duration-500"
                  />
                  <defs>
                    <linearGradient id="cadence-ring-grad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#10B981" />
                      <stop offset="100%" stopColor="#14B8A6" />
                    </linearGradient>
                  </defs>
                </svg>
                <span className="absolute text-xs font-extrabold tabular-nums text-slate-900 dark:text-white">
                  {totalCount > 0 ? `${progressPct}%` : '—'}
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  {totalCount === 0
                    ? 'Rest day'
                    : completedCount === totalCount
                      ? 'Every ritual complete!'
                      : `${completedCount} of ${totalCount} completed`}
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {totalCount === 0
                    ? 'Nothing scheduled for this day.'
                    : completedCount === totalCount
                      ? 'Momentum locked in for the day.'
                      : 'Tap any square to check off in under a second.'}
                </p>
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-stone-200/80 dark:bg-white/[0.07]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Due Habit List */}
          {dueHabits.length === 0 ? (
            <div className="surface-card border-dashed p-8 text-center">
              <Sparkles className="mx-auto h-7 w-7 text-emerald-500/80" />
              <p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
                Nothing scheduled for {formatDisplayDate(selectedDate, todayStr).toLowerCase()}.
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Unscheduled days never break your streaks.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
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
                    className="surface-card relative overflow-hidden transition-all duration-200 hover:-translate-y-[1px]"
                    style={
                      isDone
                        ? {
                            borderColor: `${habit.color}55`,
                            backgroundImage: `radial-gradient(85% 120% at 0% 50%, ${habit.color}18, transparent 70%)`,
                          }
                        : undefined
                    }
                  >
                    <div className="flex items-center gap-3.5 p-3.5">
                      {/* 1-tap Check / Undo Target */}
                      <button
                        type="button"
                        disabled={isBusy}
                        aria-label={isDone ? `Undo ${habit.name}` : `Complete ${habit.name}`}
                        aria-pressed={isDone}
                        onClick={() => void onToggleCheckIn(habit.id, selectedDate, isDone)}
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 transition active:scale-90 ${
                          isDone
                            ? 'border-transparent text-white'
                            : 'border-stone-300 bg-white/80 text-transparent hover:border-emerald-400 dark:border-white/20 dark:bg-white/[0.04] dark:hover:border-white/40'
                        }`}
                        style={
                          isDone
                            ? {
                                backgroundColor: habit.color,
                                boxShadow: `0 6px 18px -4px ${habit.color}88`,
                              }
                            : undefined
                        }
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
                              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-white shadow-xs"
                              style={{ backgroundColor: habit.color }}
                            >
                              <HabitIcon icon={habit.icon} className="h-3.5 w-3.5" />
                            </span>
                            <span
                              className={`truncate text-sm font-semibold transition ${
                                isDone
                                  ? 'text-slate-500 line-through dark:text-slate-400'
                                  : 'text-slate-900 dark:text-white'
                              }`}
                            >
                              {habit.name}
                            </span>
                          </div>

                          <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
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
                            {habitProgressPct !== null && (
                              <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-slate-600 sm:hidden dark:bg-white/[0.07] dark:text-slate-300">
                                {habitProgressPct}% wk
                              </span>
                            )}
                            {stats.currentStreak > 0 && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-amber-700 sm:hidden dark:text-amber-300">
                                <Flame className="h-3 w-3 fill-amber-500 text-amber-500" />
                                {stats.currentStreak}d
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {habitProgressPct !== null && (
                            <span className="hidden rounded-full bg-stone-100 px-2 py-1 text-[11px] font-semibold tabular-nums text-slate-600 sm:inline-flex dark:bg-white/[0.07] dark:text-slate-300">
                              {habitProgressPct}% wk
                            </span>
                          )}
                          {stats.currentStreak > 0 && (
                            <span className="hidden items-center gap-1 rounded-full bg-amber-500/15 px-2 py-1 text-xs font-semibold tabular-nums text-amber-700 sm:inline-flex dark:text-amber-300">
                              <Flame className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                              {stats.currentStreak}d
                            </span>
                          )}
                          <ChevronRight className="h-4 w-4 text-slate-400" />
                        </div>
                      </button>
                    </div>

                    {habitProgressPct !== null && (
                      <div className="h-1 w-full bg-stone-100 dark:bg-white/[0.05]">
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
