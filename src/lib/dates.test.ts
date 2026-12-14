import { describe, expect, it } from 'vitest'
import {
  daysBetween,
  format12HourTo24Hour,
  formatDisplayTime12h,
  formatScheduleSummary,
  getLocalDateString,
  getMondayOfWeek,
  isWithinBackfillWindow,
  parse24HourTo12Hour,
  shiftDateString,
} from './dates'

describe('dates utilities', () => {
  it('computes local date strings accurately across timezones', () => {
    // 2026-05-10T02:30:00Z is May 9 evening in Los Angeles (UTC-7) and May 10 morning in Kolkata (UTC+5:30)
    const instant = new Date('2026-05-10T02:30:00Z')
    expect(getLocalDateString('America/Los_Angeles', instant)).toBe('2026-05-09')
    expect(getLocalDateString('Asia/Kolkata', instant)).toBe('2026-05-10')
    expect(getLocalDateString('UTC', instant)).toBe('2026-05-10')
  })

  it('shifts dates across month and leap-year boundaries', () => {
    expect(shiftDateString('2024-02-28', 1)).toBe('2024-02-29')
    expect(shiftDateString('2024-03-01', -1)).toBe('2024-02-29')
    expect(shiftDateString('2026-01-01', -1)).toBe('2025-12-31')
  })

  it('enforces the 2-day backfill window strictly', () => {
    const today = '2026-05-10'
    expect(isWithinBackfillWindow('2026-05-10', today)).toBe(true)
    expect(isWithinBackfillWindow('2026-05-09', today)).toBe(true)
    expect(isWithinBackfillWindow('2026-05-08', today)).toBe(true)
    expect(isWithinBackfillWindow('2026-05-07', today)).toBe(false)
    expect(isWithinBackfillWindow('2026-05-11', today)).toBe(false)
  })

  it('finds Monday of the week and calculates day differences', () => {
    // 2026-05-10 is Sunday -> Monday is 2026-05-04
    expect(getMondayOfWeek('2026-05-10')).toBe('2026-05-04')
    expect(daysBetween('2026-05-08', '2026-05-10')).toBe(2)
  })

  it('formats schedule summaries concisely', () => {
    expect(formatScheduleSummary([0, 1, 2, 3, 4, 5, 6])).toBe('Every day')
    expect(formatScheduleSummary([1, 2, 3, 4, 5])).toBe('Weekdays')
    expect(formatScheduleSummary([0, 6])).toBe('Weekends')
    expect(formatScheduleSummary([1, 3, 5])).toBe('Mon, Wed, Fri')
  })

  it('converts between 24h and 12h AM/PM formats accurately', () => {
    expect(parse24HourTo12Hour('00:05')).toEqual({ hour12: 12, minute: 5, period: 'AM' })
    expect(parse24HourTo12Hour('12:30')).toEqual({ hour12: 12, minute: 30, period: 'PM' })
    expect(parse24HourTo12Hour('21:45')).toEqual({ hour12: 9, minute: 45, period: 'PM' })
    expect(format12HourTo24Hour(12, 0, 'AM')).toBe('00:00')
    expect(format12HourTo24Hour(12, 15, 'PM')).toBe('12:15')
    expect(format12HourTo24Hour(9, 30, 'PM')).toBe('21:30')
    expect(formatDisplayTime12h('23:30')).toBe('11:30 PM')
  })
})
