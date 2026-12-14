import { Check, Loader2, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { getErrorMessage } from '../lib/errors'
import { isSupabaseConfigured } from '../lib/supabase'
import { signInWithEmail, signInWithGoogle, signUpWithEmail } from '../services/dataService'

interface AuthScreenProps {
  onEnterDemo: () => void
  onAuthSuccess: () => Promise<void>
  externalError?: string | null
}

function readOAuthRedirectError(): string | null {
  if (typeof window === 'undefined') return null
  const searchParams = new URLSearchParams(window.location.search)
  const hashStr = window.location.hash.startsWith('#')
    ? window.location.hash.slice(1)
    : window.location.hash
  const hashParams = new URLSearchParams(hashStr)
  return (
    searchParams.get('error_description') ||
    hashParams.get('error_description') ||
    searchParams.get('error') ||
    hashParams.get('error')
  )
}

export function AuthScreen({ onEnterDemo, onAuthSuccess, externalError }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(() => readOAuthRedirectError())
  const [notice, setNotice] = useState<string | null>(null)
  const displayError = error || externalError || null

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!isSupabaseConfigured) return
    setError(null)
    setNotice(null)
    setLoading(true)

    try {
      if (mode === 'login') {
        await signInWithEmail(email.trim(), password)
        await onAuthSuccess()
      } else {
        const res = await signUpWithEmail(email.trim(), password, name)
        if (res.needsEmailConfirmation) {
          setNotice('Check your inbox to confirm your email, then sign in.')
          setMode('login')
        } else {
          await onAuthSuccess()
        }
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Authentication failed.'))
    } finally {
      setLoading(false)
    }
  }

  async function handleGoogle() {
    if (!isSupabaseConfigured) return
    setError(null)
    setLoading(true)
    try {
      await signInWithGoogle()
    } catch (err) {
      setError(getErrorMessage(err, 'Google sign-in failed.'))
      setLoading(false)
    }
  }

  return (
    <div className="ambient-backdrop min-h-screen flex flex-col justify-center px-4 py-10 bg-[#f7f6f2] dark:bg-[#090b10]">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-13 w-13 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 text-white shadow-[0_8px_24px_-4px_rgba(16,185,129,0.55)]">
            <Check className="h-6 w-6 stroke-[2.75]" />
          </div>
          <h1 className="font-display text-4xl tracking-tight text-slate-900 dark:text-white">
            Cadence
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Log your rituals in under 10 seconds. No clutter, no guilt.
          </p>
        </div>

        <div className="surface-card p-6">
          {isSupabaseConfigured ? (
            <>
              <div className="mb-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login')
                    setError(null)
                  }}
                  className={`rounded-lg py-2 text-sm font-medium transition ${
                    mode === 'login'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  Log in
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup')
                    setError(null)
                  }}
                  className={`rounded-lg py-2 text-sm font-medium transition ${
                    mode === 'signup'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  Sign up
                </button>
              </div>

              <button
                type="button"
                onClick={handleGoogle}
                disabled={loading}
                className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                Continue with Google
              </button>

              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                <span className="text-xs text-slate-400">or with email</span>
                <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
              </div>

              <form onSubmit={handleSubmit} className="space-y-3.5">
                {mode === 'signup' && (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Name
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Alex"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Email
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>

                {displayError && (
                  <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
                    {displayError}
                  </p>
                )}

                {notice && (
                  <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                    {notice}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-600 disabled:opacity-50"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  {mode === 'login' ? 'Log in' : 'Create account'}
                </button>
              </form>

              <div className="mt-5 border-t border-slate-100 pt-4 text-center dark:border-slate-800">
                <button
                  type="button"
                  onClick={onEnterDemo}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Try instant local Demo Mode
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                <p className="font-semibold">Local Demo Mode Ready</p>
                <p className="mt-1">
                  Supabase keys aren&apos;t set in <code className="font-mono">.env.local</code> yet.
                  Launch Demo Mode to try all features locally in your browser, or add your Supabase
                  URL &amp; anon key to enable cloud auth.
                </p>
              </div>

              <button
                type="button"
                onClick={onEnterDemo}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-600"
              >
                <Sparkles className="h-4 w-4" />
                Launch Demo Mode
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
