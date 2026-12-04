import { useEffect, useState } from 'react'
import { addDays, toDateKey } from '../lib/dates'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'

export function StreakSheet({
  open,
  streak,
  streakDays,
  onClose,
}: {
  open: boolean
  streak: number
  streakDays: string[]
  onClose: () => void
}) {
  const reduced = usePrefersReducedMotion()
  const [showContinue, setShowContinue] = useState(false)
  const set = new Set(streakDays)
  const today = toDateKey()
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6))

  useEffect(() => {
    if (!open) {
      setShowContinue(false)
      return
    }
    const delay = reduced ? 80 : 7 * 90 + 200
    const t = window.setTimeout(() => setShowContinue(true), delay)
    return () => clearTimeout(t)
  }, [open, reduced])

  if (!open) return null

  return (
    <div className="absolute inset-0 z-50 flex items-end justify-center bg-ink/30" onClick={onClose}>
      <div
        className="nm-card nm-scan-sheet w-full rounded-b-none rounded-t-[28px] p-6 pb-8 sheet-rise"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col items-center text-center">
          <div className="text-4xl mb-2" aria-hidden>
            🔥
          </div>
          <div className="text-4xl font-bold text-ink tabular-nums">{streak}</div>
          <div className="nm-label mt-1">day streak</div>
          <p className="mt-3 text-sm text-mute">One more day, one step closer</p>

          <div className="mt-6 flex gap-2 justify-center">
            {week.map((key, i) => {
              const done = set.has(key)
              return (
                <div key={key} className="flex flex-col items-center gap-1">
                  <div
                    className={`w-9 h-9 rounded-full flex items-center justify-center border ${
                      done ? 'bg-lavender border-lavender' : 'bg-white border-lavender-soft'
                    }`}
                    style={reduced ? undefined : { animationDelay: `${i * 90}ms` }}
                  >
                    {done && (
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" className="check-draw" style={{ animationDelay: `${i * 90}ms` }}>
                        <path
                          d="M5 13l4 4L19 7"
                          stroke="white"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="check-draw"
                          style={{ animationDelay: `${i * 90}ms` }}
                        />
                      </svg>
                    )}
                  </div>
                </div>
              )
            })}
          </div>

          {showContinue && (
            <button type="button" className="nm-btn w-full mt-8 scale-in" onClick={onClose}>
              Continue
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
