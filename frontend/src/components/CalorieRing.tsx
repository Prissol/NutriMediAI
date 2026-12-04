import { useMemo } from 'react'
import { useCountUp } from '../hooks/useCountUp'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'

export function CalorieRing({
  left,
  goal,
  eaten,
  animateKey,
  compact = false,
}: {
  left: number
  goal: number
  eaten: number
  animateKey: string
  compact?: boolean
}) {
  const reduced = usePrefersReducedMotion()
  const shown = useCountUp(Math.max(0, left), 300, [animateKey])
  const r = 54
  const c = 2 * Math.PI * r
  const progress = goal > 0 ? Math.min(1, eaten / goal) : 0
  const offset = c * (1 - progress)

  const style = useMemo(
    () =>
      ({
        '--ring-len': `${c}`,
        '--ring-offset': `${offset}`,
      }) as React.CSSProperties,
    [c, offset],
  )

  const box = compact ? 112 : 160
  return (
    <div className={`relative mx-auto ${compact ? 'w-28 h-28' : 'w-40 h-40'}`} key={animateKey}>
      <svg width={box} height={box} viewBox="0 0 160 160" className="-rotate-90">
        <circle cx="80" cy="80" r={r} fill="none" stroke="#F3EAF6" strokeWidth="12" />
        <circle
          cx="80"
          cy="80"
          r={r}
          fill="none"
          stroke="#925DA8"
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={reduced ? offset : undefined}
          className={reduced ? undefined : 'ring-animate'}
          style={reduced ? undefined : style}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <div className={`${compact ? 'text-xl' : 'text-3xl'} font-bold text-ink tabular-nums leading-none`}>{shown}</div>
        <div className="nm-label mt-1">kcal left</div>
      </div>
    </div>
  )
}
