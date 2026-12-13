const ERROR_LOG_KEY = 'cadence_error_log_v1'
const MAX_STORED_ERRORS = 10

export interface TelemetryErrorEntry {
  message: string
  context?: string
  timestamp: string
}

let initialized = false

export function captureError(err: unknown, context?: string): void {
  const message = err instanceof Error ? err.message : String(err)
  const entry: TelemetryErrorEntry = {
    message: message.slice(0, 300),
    context,
    timestamp: new Date().toISOString(),
  }

  console.error('[Cadence Error]', context ?? 'runtime', err)

  try {
    const existing = getRecentErrors()
    const next = [entry, ...existing].slice(0, MAX_STORED_ERRORS)
    localStorage.setItem(ERROR_LOG_KEY, JSON.stringify(next))
  } catch {
    // Ignore storage quota issues
  }

  const webhookUrl = import.meta.env.VITE_ERROR_WEBHOOK_URL as string | undefined
  if (webhookUrl && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    try {
      navigator.sendBeacon(webhookUrl, JSON.stringify(entry))
    } catch {
      // Ignore beacon errors
    }
  }
}

export function getRecentErrors(): TelemetryErrorEntry[] {
  try {
    const raw = localStorage.getItem(ERROR_LOG_KEY)
    return raw ? (JSON.parse(raw) as TelemetryErrorEntry[]) : []
  } catch {
    return []
  }
}

export function clearRecentErrors(): void {
  try {
    localStorage.removeItem(ERROR_LOG_KEY)
  } catch {
    // Ignore
  }
}

export function initErrorTracking(): void {
  if (initialized || typeof window === 'undefined') return
  initialized = true

  window.addEventListener('error', (event) => {
    captureError(event.error ?? event.message, 'window.error')
  })

  window.addEventListener('unhandledrejection', (event) => {
    captureError(event.reason, 'unhandledrejection')
  })
}
