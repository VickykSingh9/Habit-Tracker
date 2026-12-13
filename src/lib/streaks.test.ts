import { describe, expect, it } from 'vitest'
import type { Habit, HabitSchedule } from '../types/habit'
import {
  calculateHabitStats,
  calculateOverallStats,
  getMonthCalendarDays,
  getRecentDaysStatus,
  isHabitScheduledOnDate,
} from './streaks'

function makeHabit(overrides: Partial<Habit> = {}): Habit {
  return {
    id: 'habit-1',
    userId: 'user-1',
    name: 'Read 20 pages',
    icon: 'book',
    color: '#10B981',
    scheduleDays: [0, 1, 2, 3, 4, 5, 6],
    reminderTime: null,
    archived: false,
    createdDate: '2026-05-01',
    createdAt: '2026-05-01T08:00:00Z',
    ...overrides,
  }
}

describe('streak & history engine', () => {
  it('keeps streak intact when today is not yet checked in (today grace rule)', () => {
    const habit = makeHabit({ createdDate: '2026-05-01' })
    const checkIns = new Set(['2026-05-07', '2026-05-08', '2026-05-09'])
    const stats = calculateHabitStats(habit, [], checkIns, '2026-05-10')

    expect(stats.currentStreak).toBe(3)
    expect(stats.bestStreak).toBe(3)

    // Checking today immediately increments currentStreak to 4
    checkIns.add('2026-05-10')
    const afterCheck = calculateHabitStats(habit, [], checkIns, '2026-05-10')
    expect(afterCheck.currentStreak).toBe(4)
    expect(afterCheck.bestStreak).toBe(4)
  })

  it('never breaks streak on unscheduled days', () => {
    // Mon/Wed/Fri = [1, 3, 5]
    // May 2026: May 4=Mon, May 6=Wed, May 8=Fri, May 11=Mon
    const habit = makeHabit({
      createdDate: '2026-05-04',
      scheduleDays: [1, 3, 5],
    })
    const checkIns = new Set(['2026-05-04', '2026-05-06', '2026-05-08'])
    // On Sunday May 10 (unscheduled), streak should still be 3
    const statsSun = calculateHabitStats(habit, [], checkIns, '2026-05-10')
    expect(statsSun.currentStreak).toBe(3)
    expect(statsSun.weekRate).toEqual({ completed: 3, scheduled: 3, rate: 100 })
  })

  it('resets current streak when a past scheduled day is missed while preserving best streak', () => {
    const habit = makeHabit({ createdDate: '2026-05-01' })
    // Streak of 4 on May 1..4, missed May 5, checked May 8..9
    const checkIns = new Set([
      '2026-05-01',
      '2026-05-02',
      '2026-05-03',
      '2026-05-04',
      '2026-05-08',
      '2026-05-09',
    ])
    const stats = calculateHabitStats(habit, [], checkIns, '2026-05-10')

    expect(stats.currentStreak).toBe(2)
    expect(stats.bestStreak).toBe(4)
    // Past days May 1..9 = 9 scheduled, 6 completed (May 10 unchecked so excluded until day ends)
    expect(stats.monthRate).toEqual({ completed: 6, scheduled: 9, rate: 67 })
  })

  it('evaluates past days under historical schedule when schedule is edited forward', () => {
    // Created May 4 (Mon) with Mon/Wed/Fri. On May 9 (Sat), user edits schedule to Daily.
    // May 5 (Tue) and May 7 (Thu) should remain unscheduled, so streak is NOT broken!
    const habit = makeHabit({
      createdDate: '2026-05-04',
      scheduleDays: [0, 1, 2, 3, 4, 5, 6],
    })
    const schedules: HabitSchedule[] = [
      {
        id: 's1',
        habitId: habit.id,
        scheduleDays: [1, 3, 5],
        effectiveFrom: '2026-05-04',
        createdAt: '2026-05-04T08:00:00Z',
      },
      {
        id: 's2',
        habitId: habit.id,
        scheduleDays: [0, 1, 2, 3, 4, 5, 6],
        effectiveFrom: '2026-05-09',
        createdAt: '2026-05-09T09:00:00Z',
      },
    ]

    expect(isHabitScheduledOnDate(habit, schedules, '2026-05-05')).toBe(false)
    expect(isHabitScheduledOnDate(habit, schedules, '2026-05-09')).toBe(true)

    const checkIns = new Set(['2026-05-04', '2026-05-06', '2026-05-08', '2026-05-09'])
    const stats = calculateHabitStats(habit, schedules, checkIns, '2026-05-10')
    expect(stats.currentStreak).toBe(4)
    expect(stats.monthRate).toEqual({ completed: 4, scheduled: 4, rate: 100 })
  })

  it('marks calendar cell statuses and 2-day editability accurately', () => {
    const habit = makeHabit({ createdDate: '2026-05-05' })
    const checkIns = new Set(['2026-05-05', '2026-05-08'])
    const cells = getMonthCalendarDays(2026, 4, habit, [], checkIns, '2026-05-10')

    const byDate = new Map(cells.map((c) => [c.date, c]))
    expect(byDate.get('2026-05-04')?.status).toBe('before_created')
    expect(byDate.get('2026-05-05')?.status).toBe('done')
    expect(byDate.get('2026-05-05')?.isEditable).toBe(false)
    expect(byDate.get('2026-05-06')?.status).toBe('missed')
    expect(byDate.get('2026-05-06')?.isEditable).toBe(false)
    expect(byDate.get('2026-05-08')?.status).toBe('done')
    expect(byDate.get('2026-05-08')?.isEditable).toBe(true)
    expect(byDate.get('2026-05-09')?.status).toBe('missed')
    expect(byDate.get('2026-05-09')?.isEditable).toBe(true)
    expect(byDate.get('2026-05-10')?.status).toBe('pending_today')
    expect(byDate.get('2026-05-10')?.isEditable).toBe(true)
    expect(byDate.get('2026-05-11')?.status).toBe('future')
    expect(byDate.get('2026-05-11')?.isEditable).toBe(false)
  })

  it('computes 7-day status strip and aggregate overall stats', () => {
    const h1 = makeHabit({ id: 'h1', createdDate: '2026-05-01', scheduleDays: [0, 1, 2, 3, 4, 5, 6] })
    const h2 = makeHabit({ id: 'h2', createdDate: '2026-05-01', scheduleDays: [1, 3, 5] })

    // Today = Sunday May 10
    const recentH2 = getRecentDaysStatus(h2, [], new Set(['2026-05-04', '2026-05-08']), '2026-05-10', 7)
    expect(recentH2.map((d) => `${d.dayShort}:${d.status}`)).toEqual([
      'Mo:done',
      'Tu:unscheduled',
      'We:missed',
      'Th:unscheduled',
      'Fr:done',
      'Sa:unscheduled',
      'Su:unscheduled',
    ])

    const overall = calculateOverallStats(
      [h1, h2],
      [],
      [
        { habitId: 'h1', date: '2026-05-08' },
        { habitId: 'h1', date: '2026-05-09' },
        { habitId: 'h2', date: '2026-05-04' },
        { habitId: 'h2', date: '2026-05-08' },
      ],
      '2026-05-10',
    )

    // Week May 4..9 (May 10 is Sunday unchecked): h1 had 6 due (2 done), h2 had 3 due (2 done) => 4/9 = 44%
    expect(overall.weekRate).toEqual({ completed: 4, scheduled: 9, rate: 44 })
    expect(overall.activeStreaks).toBe(2)
    expect(overall.bestOverallStreak).toBe(2)
  })
})
