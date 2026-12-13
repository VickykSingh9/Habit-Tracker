import { ChevronLeft, ChevronRight, Flame } from 'lucide-react'
import { useState } from 'react'
import { calculateHabitStats, getMonthCalendarDays } from '../lib/streaks'
import type { Habit, HabitSchedule } from '../types/habit'
import { HabitIcon } from './HabitIcon'

interface TodayMonthGridProps {
  habits: Habit[]
  schedulesByHabit: Map<string, HabitSchedule[]>
  checkInDatesByHabit: Map<string, Set<string>>
  todayStr: string
  busyHabitId: string | null
  onToggleCheckIn: (habitId: string, date: string, currentlyChecked: boolean) => Promise<void>
  onOpenHabitDetail: (habitId: string) => void
}

const SINGLE_LETTER_WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

export function TodayMonthGrid({
  habits,
  schedulesByHabit,
  checkInDatesByHabit,
  todayStr,
  busyHabitId,
  onToggleCheckIn,
  onOpenHabitDetail,
}: TodayMonthGridProps) {
  const [viewYear, setViewYear] = useState(() => Number(todayStr.slice(0, 4)))
  const [viewMonth, setViewMonth] = useState(() => Number(todayStr.slice(5, 7)) - 1)
  const [hint, setHint] = useState<string | null>(null)

  const monthLabel = new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'long',
    year: 'numeric',
  }).format(new Date(Date.UTC(viewYear, viewMonth, 1)))

  function shiftMonth(delta: number) {
    const dt = new Date(Date.UTC(viewYear, viewMonth + delta, 1))
    setViewYear(dt.getUTCFullYear())
    setViewMonth(dt.getUTCMonth())
    setHint(null)
  }

  return (
    <div className="space-y-4">
      {/* Month selector bar */}
      <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-3 py-2 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          aria-label="Previous month"
          onClick={() => shiftMonth(-1)}
          className="rounded-xl p-1.5 text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <span className="text-sm font-bold text-slate-900 dark:text-white">{monthLabel}</span>
        <button
          type="button"
          aria-label="Next month"
          onClick={() => shiftMonth(1)}
          className="rounded-xl p-1.5 text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      {hint && (
        <p className="rounded-xl bg-slate-200/70 px-3 py-2 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-300">
          {hint}
        </p>
      )}

      <ul className="space-y-4">
        {habits.map((habit) => {
          const habitSchedules = schedulesByHabit.get(habit.id) ?? []
          const checkSet = checkInDatesByHabit.get(habit.id) ?? new Set<string>()
          const stats = calculateHabitStats(habit, habitSchedules, checkSet, todayStr)
          const cells = getMonthCalendarDays(
            viewYear,
            viewMonth,
            habit,
            habitSchedules,
            checkSet,
            todayStr,
          )
          const isBusy = busyHabitId === habit.id

          return (
            <li
              key={habit.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
            >
              {/* Card Header */}
              <div className="mb-3 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onOpenHabitDetail(habit.id)}
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                >
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white"
                    style={{ backgroundColor: habit.color }}
                  >
                    <HabitIcon icon={habit.icon} className="h-4 w-4" />
                  </span>
                  <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                    {habit.name}
                  </span>
                </button>

                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <Flame className="h-3.5 w-3.5" />
                  {stats.currentStreak}
                </span>
              </div>

              {/* Weekday Labels */}
              <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-slate-400">
                {SINGLE_LETTER_WEEKDAYS.map((day, idx) => (
                  <div key={`${day}-${idx}`} className="py-0.5">
                    {day}
                  </div>
                ))}
              </div>

              {/* Month Grid */}
              <div className="mt-1 grid grid-cols-7 gap-1.5">
                {cells.map((cell) => {
                  if (!cell.isCurrentMonth) {
                    return <div key={cell.date} className="h-9" aria-hidden="true" />
                  }

                  const isDone = cell.status === 'done'
                  const isPendingToday = cell.status === 'pending_today'
                  const isMissed = cell.status === 'missed'
                  const isFutureOrBefore =
                    cell.status === 'future' || cell.status === 'before_created'

                  let cellClass =
                    'bg-slate-100 text-slate-500 dark:bg-slate-800/70 dark:text-slate-400'
                  if (isDone) {
                    cellClass = 'font-semibold text-white shadow-xs'
                  } else if (isPendingToday) {
                    cellClass =
                      'border-2 border-slate-900 bg-white font-bold text-slate-900 dark:border-white dark:bg-slate-100 dark:text-slate-900'
                  } else if (isMissed) {
                    cellClass =
                      'bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400'
                  } else if (isFutureOrBefore) {
                    cellClass =
                      'bg-slate-100/50 text-slate-400 opacity-45 dark:bg-slate-800/40 dark:text-slate-500'
                  }

                  return (
                    <button
                      key={cell.date}
                      type="button"
                      disabled={isBusy}
                      title={`${cell.date} (${cell.status.replace('_', ' ')})`}
                      onClick={() => {
                        if (!cell.isEditable) {
                          if (cell.status === 'future') {
                            setHint('Future days cannot be logged in advance.')
                          } else if (!cell.isScheduled) {
                            setHint(`"${habit.name}" is not scheduled on ${cell.date}.`)
                          } else {
                            setHint('Check-ins can only be edited for today and the past 2 days.')
                          }
                          return
                        }
                        setHint(null)
                        void onToggleCheckIn(habit.id, cell.date, cell.isChecked)
                      }}
                      className={`flex h-9 items-center justify-center rounded-xl text-xs tabular-nums transition ${cellClass} ${
                        cell.isEditable ? 'cursor-pointer hover:scale-[1.04]' : 'cursor-default'
                      } ${
                        cell.isToday && isDone
                          ? 'ring-2 ring-slate-900 ring-offset-1 dark:ring-white dark:ring-offset-slate-900'
                          : ''
                      }`}
                      style={isDone ? { backgroundColor: habit.color } : undefined}
                    >
                      {cell.dayOfMonth}
                    </button>
                  )
                })}
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
