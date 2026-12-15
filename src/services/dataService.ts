import type { User } from '@supabase/supabase-js'
import { detectBrowserTimezone, getLocalDateString, isWithinBackfillWindow, shiftDateString } from '../lib/dates'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import type {
  CheckIn,
  Habit,
  HabitDraft,
  HabitSchedule,
  ThemeMode,
  UserProfile,
} from '../types/habit'

export interface AppDataset {
  profile: UserProfile
  habits: Habit[]
  schedules: HabitSchedule[]
  checkIns: CheckIn[]
}

const DEMO_STORAGE_KEY = 'cadence_demo_store_v1'
const DEMO_SESSION_KEY = 'cadence_demo_active_v1'

interface DemoStore {
  profile: UserProfile
  habits: Habit[]
  schedules: HabitSchedule[]
  checkIns: CheckIn[]
}

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

function buildSeedDemoStore(): DemoStore {
  const tz = detectBrowserTimezone()
  const today = getLocalDateString(tz)
  const created14 = shiftDateString(today, -14)
  const userId = 'demo-user'

  const habits: Habit[] = [
    {
      id: 'demo-h1',
      userId,
      name: 'Read 20 pages',
      icon: 'book',
      color: '#3B82F6',
      scheduleDays: [0, 1, 2, 3, 4, 5, 6],
      reminderTime: '21:00',
      archived: false,
      createdDate: created14,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'demo-h2',
      userId,
      name: 'Exercise 30 mins',
      icon: 'dumbbell',
      color: '#10B981',
      scheduleDays: [1, 3, 5, 6],
      reminderTime: '07:30',
      archived: false,
      createdDate: created14,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'demo-h3',
      userId,
      name: 'Deep study block',
      icon: 'brain',
      color: '#8B5CF6',
      scheduleDays: [1, 2, 3, 4, 5],
      reminderTime: '18:00',
      archived: false,
      createdDate: created14,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'demo-h4',
      userId,
      name: 'No screens after 11 PM',
      icon: 'moon',
      color: '#6366F1',
      scheduleDays: [0, 1, 2, 3, 4, 5, 6],
      reminderTime: '22:45',
      archived: false,
      createdDate: created14,
      createdAt: new Date().toISOString(),
    },
  ]

  const schedules: HabitSchedule[] = habits.map((h) => ({
    id: `sched-${h.id}`,
    habitId: h.id,
    scheduleDays: h.scheduleDays,
    effectiveFrom: h.createdDate,
    createdAt: h.createdAt,
  }))

  const checkIns: CheckIn[] = []
  for (let offset = 14; offset >= 1; offset--) {
    const d = shiftDateString(today, -offset)
    const dt = new Date(`${d}T12:00:00Z`)
    const day = dt.getUTCDay()

    for (const h of habits) {
      if (!h.scheduleDays.includes(day)) continue
      // Leave a natural realistic pattern (a couple misses early on, strong recent streak)
      const isRecentStreak = offset <= 5
      const missedEarly = offset === 8 && h.id === 'demo-h1'
      const missedMid = offset === 10 && h.id === 'demo-h4'
      if (isRecentStreak || (!missedEarly && !missedMid && offset !== 12)) {
        checkIns.push({
          id: makeId(),
          habitId: h.id,
          date: d,
          createdAt: new Date().toISOString(),
        })
      }
    }
  }

  return {
    profile: {
      id: userId,
      email: 'demo@cadence.app',
      name: 'Demo User',
      timezone: tz,
      theme: 'system',
      isDemo: true,
    },
    habits,
    schedules,
    checkIns,
  }
}

function readDemoStore(): DemoStore {
  const raw = localStorage.getItem(DEMO_STORAGE_KEY)
  if (!raw) {
    const seeded = buildSeedDemoStore()
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(seeded))
    return seeded
  }
  try {
    return JSON.parse(raw) as DemoStore
  } catch {
    const seeded = buildSeedDemoStore()
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(seeded))
    return seeded
  }
}

function writeDemoStore(store: DemoStore): void {
  localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(store))
}

export function isDemoSessionActive(): boolean {
  return localStorage.getItem(DEMO_SESSION_KEY) === 'true'
}

export function enterDemoSession(): AppDataset {
  localStorage.setItem(DEMO_SESSION_KEY, 'true')
  return readDemoStore()
}

export function exitDemoSession(): void {
  localStorage.removeItem(DEMO_SESSION_KEY)
}

export function resetDemoWorkspace(): AppDataset {
  const fresh = buildSeedDemoStore()
  writeDemoStore(fresh)
  return fresh
}

// --- Supabase Auth & Data Operations ---

export async function signInWithEmail(email: string, password: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
}

