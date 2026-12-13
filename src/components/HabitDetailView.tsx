import { ArrowLeft, Calendar, ChevronLeft, ChevronRight, Flame, Pencil, Trophy } from 'lucide-react'
import { useState } from 'react'
import { formatScheduleSummary } from '../lib/dates'
import { calculateHabitStats, getMonthCalendarDays } from '../lib/streaks'
import type { CheckIn, Habit, HabitSchedule } from '../types/habit'
import { HabitIcon } from './HabitIcon'

interface HabitDetailViewProps {
  habit: Habit
  schedules: HabitSchedule[]
  checkIns: CheckIn[]
  todayStr: string
  onBack: () => void
  onEdit: (habit: Habit) => void
  onToggleCheckIn: (habitId: string, date: string, currentlyChecked: boolean) => Promise<void>
}

const MONTH_HEADER_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export function HabitDetailView({
  habit,
  schedules,
  checkIns,
  todayStr,
  onBack,
  onEdit,
  onToggleCheckIn,
}: HabitDetailViewProps) {
  const initialYear = Number(todayStr.slice(0, 4))
  const initialMonth = Number(todayStr.slice(5, 7)) - 1
  const [viewYear, setViewYear] = useState(initialYear)
  const [viewMonth, setViewMonth] = useState(initialMonth)
  const [calendarHint, setCalendarHint] = useState<string | null>(null)
  const [togglingDate, setTogglingDate] = useState<string | null>(null)

  const checkInDates = new Set(checkIns.map((c) => c.date))
  const stats = calculateHabitStats(habit, schedules, checkInDates, todayStr)
  const calendarCells = getMonthCalendarDays(
    viewYear,
    viewMonth,
    habit,
    schedules,
    checkInDates,
    todayStr,
  )

  const monthLabel = new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'long',
    year: 'numeric',
  }).format(new Date(Date.UTC(viewYear, viewMonth, 1)))

  function shiftMonth(delta: number) {
    const dt = new Date(Date.UTC(viewYear, viewMonth + delta, 1))
    setViewYear(dt.getUTCFullYear())
    setViewMonth(dt.getUTCMonth())
    setCalendarHint(null)
  }

  async function handleCellClick(cell: (typeof calendarCells)[number]) {
    if (!cell.isEditable) {
      if (cell.status === 'future') {
        setCalendarHint('Future days cannot be logged in advance.')
      } else if (cell.status === 'before_created') {
        setCalendarHint(`This habit started on ${habit.createdDate}.`)
      } else if (!cell.isScheduled) {
        setCalendarHint('This day was not scheduled for this habit.')
      } else {
        setCalendarHint('Check-ins can only be edited for today and the past 2 days.')
      }
      return
    }

    setCalendarHint(null)
    setTogglingDate(cell.date)
    try {
      await onToggleCheckIn(habit.id, cell.date, cell.isChecked)
    } finally {
      setTogglingDate(null)
    }
  }

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>

        <button
          type="button"
          onClick={() => onEdit(habit)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Pencil className="h-3.5 w-3.5" />
          Edit
        </button>
      </div>

      {/* Habit Header */}
      <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-xs"
          style={{ backgroundColor: habit.color }}
        >
          <HabitIcon icon={habit.icon} className="h-6 w-6" />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-bold text-slate-900 dark:text-white">
            {habit.name}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {formatScheduleSummary(habit.scheduleDays)}
            {habit.reminderTime ? ` · Reminder at ${habit.reminderTime}` : ''}
          </p>
        </div>
      </div>

      {/* Streaks */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            <Flame className="h-4 w-4 text-amber-500" />
            Current streak
          </div>
          <p className="mt-2 text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
            {stats.currentStreak}
            <span className="ml-1 text-sm font-medium text-slate-500 dark:text-slate-400">
              {stats.currentStreak === 1 ? 'day' : 'days'}
            </span>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            <Trophy className="h-4 w-4 text-emerald-500" />
            Best streak
          </div>
          <p className="mt-2 text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
            {stats.bestStreak}
            <span className="ml-1 text-sm font-medium text-slate-500 dark:text-slate-400">
              {stats.bestStreak === 1 ? 'day' : 'days'}
            </span>
          </p>
        </div>
      </div>

      {/* Completion Rates */}
      <div className="grid grid-cols-3 gap-2.5">
        {[
          { label: 'This week', data: stats.weekRate },
          { label: 'This month', data: stats.monthRate },
          { label: 'All time', data: stats.allTimeRate },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-2xl border border-slate-200 bg-white p-3.5 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900"
          >
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {item.label}
            </p>
            <p className="mt-1.5 text-xl font-bold tabular-nums text-slate-900 dark:text-white">
              {item.data.rate !== null ? `${item.data.rate}%` : '—'}
            </p>
            <p className="mt-0.5 text-[11px] tabular-nums text-slate-400">
              {item.data.completed}/{item.data.scheduled} due
            </p>
          </div>
        ))}
      </div>

      {/* Monthly History Calendar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-slate-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">{monthLabel}</h2>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => shiftMonth(-1)}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Next month"
              onClick={() => shiftMonth(1)}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-slate-400">
          {MONTH_HEADER_DAYS.map((d) => (
            <div key={d} className="py-1">
              {d}
            </div>
          ))}
        </div>

        <div className="mt-1 grid grid-cols-7 gap-1.5">
          {calendarCells.map((cell) => {
            const isDone = cell.status === 'done'
            const isMissed = cell.status === 'missed'
            const isPendingToday = cell.status === 'pending_today'
            const isDim = !cell.isCurrentMonth

            let cellClass =
              'bg-slate-50 text-slate-400 dark:bg-slate-800/50 dark:text-slate-500'

            if (isDone) {
              cellClass = 'text-white font-semibold shadow-xs'
            } else if (isPendingToday) {
              cellClass =
                'border-2 border-emerald-500 bg-emerald-50/60 font-bold text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300'
            } else if (isMissed) {
              cellClass =
                'bg-rose-50 text-rose-600 border border-rose-200 dark:bg-rose-950/40 dark:border-rose-900/60 dark:text-rose-400'
            }

            return (
              <button
                key={cell.date}
                type="button"
                disabled={togglingDate === cell.date}
                onClick={() => void handleCellClick(cell)}
                title={`${cell.date} (${cell.status.replace('_', ' ')})`}
                className={`relative flex h-10 items-center justify-center rounded-xl text-xs tabular-nums transition ${cellClass} ${
                  isDim ? 'opacity-40' : ''
                } ${cell.isEditable ? 'cursor-pointer hover:scale-[1.04]' : 'cursor-default'} ${
                  cell.isToday && isDone ? 'ring-2 ring-slate-900 ring-offset-1 dark:ring-white dark:ring-offset-slate-900' : ''
                }`}
                style={isDone ? { backgroundColor: habit.color } : undefined}
              >
                {cell.dayOfMonth}
              </button>
            )
          })}
        </div>

        {/* Legend */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-3 w-3 rounded-sm"
                style={{ backgroundColor: habit.color }}
              />
              Done
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm border border-rose-300 bg-rose-100 dark:border-rose-800 dark:bg-rose-950/60" />
              Missed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-slate-100 dark:bg-slate-800" />
              Rest / Off
            </span>
          </div>
          <span>Tap last 2 days to edit</span>
        </div>

        {calendarHint && (
          <p className="mt-2.5 rounded-xl bg-slate-100 px-3 py-2 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {calendarHint}
          </p>
        )}
      </div>
    </div>
  )
}
