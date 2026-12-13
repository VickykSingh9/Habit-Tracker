import type { HabitDraft, HabitIconId } from '../types/habit'

export const HABIT_COLORS = [
  { name: 'Emerald', value: '#10B981' },
  { name: 'Blue', value: '#3B82F6' },
  { name: 'Violet', value: '#8B5CF6' },
  { name: 'Amber', value: '#F59E0B' },
  { name: 'Rose', value: '#F43F5E' },
  { name: 'Teal', value: '#14B8A6' },
  { name: 'Indigo', value: '#6366F1' },
  { name: 'Orange', value: '#F97316' },
] as const

export const HABIT_ICONS: { id: HabitIconId; label: string }[] = [
  { id: 'sparkles', label: 'General' },
  { id: 'book', label: 'Reading' },
  { id: 'brain', label: 'Study' },
  { id: 'dumbbell', label: 'Exercise' },
  { id: 'moon', label: 'Sleep' },
  { id: 'droplet', label: 'Hydration' },
  { id: 'heart', label: 'Health' },
  { id: 'code', label: 'Coding' },
  { id: 'sun', label: 'Morning' },
  { id: 'music', label: 'Practice' },
  { id: 'leaf', label: 'Mindful' },
  { id: 'target', label: 'Focus' },
]

export const WEEKDAYS = [
  { day: 1, short: 'M', label: 'Mon' },
  { day: 2, short: 'T', label: 'Tue' },
  { day: 3, short: 'W', label: 'Wed' },
  { day: 4, short: 'T', label: 'Thu' },
  { day: 5, short: 'F', label: 'Fri' },
  { day: 6, short: 'S', label: 'Sat' },
  { day: 0, short: 'S', label: 'Sun' },
] as const

export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6]

export const QUICK_HABIT_TEMPLATES: HabitDraft[] = [
  {
    name: 'Read 20 pages',
    icon: 'book',
    color: '#3B82F6',
    scheduleDays: ALL_DAYS,
    reminderTime: '21:00',
  },
  {
    name: 'Deep study session',
    icon: 'brain',
    color: '#8B5CF6',
    scheduleDays: [1, 2, 3, 4, 5],
    reminderTime: '18:00',
  },
  {
    name: 'Exercise 30 mins',
    icon: 'dumbbell',
    color: '#10B981',
    scheduleDays: [1, 3, 5, 6],
    reminderTime: '07:30',
  },
  {
    name: 'In bed by 11 PM',
    icon: 'moon',
    color: '#6366F1',
    scheduleDays: ALL_DAYS,
    reminderTime: '22:30',
  },
]

export const COMMON_TIMEZONES = [
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Toronto',
  'America/Sao_Paulo',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Asia/Dubai',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Asia/Seoul',
  'Australia/Sydney',
  'Pacific/Auckland',
]
