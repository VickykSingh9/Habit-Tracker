import { Plus, Sparkles } from 'lucide-react'
import { QUICK_HABIT_TEMPLATES } from '../lib/constants'
import { formatScheduleSummary } from '../lib/dates'
import type { HabitDraft } from '../types/habit'
import { HabitIcon } from './HabitIcon'

interface OnboardingCardProps {
  onQuickAdd: (draft: HabitDraft) => Promise<void>
  onCustomAdd: () => void
  busy: boolean
}

export function OnboardingCard({ onQuickAdd, onCustomAdd, busy }: OnboardingCardProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
          <Sparkles className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Start your first habit in under a minute
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Pick a starter routine below or create your own. You can customize days or pause anytime.
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
        {QUICK_HABIT_TEMPLATES.map((tpl) => (
          <button
            key={tpl.name}
            type="button"
            disabled={busy}
            onClick={() => void onQuickAdd(tpl)}
            className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-left transition hover:border-emerald-400 hover:bg-emerald-50/40 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-800/50 dark:hover:border-emerald-600"
          >
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white"
              style={{ backgroundColor: tpl.color }}
            >
              <HabitIcon icon={tpl.icon} className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                {tpl.name}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {formatScheduleSummary(tpl.scheduleDays)}
              </p>
            </div>
            <Plus className="h-4 w-4 shrink-0 text-slate-400" />
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={onCustomAdd}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-600"
      >
        <Plus className="h-4 w-4" />
        Create custom habit
      </button>
    </div>
  )
}
