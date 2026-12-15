import type { CheckIn, Habit, HabitSchedule, UserProfile } from '../types/habit'
import { getLocalDateString, isValidTimezone } from './dates'
import { isHabitScheduledOnDate } from './streaks'
import { isSupabaseConfigured, supabase } from './supabase'

const DEMO_PUSH_KEY = 'cadence_demo_push_enabled_v1'
const LOCAL_NOTIFIED_KEY = 'cadence_local_notified_v1'

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    'serviceWorker' in navigator &&
    'PushManager' in window
  )
}

export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window
}

export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false
  return /iphone|ipad|ipod/i.test(navigator.userAgent)
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false
  const nav = window.navigator as Navigator & { standalone?: boolean }
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true || nav.standalone === true
  )
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isNotificationSupported()) return 'unsupported'
  return Notification.permission
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  const buffer = new ArrayBuffer(rawData.length)
  const outputArray = new Uint8Array(buffer)
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null
  try {
    return await navigator.serviceWorker.register('/sw.js')
  } catch (err) {
    console.error('Service worker registration failed:', err)
    return null
  }
}

export async function hasActivePushSubscription(profile: UserProfile): Promise<boolean> {
  if (profile.isDemo) {
    return localStorage.getItem(DEMO_PUSH_KEY) === 'true' && getNotificationPermission() === 'granted'
  }
  if (!isPushSupported()) return false
  try {
    const reg = await navigator.serviceWorker.getRegistration('/sw.js')
    if (!reg) return false
    const sub = await reg.pushManager.getSubscription()
    return Boolean(sub)
  } catch {
    return false
  }
}

export async function enableNotificationsAndPush(
  profile: UserProfile,
): Promise<{ mode: 'webpush' | 'local' }> {
  if (!isNotificationSupported()) {
    throw new Error('This browser does not support notifications.')
  }

  const permission = await Notification.requestPermission()
  if (permission !== 'granted') {
    throw new Error('Notification permission was declined. Enable it in browser settings.')
  }

  return syncExistingPushSubscription(profile)
}

export async function syncExistingPushSubscription(
  profile: UserProfile,
): Promise<{ mode: 'webpush' | 'local' }> {
  if (!isNotificationSupported() || Notification.permission !== 'granted') {
    return { mode: 'local' }
  }

  if (profile.isDemo || !isSupabaseConfigured || !supabase) {
    localStorage.setItem(DEMO_PUSH_KEY, 'true')
    return { mode: 'local' }
  }

  const vapidKey = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined
  if (!vapidKey || !isPushSupported()) {
    localStorage.setItem(DEMO_PUSH_KEY, 'true')
    return { mode: 'local' }
  }

  const reg = (await registerServiceWorker()) ?? (await navigator.serviceWorker.ready)
  const existing = await reg.pushManager.getSubscription()
  const subscription =
    existing ??
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidKey),
    }))

  const json = subscription.toJSON()
  const p256dh = json.keys?.p256dh ?? ''
  const auth = json.keys?.auth ?? ''

  const { error } = await supabase.from('push_subscriptions').upsert(
    {
      user_id: profile.id,
      endpoint: subscription.endpoint,
      p256dh,
      auth,
      user_agent: navigator.userAgent.slice(0, 200),
    },
    { onConflict: 'endpoint', ignoreDuplicates: true },
  )

  if (error) throw error
  return { mode: 'webpush' }
}

export async function disableNotificationsAndPush(profile: UserProfile): Promise<void> {
  localStorage.removeItem(DEMO_PUSH_KEY)

  if (profile.isDemo || !isPushSupported()) return
  const reg = await navigator.serviceWorker.getRegistration('/sw.js')
  const sub = await reg?.pushManager.getSubscription()
  if (sub) {
    const endpoint = sub.endpoint
    await sub.unsubscribe()
    if (isSupabaseConfigured && supabase) {
      await supabase.from('push_subscriptions').delete().eq('endpoint', endpoint)
    }
  }
}

export async function sendTestNotification(title: string, body: string): Promise<void> {
  if (!isNotificationSupported()) {
    throw new Error('Notifications are not supported in this browser.')
  }
  if (Notification.permission !== 'granted') {
    const perm = await Notification.requestPermission()
    if (perm !== 'granted') {
      throw new Error('Please allow notifications first.')
    }
  }

  const reg = await navigator.serviceWorker?.getRegistration('/sw.js')
  if (reg && 'showNotification' in reg) {
    await reg.showNotification(title, {
      body,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: 'cadence-test-reminder',
    })
    return
  }

  new Notification(title, { body, icon: '/icon-192.png' })
}

export function getLocalTimeHHMM(timezone: string, now: Date = new Date()): string {
  const safeTz = isValidTimezone(timezone) ? timezone : 'UTC'
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: safeTz,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now)

  const hour = parts.find((p) => p.type === 'hour')?.value ?? '00'
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00'
  return `${hour === '24' ? '00' : hour}:${minute}`
}

/**
 * Finds active habits whose reminder_time matches the user's current local HH:MM (or fell due
 * within the past `windowMinutes`), are scheduled today, and are not yet checked in today.
 */
export function findDueRemindersNow(
  habits: Habit[],
  schedules: HabitSchedule[],
  checkIns: CheckIn[],
  timezone: string,
  now: Date = new Date(),
  windowMinutes = 1,
): Habit[] {
  const todayStr = getLocalDateString(timezone, now)
  const currentHHMM = getLocalTimeHHMM(timezone, now)
  const [curH, curM] = currentHHMM.split(':').map(Number)
  const currentTotalMins = curH * 60 + curM

  const checkedHabitIdsToday = new Set(
    checkIns.filter((c) => c.date === todayStr).map((c) => c.habitId),
  )

  const schedulesByHabit = new Map<string, HabitSchedule[]>()
  for (const s of schedules) {
    const arr = schedulesByHabit.get(s.habitId) ?? []
    arr.push(s)
    schedulesByHabit.set(s.habitId, arr)
  }

  return habits.filter((habit) => {
    if (habit.archived || !habit.reminderTime) return false
    if (checkedHabitIdsToday.has(habit.id)) return false
    if (!isHabitScheduledOnDate(habit, schedulesByHabit.get(habit.id) ?? [], todayStr)) {
      return false
    }

    const [remH, remM] = habit.reminderTime.split(':').map(Number)
    if (Number.isNaN(remH) || Number.isNaN(remM)) return false
    const remTotalMins = remH * 60 + remM
    const diff = currentTotalMins - remTotalMins
    return diff >= 0 && diff < windowMinutes
  })
}

export function markReminderSentLocally(habitId: string, dateStr: string): boolean {
  try {
    const raw = localStorage.getItem(LOCAL_NOTIFIED_KEY)
    const map: Record<string, string> = raw ? (JSON.parse(raw) as Record<string, string>) : {}
    const key = `${habitId}:${dateStr}`
    if (map[key]) return false
    map[key] = new Date().toISOString()
    localStorage.setItem(LOCAL_NOTIFIED_KEY, JSON.stringify(map))
    return true
  } catch {
    return true
  }
}
