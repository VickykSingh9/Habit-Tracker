export function detectBrowserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  } catch {
    return 'UTC'
  }
}

export function isValidTimezone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz })
    return true
  } catch {
    return false
  }
}

export function getLocalDateString(timezone: string, now: Date = new Date()): string {
  const safeTz = isValidTimezone(timezone) ? timezone : 'UTC'
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)

  const year = parts.find((p) => p.type === 'year')?.value ?? '1970'
  const month = parts.find((p) => p.type === 'month')?.value ?? '01'
  const day = parts.find((p) => p.type === 'day')?.value ?? '01'
  return `${year}-${month}-${day}`
}

export function parseDateStringUTC(dateStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day))
}

export function formatDateUTC(date: Date): string {
  const y = date.getUTCFullYear()
  const m = String(date.getUTCMonth() + 1).padStart(2, '0')
  const d = String(date.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function shiftDateString(dateStr: string, deltaDays: number): string {
  const dt = parseDateStringUTC(dateStr)
  dt.setUTCDate(dt.getUTCDate() + deltaDays)
  return formatDateUTC(dt)
}

export function getWeekday(dateStr: string): number {
  return parseDateStringUTC(dateStr).getUTCDay()
}

export function daysBetween(startDateStr: string, endDateStr: string): number {
  const start = parseDateStringUTC(startDateStr).getTime()
  const end = parseDateStringUTC(endDateStr).getTime()
  return Math.round((end - start) / 86_400_000)
}

export function isWithinBackfillWindow(dateStr: string, todayStr: string): boolean {
  const diff = daysBetween(dateStr, todayStr)
  return diff >= 0 && diff <= 2
}

export function getMondayOfWeek(dateStr: string): string {
  const day = getWeekday(dateStr) // 0=Sun..6=Sat
  const offsetFromMonday = day === 0 ? 6 : day - 1
  return shiftDateString(dateStr, -offsetFromMonday)
}

export function getMonthStart(dateStr: string): string {
  return `${dateStr.slice(0, 7)}-01`
}

export function getDaysInMonth(year: number, monthIndex0: number): number {
  return new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate()
}

export function formatDisplayDate(dateStr: string, todayStr: string): string {
  const diff = daysBetween(dateStr, todayStr)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Yesterday'
  if (diff === 2) return '2 days ago'

  const dt = parseDateStringUTC(dateStr)
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(dt)
}

export function formatLongDate(dateStr: string): string {
  const dt = parseDateStringUTC(dateStr)
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  }).format(dt)
}

export function formatScheduleSummary(scheduleDays: number[]): string {
  if (scheduleDays.length === 7) return 'Every day'
  const sorted = [...scheduleDays].sort((a, b) => a - b)
  if (sorted.join(',') === '1,2,3,4,5') return 'Weekdays'
  if (sorted.join(',') === '0,6') return 'Weekends'
  const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const monFirstOrder = [1, 2, 3, 4, 5, 6, 0]
  return monFirstOrder
    .filter((d) => scheduleDays.includes(d))
    .map((d) => names[d])
    .join(', ')
}

export type TimePeriod = 'AM' | 'PM'

export function parse24HourTo12Hour(hhmm: string): {
  hour12: number
  minute: number
  period: TimePeriod
} {
  if (!hhmm || !hhmm.includes(':')) {
    return { hour12: 9, minute: 0, period: 'AM' }
  }
  const [hRaw, mRaw] = hhmm.split(':').map(Number)
  const h = Number.isFinite(hRaw) ? ((hRaw % 24) + 24) % 24 : 9
  const m = Number.isFinite(mRaw) ? ((mRaw % 60) + 60) % 60 : 0
  const period: TimePeriod = h >= 12 ? 'PM' : 'AM'
  const hour12 = h % 12 === 0 ? 12 : h % 12
  return { hour12, minute: m, period }
}

export function format12HourTo24Hour(hour12: number, minute: number, period: TimePeriod): string {
  let h24 = hour12 % 12
  if (period === 'PM') h24 += 12
  return `${String(h24).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

export function formatDisplayTime12h(hhmm: string): string {
  const { hour12, minute, period } = parse24HourTo12Hour(hhmm)
  return `${String(hour12).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${period}`
}
