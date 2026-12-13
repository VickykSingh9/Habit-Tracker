export type ThemeMode = 'light' | 'dark' | 'system'

export interface UserProfile {
  id: string
  email: string
  name: string
  timezone: string
  theme: ThemeMode
  isDemo?: boolean
}

export interface Habit {
  id: string
  userId: string
  name: string
  icon: HabitIconId
  color: string
  scheduleDays: number[] // 0 = Sun, 1 = Mon, ..., 6 = Sat
  reminderTime: string | null // 'HH:MM' or null
  archived: boolean
  createdDate: string // 'YYYY-MM-DD' in user's timezone at creation
  createdAt: string
}

export interface HabitSchedule {
  id: string
  habitId: string
  scheduleDays: number[]
  effectiveFrom: string // 'YYYY-MM-DD'
  createdAt: string
}

export interface CheckIn {
  id: string
  habitId: string
  date: string // 'YYYY-MM-DD'
  createdAt: string
}

export interface HabitDraft {
  name: string
  icon: HabitIconId
  color: string
  scheduleDays: number[]
  reminderTime: string | null
}

export type HabitIconId =
  | 'book'
  | 'dumbbell'
  | 'moon'
  | 'brain'
  | 'droplet'
  | 'heart'
  | 'code'
  | 'sun'
  | 'music'
  | 'leaf'
  | 'target'
  | 'sparkles'

export interface CompletionRate {
  completed: number
  scheduled: number
  rate: number | null // 0..100 or null if no scheduled days yet
}

export interface HabitStats {
  currentStreak: number
  bestStreak: number
  weekRate: CompletionRate
  monthRate: CompletionRate
  allTimeRate: CompletionRate
  totalCheckIns: number
}

export type CalendarDayStatus =
  | 'done'
  | 'missed'
  | 'pending_today'
  | 'unscheduled'
  | 'future'
  | 'before_created'

export interface CalendarCell {
  date: string // 'YYYY-MM-DD'
  dayOfMonth: number
  isCurrentMonth: boolean
  status: CalendarDayStatus
  isScheduled: boolean
  isChecked: boolean
  isEditable: boolean
  isToday: boolean
}
