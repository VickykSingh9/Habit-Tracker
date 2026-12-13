import { Archive, ArchiveRestore, Loader2, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { ALL_DAYS, HABIT_COLORS, HABIT_ICONS, WEEKDAYS } from '../lib/constants'
import type { Habit, HabitDraft, HabitIconId } from '../types/habit'
import { HabitIcon } from './HabitIcon'

interface HabitModalProps {
  habit: Habit | null
  onClose: () => void
  onSave: (draft: HabitDraft) => Promise<void>
  onArchiveToggle?: (habit: Habit) => Promise<void>
  onDelete?: (habit: Habit) => Promise<void>
}

export function HabitModal({
  habit,
  onClose,
  onSave,
  onArchiveToggle,
  onDelete,
}: HabitModalProps) {
  const [name, setName] = useState(habit?.name ?? '')
  const [icon, setIcon] = useState<HabitIconId>(habit?.icon ?? 'sparkles')
  const [color, setColor] = useState(habit?.color ?? HABIT_COLORS[0].value)
  const [scheduleDays, setScheduleDays] = useState<number[]>(habit?.scheduleDays ?? ALL_DAYS)
  const [reminderTime, setReminderTime] = useState(habit?.reminderTime ?? '')
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isDaily = scheduleDays.length === 7

  function toggleDay(day: number) {
    setError(null)
    if (scheduleDays.includes(day)) {
      if (scheduleDays.length === 1) {
        setError('Pick at least one day of the week.')
        return
      }
      setScheduleDays(scheduleDays.filter((d) => d !== day))
    } else {
      setScheduleDays([...scheduleDays, day].sort((a, b) => a - b))
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) {
      setError('Give your habit a short name.')
      return
    }
    if (scheduleDays.length === 0) {
      setError('Pick at least one scheduled day.')
      return
    }

    setSaving(true)
    setError(null)
    try {
      await onSave({
        name: trimmed,
        icon,
        color,
        scheduleDays,
        reminderTime: reminderTime || null,
      })
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save habit.')
      setSaving(false)
    }
  }

  async function handleArchive() {
    if (!habit || !onArchiveToggle) return
    setSaving(true)
    try {
      await onArchiveToggle(habit)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update archive status.')
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!habit || !onDelete) return
    setSaving(true)
    try {
      await onDelete(habit)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete habit.')
      setSaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="habit-modal-title"
    >
      <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-5 shadow-xl sm:max-w-md sm:rounded-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="habit-modal-title" className="text-lg font-bold text-slate-900 dark:text-white">
            {habit ? 'Edit habit' : 'New habit'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="habit-name"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
            >
              Habit name
            </label>
            <input
              id="habit-name"
              type="text"
              maxLength={80}
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Read 20 pages"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Icon
            </span>
            <div className="grid grid-cols-6 gap-2">
              {HABIT_ICONS.map((item) => {
                const selected = icon === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={item.label}
                    onClick={() => setIcon(item.id)}
                    className={`flex h-10 items-center justify-center rounded-xl border transition ${
                      selected
                        ? 'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900'
                        : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    <HabitIcon icon={item.id} className="h-4 w-4" />
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Color
            </span>
            <div className="flex flex-wrap gap-2.5">
              {HABIT_COLORS.map((swatch) => {
                const selected = color === swatch.value
                return (
                  <button
                    key={swatch.value}
                    type="button"
                    title={swatch.name}
                    aria-label={swatch.name}
                    onClick={() => setColor(swatch.value)}
                    className={`h-8 w-8 rounded-full transition ${
                      selected ? 'ring-2 ring-slate-900 ring-offset-2 dark:ring-white dark:ring-offset-slate-900' : 'hover:scale-105'
                    }`}
                    style={{ backgroundColor: swatch.value }}
                  />
                )
              })}
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Schedule
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setScheduleDays(ALL_DAYS)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    isDaily
                      ? 'bg-emerald-500 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  Every day
                </button>
                <button
                  type="button"
                  onClick={() => setScheduleDays([1, 2, 3, 4, 5])}
                  className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                >
                  Weekdays
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {WEEKDAYS.map((wd) => {
                const active = scheduleDays.includes(wd.day)
                return (
                  <button
                    key={wd.day}
                    type="button"
                    aria-label={wd.label}
                    aria-pressed={active}
                    onClick={() => toggleDay(wd.day)}
                    className={`flex h-10 flex-col items-center justify-center rounded-xl border text-xs font-semibold transition ${
                      active
                        ? 'border-transparent text-white shadow-xs'
                        : 'border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                    style={active ? { backgroundColor: color } : undefined}
                  >
                    {wd.short}
                  </button>
                )
              })}
            </div>
            {habit && (
              <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                Schedule edits apply from today forward; past history keeps its original schedule.
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="habit-reminder"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
            >
              Reminder time <span className="font-normal normal-case text-slate-400">(optional)</span>
            </label>
            <div className="flex items-center gap-2">
              <input
                id="habit-reminder"
                type="time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              {reminderTime && (
                <button
                  type="button"
                  onClick={() => setReminderTime('')}
                  className="text-xs font-medium text-slate-500 hover:text-slate-700 dark:text-slate-400"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {error && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
              {error}
            </p>
          )}

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-600 disabled:opacity-50"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {habit ? 'Save changes' : 'Create habit'}
            </button>
          </div>
        </form>

        {habit && (onArchiveToggle || onDelete) && (
          <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2">
              {onArchiveToggle && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleArchive()}
                  className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  {habit.archived ? (
                    <>
                      <ArchiveRestore className="h-4 w-4" />
                      Unarchive
                    </>
                  ) : (
                    <>
                      <Archive className="h-4 w-4" />
                      Archive habit
                    </>
                  )}
                </button>
              )}

              {onDelete && !confirmDelete && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="h-4 w-4" />
                  Delete
                </button>
              )}

              {onDelete && confirmDelete && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="rounded-lg px-2.5 py-1.5 text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Keep
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleDelete()}
                    className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                  >
                    Confirm delete
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
