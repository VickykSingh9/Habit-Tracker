import { Bell, Calendar, Check, ChevronRight, Flame, Pencil, Plus, Trophy } from 'lucide-react'
import { useState } from 'react'
import { formatScheduleSummary } from '../lib/dates'
import {
  calculateHabitStats,
  calculateOverallStats,
  getRecentDaysStatus,
} from '../lib/streaks'
import type { CheckIn, Habit, HabitSchedule } from '../types/habit'
import { HabitIcon } from './HabitIcon'

interface HabitsOverviewViewProps {
  habits: Habit[]
  schedules: HabitSchedule[]
  checkIns: CheckIn[]
  todayStr: string
  onOpenDetail: (habitId: string) => void
  onOpenEdit: (habit: Habit) => void
  onOpenAdd: () => void
}

export function HabitsOverviewView({
  habits,
  schedules,
  checkIns,
  todayStr,
  onOpenDetail,
  onOpenEdit,
  onOpenAdd,
}: HabitsOverviewViewProps) {
  const [showArchived, setShowArchived] = useState(false)

  const activeHabits = habits.filter((h) => !h.archived)
  const archivedHabits = habits.filter((h) => h.archived)
  const displayedHabits = showArchived ? habits : activeHabits

  const schedulesByHabit = new Map<string, HabitSchedule[]>()
  for (const s of schedules) {
    const arr = schedulesByHabit.get(s.habitId) ?? []
    arr.push(s)
    schedulesByHabit.set(s.habitId, arr)
  }

  const checkInsByHabit = new Map<string, Set<string>>()
  for (const c of checkIns) {
    const set = checkInsByHabit.get(c.habitId) ?? new Set<string>()
    set.add(c.date)
    checkInsByHabit.set(c.habitId, set)
  }

  const overall = calculateOverallStats(habits, schedules, checkIns, todayStr)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Progress &amp; Habits
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Weekly, monthly, and 7-day progress report for every habit.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenAdd}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-emerald-600"
        >
          <Plus className="h-4 w-4" />
          New
        </button>
      </div>

      {activeHabits.length > 0 && (
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              This week
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-white">
              {overall.weekRate.rate !== null ? `${overall.weekRate.rate}%` : '—'}
            </p>
            <p className="text-[11px] tabular-nums text-slate-400">
              {overall.weekRate.completed}/{overall.weekRate.scheduled} due
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              This month
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-white">
              {overall.monthRate.rate !== null ? `${overall.monthRate.rate}%` : '—'}
            </p>
            <p className="text-[11px] tabular-nums text-slate-400">
              {overall.monthRate.completed}/{overall.monthRate.scheduled} due
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Best streak
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
              {overall.bestOverallStreak}d
            </p>
            <p className="text-[11px] tabular-nums text-slate-400">
              {overall.activeStreaks} active
            </p>
          </div>
        </div>
      )}

      {archivedHabits.length > 0 && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
          >
            {showArchived
              ? 'Hide archived habits'
              : `Include archived habits (${archivedHabits.length})`}
          </button>
        </div>
      )}

      {displayedHabits.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-8 text-center dark:border-slate-700 dark:bg-slate-900/50">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            No active habits yet.
          </p>
          <button
            type="button"
            onClick={onOpenAdd}
            className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-600"
          >
            <Plus className="h-4 w-4" />
            Create your first habit
          </button>
        </div>
      ) : (
        <ul className="space-y-3">
          {displayedHabits.map((habit) => {
            const habitSchedules = schedulesByHabit.get(habit.id) ?? []
            const checkSet = checkInsByHabit.get(habit.id) ?? new Set<string>()
            const stats = calculateHabitStats(habit, habitSchedules, checkSet, todayStr)
            const recent7 = getRecentDaysStatus(habit, habitSchedules, checkSet, todayStr, 7)

            const weekPct = stats.weekRate.rate ?? 0
            const monthPct = stats.monthRate.rate ?? 0

            return (
              <li
                key={habit.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
              >
                {/* Header Row */}
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenDetail(habit.id)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white"
                      style={{ backgroundColor: habit.color }}
                    >
                      <HabitIcon icon={habit.icon} className="h-5 w-5" />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                          {habit.name}
                        </p>
                        {habit.archived && (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            Archived
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 text-xs text-slate-500 dark:text-slate-400">
                        <span>{formatScheduleSummary(habit.scheduleDays)}</span>
                        {habit.reminderTime && (
                          <span className="inline-flex items-center gap-1">
                            <Bell className="h-3 w-3" />
                            {habit.reminderTime}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    aria-label={`Edit ${habit.name}`}
                    onClick={() => onOpenEdit(habit)}
                    className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                </div>

                {/* Per-Habit Weekly & Monthly Progress Bars */}
                <div className="mt-3.5 grid gap-2.5 sm:grid-cols-2">
                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-600 dark:text-slate-300">
                        This week
                      </span>
                      <span className="tabular-nums font-semibold text-slate-900 dark:text-white">
                        {stats.weekRate.rate !== null
                          ? `${stats.weekRate.rate}% (${stats.weekRate.completed}/${stats.weekRate.scheduled})`
                          : 'No due days'}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${weekPct}%`, backgroundColor: habit.color }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-600 dark:text-slate-300">
                        This month
                      </span>
                      <span className="tabular-nums font-semibold text-slate-900 dark:text-white">
                        {stats.monthRate.rate !== null
                          ? `${stats.monthRate.rate}% (${stats.monthRate.completed}/${stats.monthRate.scheduled})`
                          : 'No due days'}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full opacity-85 transition-all duration-300"
                        style={{ width: `${monthPct}%`, backgroundColor: habit.color }}
                      />
                    </div>
                  </div>
                </div>

                {/* Last 7 Days Strip + Streaks */}
                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <div className="flex items-center gap-1.5" aria-label="Last 7 days progress">
                    {recent7.map((d) => {
                      const isDone = d.status === 'done'
                      const isMissed = d.status === 'missed'
                      const isPending = d.status === 'pending_today'

                      return (
                        <div key={d.date} className="flex flex-col items-center gap-1">
                          <span className="text-[10px] font-medium text-slate-400">
                            {d.dayShort}
                          </span>
                          <span
                            title={`${d.date}: ${d.status.replace('_', ' ')}`}
                            className={`flex h-6 w-6 items-center justify-center rounded-lg text-[10px] ${
                              isDone
                                ? 'text-white'
                                : isPending
                                  ? 'border-2 border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30'
                                  : isMissed
                                    ? 'border border-rose-200 bg-rose-50 text-rose-500 dark:border-rose-900/60 dark:bg-rose-950/40'
                                    : 'bg-slate-100 text-slate-400 dark:bg-slate-800'
                            }`}
                            style={isDone ? { backgroundColor: habit.color } : undefined}
                          >
                            {isDone ? <Check className="h-3.5 w-3.5 stroke-[2.5]" /> : isMissed ? '×' : ''}
                          </span>
                        </div>
                      )
                    })}
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold tabular-nums text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
                      <Flame className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                      {stats.currentStreak}d
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold tabular-nums text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      <Trophy className="h-3 w-3 text-emerald-500" />
                      {stats.bestStreak}d
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenDetail(habit.id)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
                    >
                      <Calendar className="h-3.5 w-3.5" />
                      Calendar
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