export async function signUpWithEmail(
  email: string,
  password: string,
  name: string,
): Promise<{ needsEmailConfirmation: boolean }> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const timezone = detectBrowserTimezone()
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        name: name.trim() || email.split('@')[0],
        timezone,
      },
    },
  })
  if (error) throw error
  return { needsEmailConfirmation: !data.session }
}

export async function signInWithGoogle(): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin,
    },
  })
  if (error) throw error
}

export async function signOutUser(isDemo: boolean): Promise<void> {
  if (isDemo) {
    exitDemoSession()
    return
  }
  if (!supabase) return
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

export async function loadAppDataset(
  isDemo: boolean,
  knownAuthUser?: User | null,
): Promise<AppDataset | null> {
  if (isDemo) {
    return readDemoStore()
  }
  if (!isSupabaseConfigured || !supabase) {
    return null
  }

  let authUser = knownAuthUser ?? null
  if (!authUser) {
    const { data: sessionData, error: sessionErr } = await supabase.auth.getSession()
    if (sessionErr) throw sessionErr
    authUser = sessionData.session?.user ?? null
  }
  if (!authUser) return null

  // Fetch or ensure profile row exists
  let { data: userRow, error: userErr } = await supabase
    .from('users')
    .select('*')
    .eq('id', authUser.id)
    .maybeSingle()

  if (userErr) throw userErr

  if (!userRow) {
    const fallbackProfile = {
      id: authUser.id,
      email: authUser.email ?? '',
      name:
        (authUser.user_metadata?.name as string | undefined) ||
        (authUser.user_metadata?.full_name as string | undefined) ||
        (authUser.email?.split('@')[0] ?? 'User'),
      timezone: detectBrowserTimezone(),
      theme: 'system',
    }
    const { data: inserted, error: insertErr } = await supabase
      .from('users')
      .insert(fallbackProfile)
      .select()
      .single()
    if (insertErr) throw insertErr
    userRow = inserted
  } else {
    const detectedTz = detectBrowserTimezone()
    if ((!userRow.timezone || userRow.timezone === 'UTC') && detectedTz !== 'UTC') {
      const { error: tzErr } = await supabase
        .from('users')
        .update({ timezone: detectedTz })
        .eq('id', authUser.id)
      if (!tzErr) {
        userRow = { ...userRow, timezone: detectedTz }
      }
    }
  }

  const [habitsRes, schedulesRes, checkInsRes] = await Promise.all([
    supabase.from('habits').select('*').eq('user_id', authUser.id).order('created_at', { ascending: true }),
    supabase.from('habit_schedules').select('*').order('effective_from', { ascending: true }),
    supabase.from('check_ins').select('*').order('date', { ascending: false }),
  ])

  if (habitsRes.error) throw habitsRes.error
  if (schedulesRes.error) throw schedulesRes.error
  if (checkInsRes.error) throw checkInsRes.error

  const habits: Habit[] = (habitsRes.data ?? []).map((row) => ({
    id: row.id,
    userId: row.user_id,
    name: row.name,
    icon: row.icon,
    color: row.color,
    scheduleDays: row.schedule_days,
    reminderTime: row.reminder_time ? String(row.reminder_time).slice(0, 5) : null,
    archived: row.archived,
    createdDate: row.created_date,
    createdAt: row.created_at,
  }))

  const schedules: HabitSchedule[] = (schedulesRes.data ?? []).map((row) => ({
    id: row.id,
    habitId: row.habit_id,
    scheduleDays: row.schedule_days,
    effectiveFrom: row.effective_from,
    createdAt: row.created_at,
  }))

  const checkIns: CheckIn[] = (checkInsRes.data ?? []).map((row) => ({
    id: row.id,
    habitId: row.habit_id,
    date: row.date,
    createdAt: row.created_at,
  }))

  return {
    profile: {
      id: userRow.id,
      email: userRow.email,
      name: userRow.name,
      timezone: userRow.timezone || detectBrowserTimezone(),
      theme: (userRow.theme as ThemeMode) || 'system',
      isDemo: false,
    },
    habits,
    schedules,
    checkIns,
  }
}

export async function createHabit(
  profile: UserProfile,
  draft: HabitDraft,
): Promise<{ habit: Habit; schedule: HabitSchedule }> {
  const today = getLocalDateString(profile.timezone)

  if (profile.isDemo) {
    const store = readDemoStore()
    const now = new Date().toISOString()
    const habit: Habit = {
      id: makeId(),
      userId: profile.id,
      name: draft.name.trim(),
      icon: draft.icon,
      color: draft.color,
      scheduleDays: [...draft.scheduleDays].sort((a, b) => a - b),
      reminderTime: draft.reminderTime,
      archived: false,
      createdDate: today,
      createdAt: now,
    }
    const schedule: HabitSchedule = {
      id: makeId(),
      habitId: habit.id,
      scheduleDays: habit.scheduleDays,
      effectiveFrom: today,
      createdAt: now,
    }
    store.habits.push(habit)
    store.schedules.push(schedule)
    writeDemoStore(store)
    return { habit, schedule }
  }

  if (!supabase) throw new Error('Supabase is not configured.')
  const sortedDays = [...draft.scheduleDays].sort((a, b) => a - b)

  const { data: row, error } = await supabase
    .from('habits')
    .insert({
      user_id: profile.id,
      name: draft.name.trim(),
      icon: draft.icon,
      color: draft.color,
      schedule_days: sortedDays,
      reminder_time: draft.reminderTime || null,
      created_date: today,
    })
    .select()
    .single()

  if (error) throw error

  const { data: schedRows, error: schedErr } = await supabase
    .from('habit_schedules')
    .select('*')
    .eq('habit_id', row.id)
    .order('effective_from', { ascending: false })
    .limit(1)

  if (schedErr) throw schedErr

  const habit: Habit = {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    icon: row.icon,
    color: row.color,
    scheduleDays: row.schedule_days,
    reminderTime: row.reminder_time ? String(row.reminder_time).slice(0, 5) : null,
    archived: row.archived,
    createdDate: row.created_date,
    createdAt: row.created_at,
  }

  const sRow = schedRows?.[0]
  const schedule: HabitSchedule = sRow
    ? {
        id: sRow.id,
        habitId: sRow.habit_id,
        scheduleDays: sRow.schedule_days,
        effectiveFrom: sRow.effective_from,
        createdAt: sRow.created_at,
      }
    : {
        id: makeId(),
        habitId: habit.id,
        scheduleDays: habit.scheduleDays,
        effectiveFrom: today,
        createdAt: habit.createdAt,
      }

  return { habit, schedule }
}

export async function updateHabit(
  profile: UserProfile,
  existing: Habit,
  draft: HabitDraft,
): Promise<{ habit: Habit; updatedSchedule: HabitSchedule | null }> {
  const today = getLocalDateString(profile.timezone)
  const sortedDays = [...draft.scheduleDays].sort((a, b) => a - b)
  const scheduleChanged =
    [...existing.scheduleDays].sort((a, b) => a - b).join(',') !== sortedDays.join(',')

  if (profile.isDemo) {
    const store = readDemoStore()
    const idx = store.habits.findIndex((h) => h.id === existing.id)
    if (idx === -1) throw new Error('Habit not found.')

    const updated: Habit = {
      ...store.habits[idx],
      name: draft.name.trim(),
      icon: draft.icon,
      color: draft.color,
      scheduleDays: sortedDays,
      reminderTime: draft.reminderTime,
    }
    store.habits[idx] = updated

    let updatedSchedule: HabitSchedule | null = null
    if (scheduleChanged) {
      const existingTodayIdx = store.schedules.findIndex(
        (s) => s.habitId === existing.id && s.effectiveFrom === today,
      )
      if (existingTodayIdx !== -1) {
        store.schedules[existingTodayIdx] = {
          ...store.schedules[existingTodayIdx],
          scheduleDays: sortedDays,
        }
        updatedSchedule = store.schedules[existingTodayIdx]
      } else {
        updatedSchedule = {
          id: makeId(),
          habitId: existing.id,
          scheduleDays: sortedDays,
          effectiveFrom: today,
          createdAt: new Date().toISOString(),
        }
        store.schedules.push(updatedSchedule)
      }
    }

    writeDemoStore(store)
    return { habit: updated, updatedSchedule }
  }

  if (!supabase) throw new Error('Supabase is not configured.')

  const { data: row, error } = await supabase
    .from('habits')
    .update({
      name: draft.name.trim(),
      icon: draft.icon,
      color: draft.color,
      schedule_days: sortedDays,
      reminder_time: draft.reminderTime || null,
    })
    .eq('id', existing.id)
    .select()
    .single()

  if (error) throw error

  let updatedSchedule: HabitSchedule | null = null
  if (scheduleChanged) {
    const { data: sRow, error: sErr } = await supabase
      .from('habit_schedules')
      .upsert(
        {
          habit_id: existing.id,
          schedule_days: sortedDays,
          effective_from: today,
        },
        { onConflict: 'habit_id,effective_from' },
      )
      .select()
      .single()

    if (sErr) throw sErr
    updatedSchedule = {
      id: sRow.id,
      habitId: sRow.habit_id,
      scheduleDays: sRow.schedule_days,
      effectiveFrom: sRow.effective_from,
      createdAt: sRow.created_at,
    }
  }

  return {
    habit: {
      id: row.id,
      userId: row.user_id,
      name: row.name,
      icon: row.icon,
      color: row.color,
      scheduleDays: row.schedule_days,
      reminderTime: row.reminder_time ? String(row.reminder_time).slice(0, 5) : null,
      archived: row.archived,
      createdDate: row.created_date,
      createdAt: row.created_at,
    },
    updatedSchedule,
  }
}

export async function setHabitArchived(
  profile: UserProfile,
  habitId: string,
  archived: boolean,
): Promise<void> {
  if (profile.isDemo) {
    const store = readDemoStore()
    store.habits = store.habits.map((h) => (h.id === habitId ? { ...h, archived } : h))
    writeDemoStore(store)
    return
  }
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.from('habits').update({ archived }).eq('id', habitId)
  if (error) throw error
}

export async function deleteHabit(profile: UserProfile, habitId: string): Promise<void> {
  if (profile.isDemo) {
    const store = readDemoStore()
    store.habits = store.habits.filter((h) => h.id !== habitId)
    store.schedules = store.schedules.filter((s) => s.habitId !== habitId)
    store.checkIns = store.checkIns.filter((c) => c.habitId !== habitId)
    writeDemoStore(store)
    return
  }
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.from('habits').delete().eq('id', habitId)
  if (error) throw error
}

export async function toggleCheckIn(
  profile: UserProfile,
  habitId: string,
  date: string,
  currentlyChecked: boolean,
): Promise<CheckIn | null> {
  const today = getLocalDateString(profile.timezone)
  if (!isWithinBackfillWindow(date, today)) {
    throw new Error('Check-ins can only be updated for today and the past 2 days.')
  }

  if (profile.isDemo) {
    const store = readDemoStore()
    if (currentlyChecked) {
      store.checkIns = store.checkIns.filter((c) => !(c.habitId === habitId && c.date === date))
      writeDemoStore(store)
      return null
    }
    const existing = store.checkIns.find((c) => c.habitId === habitId && c.date === date)
    if (existing) return existing
    const checkIn: CheckIn = {
      id: makeId(),
      habitId,
      date,
      createdAt: new Date().toISOString(),
    }
    store.checkIns.push(checkIn)
    writeDemoStore(store)
    return checkIn
  }

  if (!supabase) throw new Error('Supabase is not configured.')

  if (currentlyChecked) {
    const { error } = await supabase
      .from('check_ins')
      .delete()
      .eq('habit_id', habitId)
      .eq('date', date)
    if (error) throw error
    return null
  }

  const { data: rows, error } = await supabase
    .from('check_ins')
    .upsert(
      { habit_id: habitId, date },
      { onConflict: 'habit_id,date', ignoreDuplicates: true },
    )
    .select()

  if (error) throw error
  let row = rows?.[0]
  if (!row) {
    const { data: existing, error: selErr } = await supabase
      .from('check_ins')
      .select()
      .eq('habit_id', habitId)
      .eq('date', date)
      .single()
    if (selErr) throw selErr
    row = existing
  }
  return {
    id: row.id,
    habitId: row.habit_id,
    date: row.date,
    createdAt: row.created_at,
  }
}

export async function updateUserPreferences(
  profile: UserProfile,
  updates: Partial<Pick<UserProfile, 'timezone' | 'theme' | 'name'>>,
): Promise<UserProfile> {
  const nextProfile = { ...profile, ...updates }

  if (profile.isDemo) {
    const store = readDemoStore()
    store.profile = nextProfile
    writeDemoStore(store)
    return nextProfile
  }

  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase
    .from('users')
    .update({
      timezone: nextProfile.timezone,
      theme: nextProfile.theme,
      name: nextProfile.name,
    })
    .eq('id', profile.id)

  if (error) throw error
  return nextProfile
}

export async function deleteAccount(profile: UserProfile): Promise<void> {
  if (profile.isDemo) {
    localStorage.removeItem(DEMO_STORAGE_KEY)
    localStorage.removeItem(DEMO_SESSION_KEY)
    return
  }
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.rpc('delete_own_account')
  if (error) throw error
  await supabase.auth.signOut()
}

export function exportHabitsAsCsv(habits: Habit[], checkIns: CheckIn[]): string {
  const habitById = new Map(habits.map((h) => [h.id, h]))
  const header = ['date', 'habit_name', 'archived', 'created_at']
  const rows = [...checkIns]
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .map((c) => {
      const h = habitById.get(c.habitId)
      const safeName = `"${(h?.name ?? 'Unknown').replace(/"/g, '""')}"`
      return [c.date, safeName, h?.archived ? 'true' : 'false', c.createdAt].join(',')
    })

  return [header.join(','), ...rows].join('\n')
}
