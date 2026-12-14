import { useRef, useState } from 'react'
import {
  format12HourTo24Hour,
  parse24HourTo12Hour,
  type TimePeriod,
} from '../lib/dates'

interface ClockTimePickerProps {
  value: string // 'HH:MM' or ''
  accentColor?: string
  onChange: (hhmm: string) => void
  onClose: () => void
}

const HOURS_12 = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
const MINUTES_5 = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]

export function ClockTimePicker({
  value,
  accentColor = '#10B981',
  onChange,
  onClose,
}: ClockTimePickerProps) {
  const initial = parse24HourTo12Hour(value)
  const [hour12, setHour12] = useState(initial.hour12)
  const [minute, setMinute] = useState(initial.minute)
  const [period, setPeriod] = useState<TimePeriod>(initial.period)
  const [mode, setMode] = useState<'hour' | 'minute'>('hour')
  const [dragging, setDragging] = useState(false)
  const dialRef = useRef<HTMLDivElement | null>(null)

  function updateFromPointer(clientX: number, clientY: number) {
    const el = dialRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const dx = clientX - (rect.left + rect.width / 2)
    const dy = clientY - (rect.top + rect.height / 2)
    const angleDeg = ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360

    if (mode === 'hour') {
      const step = Math.round(angleDeg / 30) % 12
      setHour12(step === 0 ? 12 : step)
    } else {
      const m = Math.round(angleDeg / 6) % 60
      setMinute(m)
    }
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    setDragging(true)
    updateFromPointer(e.clientX, e.clientY)
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragging) return
    updateFromPointer(e.clientX, e.clientY)
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragging) return
    setDragging(false)
    updateFromPointer(e.clientX, e.clientY)
    if (mode === 'hour') {
      setMode('minute')
    }
  }

  const handAngleDeg = mode === 'hour' ? (hour12 % 12) * 30 : minute * 6
  const dialSize = 224
  const center = dialSize / 2
  const numberRadius = 82

  const handRad = ((handAngleDeg - 90) * Math.PI) / 180
  const handTipX = center + numberRadius * Math.cos(handRad)
  const handTipY = center + numberRadius * Math.sin(handRad)

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Clock time picker"
    >
      <div className="w-full max-w-[310px] rounded-3xl border border-stone-200 bg-[#fcfbf8] p-5 shadow-2xl dark:border-white/10 dark:bg-[#111520]">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
          Select reminder time
        </p>

        {/* Digital HH:MM + AM/PM Header */}
        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 text-3xl font-bold tabular-nums">
            <button
              type="button"
              onClick={() => setMode('hour')}
              className={`rounded-xl px-2.5 py-1.5 transition ${
                mode === 'hour'
                  ? 'text-white shadow-sm'
                  : 'bg-stone-100 text-slate-700 hover:bg-stone-200 dark:bg-white/[0.06] dark:text-slate-300'
              }`}
              style={mode === 'hour' ? { backgroundColor: accentColor } : undefined}
            >
              {String(hour12).padStart(2, '0')}
            </button>
            <span className="text-slate-400">:</span>
            <button
              type="button"
              onClick={() => setMode('minute')}
              className={`rounded-xl px-2.5 py-1.5 transition ${
                mode === 'minute'
                  ? 'text-white shadow-sm'
                  : 'bg-stone-100 text-slate-700 hover:bg-stone-200 dark:bg-white/[0.06] dark:text-slate-300'
              }`}
              style={mode === 'minute' ? { backgroundColor: accentColor } : undefined}
            >
              {String(minute).padStart(2, '0')}
            </button>
          </div>

          <div className="flex flex-col overflow-hidden rounded-xl border border-stone-200 bg-stone-100 p-0.5 dark:border-white/10 dark:bg-white/[0.05]">
            {(['AM', 'PM'] as const).map((p) => {
              const active = period === p
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriod(p)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-white/15 dark:text-white'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {p}
                </button>
              )
            })}
          </div>
        </div>

        <p className="mt-2 text-center text-[11px] font-medium text-slate-500 dark:text-slate-400">
          {mode === 'hour' ? 'Tap or drag to pick hour' : 'Tap or drag to pick minutes'}
        </p>

        {/* Analog Clock Face */}
        <div className="mt-3 flex justify-center">
          <div
            ref={dialRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className="relative touch-none select-none rounded-full border border-stone-200/90 bg-stone-100/90 dark:border-white/10 dark:bg-white/[0.04]"
            style={{ width: dialSize, height: dialSize }}
          >
            {/* Hand SVG */}
            <svg
              className="pointer-events-none absolute inset-0"
              width={dialSize}
              height={dialSize}
              aria-hidden="true"
            >
              <line
                x1={center}
                y1={center}
                x2={handTipX}
                y2={handTipY}
                stroke={accentColor}
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <circle cx={center} cy={center} r="4.5" fill={accentColor} />
              <circle cx={handTipX} cy={handTipY} r="17" fill={accentColor} opacity="0.92" />
              {mode === 'minute' && minute % 5 !== 0 && (
                <circle cx={handTipX} cy={handTipY} r="3" fill="#ffffff" />
              )}
            </svg>

            {/* Clock Numbers */}
            {(mode === 'hour' ? HOURS_12 : MINUTES_5).map((num, idx) => {
              const angle = ((idx * 30 - 90) * Math.PI) / 180
              const x = center + numberRadius * Math.cos(angle)
              const y = center + numberRadius * Math.sin(angle)
              const isSelected = mode === 'hour' ? hour12 === num : minute === num
              const label = mode === 'hour' ? String(num) : String(num).padStart(2, '0')

              return (
                <span
                  key={num}
                  className={`pointer-events-none absolute flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-xs font-bold tabular-nums transition-colors ${
                    isSelected ? 'text-white' : 'text-slate-700 dark:text-slate-200'
                  }`}
                  style={{ left: x, top: y }}
                >
                  {label}
                </span>
              )
            })}
          </div>
        </div>

        {/* Actions */}
        <div className="mt-5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              onChange('')
              onClose()
            }}
            className="rounded-xl px-3 py-2 text-xs font-semibold text-slate-500 transition hover:bg-stone-100 dark:text-slate-400 dark:hover:bg-white/5"
          >
            Clear
          </button>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-stone-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onChange(format12HourTo24Hour(hour12, minute, period))
                onClose()
              }}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:brightness-110"
              style={{ backgroundColor: accentColor }}
            >
              Set time
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
