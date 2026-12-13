import { Check, Flame } from 'lucide-react'
import { useState } from 'react'
import { getWeekday, isWithinBackfillWindow, shiftDateString } from '../lib/dates'
import { calculateHabitStats, isHabitScheduledOnDate } from '../lib/streaks'
import type { Habit, HabitSchedule } from '../types/habit'
import { HabitIcon } from './HabitIcon'

interface TodayCompactListProps {
  habits: Habit[]
  schedulesByHabit: Map<string, HabitSchedule[]>
  checkInDatesByHabit: Map<string, Set<string>>
  todayStr: string
  busyHabitId: string | null
  onToggleCheckIn: (habitId: string, date: string, currentlyChecked: boolean) => Promise<void>
  onOpenHabitDetail: (habitId: string) => void
}

const SINGLE_LETTER_DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

export function TodayCompactList({
  habits,
  schedulesByHabit,
  checkInDatesByHabit,
  todayStr,
  busyHabitId,
  onToggleCheckIn,
  onOpenHabitDetail,
}: TodayCompactListProps) {
  const [hint, setHint] = useState<string | null>(null)

  const days = [-4, -3, -2, -1, 0].map((offset) => {
    const date = shiftDateString(todayStr, offset)
    return {
      date,
      letter: SINGLE_LETTER_DAYS[getWeekday(date)],
      dayNum: Number(date.slice(8, 10)),
      isToday: offset === 0,
    }
  })

  async function handleTileClick(
    habit: Habit,
    date: string,
    isChecked: boolean,
    isScheduled: boolean,
  ) {
    if (date < habit.createdDate) {
      setHint(`"${habit.name}" starts on ${habit.createdDate}.`)
      return
    }
    if (!isWithinBackfillWindow(date, todayStr)) {
      setHint('Check-ins can only be edited for today and the past 2 days.')
      return
    }
    if (!isScheduled && !isChecked) {
      setHint(`"${habit.name}" is not scheduled on ${date}.`)
      return
    }

    setHint(null)
    await onToggleCheckIn(habit.id, date, isChecked)
  }

  return (
    <div className="space-y-3">
      {/* 5-day column header aligned with the 5 tiles */}
      <div className="grid grid-cols-5 justify-items-center gap-2 px-3.5 sm:pl-14">
        {days.map((d) => (
          <div key={d.date} className="flex flex-col items-center">
            <span
              className={`text-[11px] font-semibold ${
                d.isToday ? 'text-slate-900 dark:text-white' : 'text-slate-400'
              }`}
            >
              {d.letter}
            </span>
            <span
              className={`text-xs tabular-nums ${
                d.isToday
                  ? 'font-bold text-slate-900 dark:text-white'
                  : 'font-medium text-slate-500 dark:text-slate-400'
              }`}
            >
              {d.dayNum}
            </span>
          </div>
        ))}
      </div>

      {hint && (
        <p className="rounded-xl bg-slate-200/70 px-3 py-2 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-300">
          {hint}
        </p>
      )}

      <ul className="space-y-3">
        {habits.map((habit) => {
          const habitSchedules = schedulesByHabit.get(habit.id) ?? []
          const checkSet = checkInDatesByHabit.get(habit.id) ?? new Set<string>()
          const stats = calculateHabitStats(habit, habitSchedules, checkSet, todayStr)
          const isBusy = busyHabitId === habit.id

          return (
            <li
              key={habit.id}
              className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
            >
              {/* Habit header */}
              <div className="flex items-center justify-between gap-2">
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

              {/* 5 interactive day tiles */}
              <div className="mt-3 grid grid-cols-5 justify-items-center gap-2 sm:pl-10">
                {days.map((d) => {
                  const isChecked = checkSet.has(d.date)
                  const isScheduled = isHabitScheduledOnDate(habit, habitSchedules, d.date)
                  const canEdit =
                    isWithinBackfillWindow(d.date, todayStr) &&
                    d.date >= habit.createdDate &&
                    (isScheduled || isChecked)

                  let tileStyle =
                    'bg-slate-100 text-transparent dark:bg-slate-800/80'

                  if (isChecked) {
                    tileStyle = 'text-white shadow-xs'
                  } else if (d.isToday && isScheduled) {
                    tileStyle =
                      'border-2 border-slate-900 bg-slate-100 text-transparent dark:border-white dark:bg-slate-200'
                  } else if (canEdit) {
                    tileStyle =
                      'border border-slate-200 bg-slate-50 text-transparent hover:border-slate-400 dark:border-slate-700 dark:bg-slate-800'
                  } else if (!isScheduled || d.date < habit.createdDate) {
                    tileStyle = 'bg-slate-100/50 opacity-45 dark:bg-slate-800/40'
                  }

                  return (
                    <button
                      key={d.date}
                      type="button"
                      disabled={isBusy}
                      aria-label={`${habit.name} on ${d.date}`}
                      aria-pressed={isChecked}
                      onClick={() => void handleTileClick(habit, d.date, isChecked, isScheduled)}
                      className={`flex h-11 w-11 items-center justify-center rounded-xl transition active:scale-95 sm:h-12 sm:w-12 ${tileStyle} ${
                        canEdit ? 'cursor-pointer' : 'cursor-default'
                      }`}
                      style={isChecked ? { backgroundColor: habit.color } : undefined}
                    >
                      {isChecked && <Check className="h-5 w-5 stroke-[2.5]" />}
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
