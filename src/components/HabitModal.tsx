import { Archive, ArchiveRestore, Bell, Check, Loader2, Sparkles, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { ALL_DAYS, HABIT_COLORS, HABIT_ICONS, QUICK_HABIT_TEMPLATES, WEEKDAYS } from '../lib/constants'
import { formatScheduleSummary } from '../lib/dates'
import type { Habit, HabitDraft, HabitIconId } from '../types/habit'
import { HabitIcon } from './HabitIcon'

interface HabitModalProps {
  habit: Habit | null
  onClose: () => void
  onSave: (draft: HabitDraft) => Promise<void>
  onArchiveToggle?: (habit: Habit) => Promise<void>
  onDelete?: (habit: Habit) => Promise<void>
}

const REMINDER_PRESETS = ['08:00', '13:00', '20:00', '22:00']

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
  const [showCustomTime, setShowCustomTime] = useState(() =>
    Boolean(habit?.reminderTime && !REMINDER_PRESETS.includes(habit.reminderTime)),
  )
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const sortedScheduleKey = [...scheduleDays].sort((a, b) => a - b).join(',')
  const isDaily = sortedScheduleKey === '0,1,2,3,4,5,6'
  const isWeekdays = sortedScheduleKey === '1,2,3,4,5'
  const isWeekends = sortedScheduleKey === '0,6'

  function applyTemplate(tpl: HabitDraft) {
    setName(tpl.name)
    setIcon(tpl.icon)
    setColor(tpl.color)
    setScheduleDays(tpl.scheduleDays)
    setReminderTime(tpl.reminderTime ?? '')
    setShowCustomTime(
      Boolean(tpl.reminderTime && !REMINDER_PRESETS.includes(tpl.reminderTime)),
    )
    setError(null)
  }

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
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-md sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="habit-modal-title"
    >
      <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-stone-200/80 bg-[#fcfbf8] p-5 shadow-2xl sm:max-w-md sm:rounded-3xl dark:border-white/10 dark:bg-[#0e1118]">
        {/* Header */}
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
              {habit ? 'Refine routine' : 'Craft routine'}
            </p>
            <h2
              id="habit-modal-title"
              className="font-display text-2xl tracking-tight text-slate-900 dark:text-white"
            >
              {habit ? 'Edit habit' : 'New habit'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-stone-200 bg-white text-slate-500 transition hover:bg-stone-100 hover:text-slate-800 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Live Preview Banner */}
        <div
          className="relative mb-5 overflow-hidden rounded-2xl border border-stone-200/80 bg-white p-3.5 transition-all dark:border-white/10 dark:bg-white/[0.04]"
          style={{
            backgroundImage: `radial-gradient(90% 120% at 0% 0%, ${color}24, transparent 70%)`,
          }}
        >
          <div className="flex items-center gap-3">
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white shadow-sm transition-colors"
              style={{ backgroundColor: color, boxShadow: `0 6px 18px -4px ${color}66` }}
            >
              <HabitIcon icon={icon} className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                {name.trim() || 'Your daily ritual'}
              </p>
              <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>{formatScheduleSummary(scheduleDays)}</span>
                {reminderTime && (
                  <span className="inline-flex items-center gap-1">
                    · <Bell className="h-3 w-3" /> {reminderTime}
                  </span>
                )}
              </div>
            </div>
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-dashed text-slate-300 dark:border-white/20"
              aria-hidden="true"
            >
              <Check className="h-3.5 w-3.5 opacity-40" />
            </span>
          </div>
        </div>

        {/* Quick ideas when creating */}
        {!habit && (
          <div className="mb-4">
            <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">
              <Sparkles className="h-3 w-3 text-emerald-500" />
              Quick ideas
            </div>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_HABIT_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.name}
                  type="button"
                  onClick={() => applyTemplate(tpl)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:border-stone-300 hover:bg-stone-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/[0.08]"
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: tpl.color }}
                  />
                  {tpl.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Name */}
          <div>
            <label
              htmlFor="habit-name"
              className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400"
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
              placeholder="e.g., Read 20 pages before sleep"
              className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:focus:border-emerald-400"
            />
          </div>

          {/* Icon */}
          <div>
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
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
                        ? 'text-white shadow-sm'
                        : 'border-stone-200 bg-white text-slate-500 hover:border-stone-300 hover:text-slate-800 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400 dark:hover:bg-white/[0.07] dark:hover:text-white'
                    }`}
                    style={
                      selected
                        ? {
                            backgroundColor: color,
                            borderColor: color,
                            boxShadow: `0 4px 14px -3px ${color}80`,
                          }
                        : undefined
                    }
                  >
                    <HabitIcon icon={item.id} className="h-4 w-4" />
                  </button>
                )
              })}
            </div>
          </div>

          {/* Color */}
          <div>
            <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
              Accent color
            </span>
            <div className="flex flex-wrap items-center gap-3">
              {HABIT_COLORS.map((swatch) => {
                const selected = color === swatch.value
                return (
                  <button
                    key={swatch.value}
                    type="button"
                    title={swatch.name}
                    aria-label={swatch.name}
                    onClick={() => setColor(swatch.value)}
                    className={`flex h-8 w-8 items-center justify-center rounded-full transition ${
                      selected
                        ? 'scale-110 ring-2 ring-slate-900 ring-offset-2 ring-offset-[#fcfbf8] dark:ring-white dark:ring-offset-[#0e1118]'
                        : 'opacity-85 hover:scale-105 hover:opacity-100'
                    }`}
                    style={{
                      backgroundColor: swatch.value,
                      boxShadow: selected ? `0 4px 14px ${swatch.value}66` : undefined,
                    }}
                  >
                    {selected && <Check className="h-3.5 w-3.5 stroke-[3] text-white" />}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Schedule */}
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
                Cadence
              </span>
              <div className="inline-flex rounded-lg bg-stone-100 p-0.5 dark:bg-white/[0.05]">
                {(
                  [
                    { label: 'Daily', active: isDaily, days: ALL_DAYS },
                    { label: 'Weekdays', active: isWeekdays, days: [1, 2, 3, 4, 5] },
                    { label: 'Weekends', active: isWeekends, days: [0, 6] },
                  ] as const
                ).map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setScheduleDays([...preset.days])}
                    className={`rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                      preset.active
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-white/15 dark:text-white'
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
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
                    className={`flex h-10 flex-col items-center justify-center rounded-xl border text-xs font-bold transition ${
                      active
                        ? 'border-transparent text-white'
                        : 'border-stone-200 bg-white text-slate-500 hover:border-stone-300 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400'
                    }`}
                    style={
                      active
                        ? {
                            backgroundColor: color,
                            boxShadow: `0 4px 12px -3px ${color}70`,
                          }
                        : undefined
                    }
                  >
                    {wd.short}
                  </button>
                )
              })}
            </div>
            {habit && (
              <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                Schedule changes apply from today forward; past history keeps its original schedule.
              </p>
            )}
          </div>

          {/* Reminder */}
          <div>
            <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
              Reminder <span className="font-normal normal-case text-slate-400">(optional)</span>
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setReminderTime('')
                  setShowCustomTime(false)
                }}
                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  !reminderTime && !showCustomTime
                    ? 'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900'
                    : 'border-stone-200 bg-white text-slate-600 hover:bg-stone-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300'
                }`}
              >
                Off
              </button>
              {REMINDER_PRESETS.map((preset) => {
                const active = reminderTime === preset && !showCustomTime
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setReminderTime(preset)
                      setShowCustomTime(false)
                    }}
                    className={`rounded-xl border px-2.5 py-1.5 text-xs font-semibold tabular-nums transition ${
                      active
                        ? 'border-transparent text-white'
                        : 'border-stone-200 bg-white text-slate-600 hover:bg-stone-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300'
                    }`}
                    style={active ? { backgroundColor: color } : undefined}
                  >
                    {preset}
                  </button>
                )
              })}
              <button
                type="button"
                onClick={() => {
                  setShowCustomTime(true)
                  if (!reminderTime) setReminderTime('09:00')
                }}
                className={`rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
                  showCustomTime
                    ? 'border-transparent text-white'
                    : 'border-stone-200 bg-white text-slate-600 hover:bg-stone-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300'
                }`}
                style={showCustomTime ? { backgroundColor: color } : undefined}
              >
                Custom
              </button>
            </div>

            {showCustomTime && (
              <div className="mt-2.5 flex items-center gap-2">
                <input
                  id="habit-reminder"
                  aria-label="Custom reminder time"
                  type="time"
                  value={reminderTime}
                  onChange={(e) => setReminderTime(e.target.value)}
                  className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 outline-none focus:border-emerald-500 dark:border-white/10 dark:bg-white/[0.05] dark:text-white"
                />
              </div>
            )}
          </div>

          {error && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
              {error}
            </p>
          )}

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-stone-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/[0.08]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:brightness-110 disabled:opacity-50"
              style={{
                backgroundColor: color,
                boxShadow: `0 8px 20px -6px ${color}88`,
              }}
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {habit ? 'Save changes' : 'Create habit'}
            </button>
          </div>
        </form>

        {habit && (onArchiveToggle || onDelete) && (
          <div className="mt-5 border-t border-stone-200/80 pt-4 dark:border-white/10">
            <div className="flex items-center justify-between gap-2">
              {onArchiveToggle && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleArchive()}
                  className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-stone-100 dark:text-slate-300 dark:hover:bg-white/5"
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
                    className="rounded-lg px-2.5 py-1.5 text-xs text-slate-500 hover:bg-stone-100 dark:hover:bg-white/5"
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
