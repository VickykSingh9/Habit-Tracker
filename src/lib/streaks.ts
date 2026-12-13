import type {
  CalendarCell,
  CalendarDayStatus,
  CompletionRate,
  Habit,
  HabitSchedule,
  HabitStats,
} from '../types/habit'
import {
  formatDateUTC,
  getDaysInMonth,
  getMondayOfWeek,
  getMonthStart,
  getWeekday,
  isWithinBackfillWindow,
  shiftDateString,
} from './dates'

/**
 * Resolves the schedule_days active for a habit on `dateStr`.
 * Past days follow the schedule effective on that date (new edits apply forward only).
 */
export function getEffectiveScheduleDays(
  habit: Habit,
  schedules: HabitSchedule[],
  dateStr: string,
): number[] {
  if (schedules.length === 0) {
    return habit.scheduleDays
  }

  let bestMatch: HabitSchedule | null = null
  let earliest: HabitSchedule = schedules[0]

  for (const s of schedules) {
    if (s.effectiveFrom < earliest.effectiveFrom) {
      earliest = s
    }
    if (s.effectiveFrom <= dateStr) {
      if (!bestMatch || s.effectiveFrom > bestMatch.effectiveFrom) {
        bestMatch = s
      }
    }
  }

  return (bestMatch ?? earliest).scheduleDays
}

export function isHabitScheduledOnDate(
  habit: Habit,
  schedules: HabitSchedule[],
  dateStr: string,
): boolean {
  if (dateStr < habit.createdDate) {
    return false
  }
  const activeDays = getEffectiveScheduleDays(habit, schedules, dateStr)
  return activeDays.includes(getWeekday(dateStr))
}

function computePeriodRate(
  habit: Habit,
  schedules: HabitSchedule[],
  checkInDates: Set<string>,
  startDate: string,
  endDate: string,
  todayStr: string,
): CompletionRate {
  const effectiveStart = startDate > habit.createdDate ? startDate : habit.createdDate
  const effectiveEnd = endDate < todayStr ? endDate : todayStr

  if (effectiveStart > effectiveEnd) {
    return { completed: 0, scheduled: 0, rate: null }
  }

  let scheduled = 0
  let completed = 0
  let cursor = effectiveStart

  while (cursor <= effectiveEnd) {
    const isScheduled = isHabitScheduledOnDate(habit, schedules, cursor)
    const isChecked = checkInDates.has(cursor)

    if (cursor === todayStr) {
      // Today does not count as missed until the day ends; count it if checked in.
      if (isScheduled && isChecked) {
        scheduled += 1
        completed += 1
      }
    } else if (isScheduled) {
      scheduled += 1
      if (isChecked) {
        completed += 1
      }
    }

    cursor = shiftDateString(cursor, 1)
  }

  return {
    completed,
    scheduled,
    rate: scheduled > 0 ? Math.round((completed / scheduled) * 100) : null,
  }
}

export function calculateHabitStats(
  habit: Habit,
  schedules: HabitSchedule[],
  checkInDates: Set<string>,
  todayStr: string,
): HabitStats {
  // 1. Current streak: walk backward from yesterday; unscheduled days never break streak.
  let pastStreak = 0
  let cursor = shiftDateString(todayStr, -1)

  while (cursor >= habit.createdDate) {
    const isScheduled = isHabitScheduledOnDate(habit, schedules, cursor)
    if (isScheduled) {
      if (checkInDates.has(cursor)) {
        pastStreak += 1
      } else {
        break
      }
    }
    cursor = shiftDateString(cursor, -1)
  }

  // Today does not break streak if unchecked; checking it extends streak immediately.
  const todayChecked = todayStr >= habit.createdDate && checkInDates.has(todayStr)
  const currentStreak = todayChecked ? pastStreak + 1 : pastStreak

  // 2. Best streak across entire history from createdDate..todayStr
  let bestStreak = 0
  let running = 0
  let scan = habit.createdDate

  while (scan <= todayStr) {
    const isScheduled = isHabitScheduledOnDate(habit, schedules, scan)
    const isChecked = checkInDates.has(scan)

    if (isScheduled) {
      if (isChecked) {
        running += 1
        if (running > bestStreak) bestStreak = running
      } else if (scan < todayStr) {
        running = 0
      }
    } else if (isChecked) {
      running += 1
      if (running > bestStreak) bestStreak = running
    }

    scan = shiftDateString(scan, 1)
  }

  bestStreak = Math.max(bestStreak, currentStreak)

  const weekStart = getMondayOfWeek(todayStr)
  const monthStart = getMonthStart(todayStr)

  return {
    currentStreak,
    bestStreak,
    weekRate: computePeriodRate(habit, schedules, checkInDates, weekStart, todayStr, todayStr),
    monthRate: computePeriodRate(habit, schedules, checkInDates, monthStart, todayStr, todayStr),
    allTimeRate: computePeriodRate(
      habit,
      schedules,
      checkInDates,
      habit.createdDate,
      todayStr,
      todayStr,
    ),
    totalCheckIns: checkInDates.size,
  }
}

