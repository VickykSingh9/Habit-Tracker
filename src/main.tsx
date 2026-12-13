import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { ErrorBoundary } from './components/ErrorBoundary.tsx'
import './index.css'
import { registerServiceWorker } from './lib/notifications.ts'
import { initErrorTracking } from './lib/telemetry.ts'

initErrorTracking()

if (import.meta.env.PROD) {
  void registerServiceWorker()
} else if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  // Unregister dev service workers and clear stale caches so Vite HMR/deps never break
  void navigator.serviceWorker.getRegistrations().then((regs) => {
    for (const reg of regs) void reg.unregister()
  })
  if (typeof caches !== 'undefined') {
    void caches.keys().then((keys) => {
      for (const key of keys) void caches.delete(key)
    })
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
