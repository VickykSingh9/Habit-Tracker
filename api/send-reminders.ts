import { createRequire } from 'node:module'
import { createClient } from '@supabase/supabase-js'
import type webpushType from 'web-push'

const require = createRequire(import.meta.url)
const webpush = require('web-push') as typeof webpushType

interface UserRow {
  id: string
  timezone: string | null
}

interface HabitRow {
  id: string
  user_id: string
  name: string
  schedule_days: number[]
  reminder_time: string | null
  archived: boolean
  created_date: string
}

interface PushSubRow {
  id: string
  user_id: string
  endpoint: string
  p256dh: string
  auth: string
}

function getLocalParts(timezone: string, now: Date): { date: string; hhmm: string; weekday: number } {
  const safeTz = timezone || 'UTC'
  const dateParts = new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const y = dateParts.find((p) => p.type === 'year')?.value ?? '1970'
  const m = dateParts.find((p) => p.type === 'month')?.value ?? '01'
  const d = dateParts.find((p) => p.type === 'day')?.value ?? '01'
  const date = `${y}-${m}-${d}`

  const timeParts = new Intl.DateTimeFormat('en-GB', {
    timeZone: safeTz,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now)
  const hr = timeParts.find((p) => p.type === 'hour')?.value ?? '00'
  const min = timeParts.find((p) => p.type === 'minute')?.value ?? '00'
  const hhmm = `${hr === '24' ? '00' : hr}:${min}`

  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay()
  return { date, hhmm, weekday }
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.slice(0, 5).split(':').map(Number)
  return h * 60 + m
}

export async function GET(req: Request): Promise<Response> {
  const authHeader = req.headers.get('authorization')
  if (!process.env.CRON_SECRET || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response('Unauthorized', { status: 401 })
  }

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  const vapidPublic = process.env.VAPID_PUBLIC_KEY || process.env.VITE_VAPID_PUBLIC_KEY
  const vapidPrivate = process.env.VAPID_PRIVATE_KEY
  const vapidSubject = process.env.VAPID_SUBJECT || 'mailto:notifications@cadence-habits.app'

  if (!supabaseUrl || !serviceRoleKey || !vapidPublic || !vapidPrivate) {
    console.error('Missing required reminder environment variables')
    return Response.json(
      { ok: false, error: 'Missing Supabase or VAPID server environment variables.' },
      { status: 500 },
    )
  }

  webpush.setVapidDetails(vapidSubject, vapidPublic, vapidPrivate)
  const admin = createClient(supabaseUrl, serviceRoleKey)
  const now = new Date()

  try {
    const [{ data: subs, error: subErr }, { data: habits, error: habitErr }, { data: users, error: userErr }] =
      await Promise.all([
        admin.from('push_subscriptions').select('id, user_id, endpoint, p256dh, auth'),
        admin
          .from('habits')
          .select('id, user_id, name, schedule_days, reminder_time, archived, created_date')
          .eq('archived', false)
          .not('reminder_time', 'is', null),
        admin.from('users').select('id, timezone'),
      ])

    if (subErr || habitErr || userErr) {
      console.error('Failed querying reminder data:', subErr || habitErr || userErr)
      return Response.json({ ok: false, error: 'Database query failed.' }, { status: 500 })
    }

    const tzByUser = new Map<string, string>()
    for (const u of (users ?? []) as UserRow[]) {
      tzByUser.set(u.id, u.timezone || 'UTC')
    }

    const subsByUser = new Map<string, PushSubRow[]>()
    for (const s of (subs ?? []) as PushSubRow[]) {
      const list = subsByUser.get(s.user_id) ?? []
      list.push(s)
      subsByUser.set(s.user_id, list)
    }

    let sentCount = 0
    for (const habit of (habits ?? []) as HabitRow[]) {
      const userSubs = subsByUser.get(habit.user_id)
      if (!userSubs || userSubs.length === 0 || !habit.reminder_time) continue

      const tz = tzByUser.get(habit.user_id) || 'UTC'
      const local = getLocalParts(tz, now)
      if (local.date < habit.created_date) continue
      if (!habit.schedule_days.includes(local.weekday)) continue

      const diffMins = toMinutes(local.hhmm) - toMinutes(habit.reminder_time)
      if (diffMins < 0 || diffMins >= 15) continue

      // Skip if already checked in today or already notified today
      const [{ data: existingCheckIn }, { data: existingLog }] = await Promise.all([
        admin
          .from('check_ins')
          .select('id')
          .eq('habit_id', habit.id)
          .eq('date', local.date)
          .maybeSingle(),
        admin
          .from('reminder_logs')
          .select('id')
          .eq('habit_id', habit.id)
          .eq('sent_date', local.date)
          .maybeSingle(),
      ])

      if (existingCheckIn || existingLog) continue

      const payload = JSON.stringify({
        title: `Cadence: ${habit.name}`,
        body: 'Due today — tap to check it off in 1 second.',
        url: '/',
        tag: `habit-${habit.id}-${local.date}`,
      })

      let deliveredToAny = false
      for (const sub of userSubs) {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: { p256dh: sub.p256dh, auth: sub.auth },
            },
            payload,
          )
          deliveredToAny = true
          sentCount += 1
        } catch (pushErr: unknown) {
          const statusCode =
            typeof pushErr === 'object' && pushErr !== null && 'statusCode' in pushErr
              ? Number((pushErr as { statusCode: number }).statusCode)
              : 0
          if (statusCode === 404 || statusCode === 410) {
            await admin.from('push_subscriptions').delete().eq('id', sub.id)
          } else {
            console.error(`Web push error for subscription ${sub.id}:`, pushErr)
          }
        }
      }

      if (deliveredToAny) {
        await admin
          .from('reminder_logs')
          .upsert({ habit_id: habit.id, sent_date: local.date }, { onConflict: 'habit_id,sent_date' })
      }
    }

    return Response.json({ ok: true, sentCount })
  } catch (err) {
    console.error('Unexpected error in send-reminders:', err)
    return Response.json({ ok: false, error: 'Internal server error.' }, { status: 500 })
  }
}