export function getMonthCalendarDays(
  year: number,
  monthIndex0: number,
  habit: Habit,
  schedules: HabitSchedule[],
  checkInDates: Set<string>,
  todayStr: string,
): CalendarCell[] {
  const firstOfMonth = formatDateUTC(new Date(Date.UTC(year, monthIndex0, 1)))
  const firstWeekday = getWeekday(firstOfMonth) // 0=Sun..6=Sat
  const leadingEmptyDays = firstWeekday === 0 ? 6 : firstWeekday - 1 // Monday-first grid
  const daysInMonth = getDaysInMonth(year, monthIndex0)

  const totalCells = Math.ceil((leadingEmptyDays + daysInMonth) / 7) * 7
  const gridStart = shiftDateString(firstOfMonth, -leadingEmptyDays)

  const cells: CalendarCell[] = []
  for (let i = 0; i < totalCells; i++) {
    const date = shiftDateString(gridStart, i)
    const isCurrentMonth =
      Number(date.slice(0, 4)) === year && Number(date.slice(5, 7)) === monthIndex0 + 1
    const dayOfMonth = Number(date.slice(8, 10))
    const isToday = date === todayStr
    const isChecked = checkInDates.has(date)
    const isScheduled = isHabitScheduledOnDate(habit, schedules, date)

    let status: CalendarDayStatus
    if (date > todayStr) {
      status = 'future'
    } else if (date < habit.createdDate) {
      status = 'before_created'
    } else if (isChecked) {
      status = 'done'
    } else if (!isScheduled) {
      status = 'unscheduled'
    } else if (isToday) {
      status = 'pending_today'
    } else {
      status = 'missed'
    }

    const isEditable =
      isWithinBackfillWindow(date, todayStr) &&
      date >= habit.createdDate &&
      (isScheduled || isChecked)

    cells.push({
      date,
      dayOfMonth,
      isCurrentMonth,
      status,
      isScheduled,
      isChecked,
      isEditable,
      isToday,
    })
  }

  return cells
}

export interface OverallStats {
  weekRate: CompletionRate
  monthRate: CompletionRate
  activeStreaks: number
  bestOverallStreak: number
}

export function calculateOverallStats(
  habits: Habit[],
  schedules: HabitSchedule[],
  checkIns: { habitId: string; date: string }[],
  todayStr: string,
): OverallStats {
  const activeHabits = habits.filter((h) => !h.archived)

  let weekCompleted = 0
  let weekScheduled = 0
  let monthCompleted = 0
  let monthScheduled = 0
  let activeStreaks = 0
  let bestOverallStreak = 0

  for (const habit of activeHabits) {
    const habitSchedules = schedules.filter((s) => s.habitId === habit.id)
    const checkSet = new Set(checkIns.filter((c) => c.habitId === habit.id).map((c) => c.date))
    const stats = calculateHabitStats(habit, habitSchedules, checkSet, todayStr)

    weekCompleted += stats.weekRate.completed
    weekScheduled += stats.weekRate.scheduled
    monthCompleted += stats.monthRate.completed
    monthScheduled += stats.monthRate.scheduled
    if (stats.currentStreak > 0) activeStreaks += 1
    if (stats.bestStreak > bestOverallStreak) bestOverallStreak = stats.bestStreak
  }

  return {
    weekRate: {
      completed: weekCompleted,
      scheduled: weekScheduled,
      rate: weekScheduled > 0 ? Math.round((weekCompleted / weekScheduled) * 100) : null,
    },
    monthRate: {
      completed: monthCompleted,
      scheduled: monthScheduled,
      rate: monthScheduled > 0 ? Math.round((monthCompleted / monthScheduled) * 100) : null,
    },
    activeStreaks,
    bestOverallStreak,
  }
}

export interface RecentDayStatus {
  date: string
  dayShort: string
  status: CalendarDayStatus
}

const SHORT_WEEKDAY_LABELS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']

export function getRecentDaysStatus(
  habit: Habit,
  schedules: HabitSchedule[],
  checkInDates: Set<string>,
  todayStr: string,
  count = 7,
): RecentDayStatus[] {
  const result: RecentDayStatus[] = []
  for (let offset = count - 1; offset >= 0; offset--) {
    const date = shiftDateString(todayStr, -offset)
    const dayShort = SHORT_WEEKDAY_LABELS[getWeekday(date)]
    const isChecked = checkInDates.has(date)
    const isScheduled = isHabitScheduledOnDate(habit, schedules, date)

    let status: CalendarDayStatus
    if (date < habit.createdDate) {
      status = 'before_created'
    } else if (isChecked) {
      status = 'done'
    } else if (!isScheduled) {
      status = 'unscheduled'
    } else if (date === todayStr) {
      status = 'pending_today'
    } else {
      status = 'missed'
    }

    result.push({ date, dayShort, status })
  }
  return result
}
