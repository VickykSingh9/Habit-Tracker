export function getErrorMessage(err: unknown, fallback = 'Something went wrong.'): string {
  if (err instanceof Error && err.message) {
    return err.message
  }
  if (typeof err === 'object' && err !== null) {
    const obj = err as { message?: unknown; details?: unknown; hint?: unknown }
    if (typeof obj.message === 'string' && obj.message.trim()) {
      return obj.message
    }
    if (typeof obj.details === 'string' && obj.details.trim()) {
      return obj.details
    }
  }
  if (typeof err === 'string' && err.trim()) {
    return err
  }
  return fallback
}
