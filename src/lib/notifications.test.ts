import { describe, expect, it } from 'vitest'
import type { CheckIn, Habit } from '../types/habit'
import { findDueRemindersNow } from './notifications'

function makeHabit(overrides: Partial<Habit> = {}): Habit {
  return {
    id: 'h1',
    userId: 'u1',
    name: 'Read 20 pages',
    icon: 'book',
    color: '#3B82F6',
    scheduleDays: [0, 1, 2, 3, 4, 5, 6],
    reminderTime: '18:00',
    archived: false,
    createdDate: '2026-05-01',
    createdAt: '2026-05-01T00:00:00Z',
    ...overrides,
  }
}

describe('reminder matching', () => {
  it('matches active, scheduled, unchecked habits at their local reminder time', () => {
    // 2026-05-10T12:30:00Z = 18:00 in Asia/Kolkata (UTC+5:30)
    const now = new Date('2026-05-10T12:30:00Z')
    const hDue = makeHabit({ id: 'due', reminderTime: '18:00' })
    const hDone = makeHabit({ id: 'done', reminderTime: '18:00' })
    const hArchived = makeHabit({ id: 'arch', reminderTime: '18:00', archived: true })
    const hOtherTime = makeHabit({ id: 'later', reminderTime: '20:00' })

    const checkIns: CheckIn[] = [
      { id: 'c1', habitId: 'done', date: '2026-05-10', createdAt: '2026-05-10T08:00:00Z' },
    ]

    const result = findDueRemindersNow(
      [hDue, hDone, hArchived, hOtherTime],
      [],
      checkIns,
      'Asia/Kolkata',
      now,
      1,
    )

    expect(result.map((h) => h.id)).toEqual(['due'])
  })

  it('skips habits not scheduled on the local weekday', () => {
    // 2026-05-10 is Sunday (0); habit is Mon-Fri [1,2,3,4,5]
    const now = new Date('2026-05-10T12:30:00Z')
    const weekdayOnly = makeHabit({ scheduleDays: [1, 2, 3, 4, 5], reminderTime: '18:00' })

    const result = findDueRemindersNow([weekdayOnly], [], [], 'Asia/Kolkata', now, 1)
    expect(result).toHaveLength(0)
  })
})
