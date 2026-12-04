import { useMemo, useState } from 'react'
import { Screen } from '../components/Screen'
import { photos } from '../lib/photos'
import { buildReport, progressSeries } from '../lib/report'
import { useNutri } from '../store/NutriStore'

const slices = [
  { key: 'protein' as const, label: 'Protein', color: '#925DA8', kcalPerGram: 4, maxG: 150 },
  { key: 'carbs' as const, label: 'Carbs', color: '#D97706', kcalPerGram: 4, maxG: 280 },
  { key: 'fat' as const, label: 'Fat', color: '#E58B7A', kcalPerGram: 9, maxG: 90 },
]

export function ReportsScreen({ onBack }: { onBack: () => void }) {
  const { state } = useNutri()
  const [span, setSpan] = useState<'week' | 'month'>('week')
  const series = progressSeries(state, span)
  const text = buildReport(state, span)
  const [copied, setCopied] = useState(false)

  const ceiling = Math.max(state.goals.calories, ...series.points.map((p) => p.calories), 1)
  const avgCalories = Math.round(series.totals.calories / series.dayCount)
  const daysLogged = series.points.filter((p) => p.calories > 0).length
  const waterAvg = Math.round(series.totals.waterMl / series.dayCount)
  const minutesAvg = Math.round(series.totals.minutes / series.dayCount)

  const macroKcal = slices.map((slice) => ({
    ...slice,
    grams: series.totals[slice.key],
    kcal: series.totals[slice.key] * slice.kcalPerGram,
  }))
  const macroTotal = macroKcal.reduce((sum, slice) => sum + slice.kcal, 0)
  const fibreTotal = series.totals.fibre

  const pie = useMemo(() => {
    if (!macroTotal) return ''
    let cursor = 0
    return macroKcal
      .map((slice) => {
        const start = cursor
        cursor += (slice.kcal / macroTotal) * 100
        return `${slice.color} ${start}% ${cursor}%`
      })
      .join(', ')
  }, [macroKcal, macroTotal])

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'NutriMed progress', text })
        return
      } catch {
        /* fall through */
      }
    }
    await navigator.clipboard.writeText(text)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  return (
    <Screen rail="wide" flushTop>
      <div className="relative -mx-4 h-40 overflow-hidden fold:-mx-6 fold:h-48">
        <img src={photos.hero} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-b from-ink/60 via-ink/40 to-mist" />
        <div className="relative flex h-full flex-col justify-between px-4 pb-4 pt-3 fold:px-6">
          <button
            type="button"
            onClick={onBack}
            className="self-start rounded-full bg-white/15 px-3 py-1.5 text-[14px] font-medium text-white backdrop-blur"
          >
            ‹ Back
          </button>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/75">AI meal progress</p>
            <h1 className="mt-1 text-[28px] font-semibold leading-tight text-white">Your pattern</h1>
            <p className="mt-1 max-w-xl text-[13px] text-white/80">From what you logged — not a clinical summary.</p>
          </div>
        </div>
      </div>

      <div className="relative -mt-3 space-y-3">
        <div className="flex rounded-full bg-white p-1 shadow-card">
          {(['week', 'month'] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setSpan(item)}
              className={`flex-1 rounded-full py-2.5 text-sm font-semibold transition-colors duration-motion ease-out ${
                span === item ? 'bg-lavender text-white' : 'text-mute'
              }`}
            >
              {item === 'week' ? 'This week' : 'Last 30 days'}
            </button>
          ))}
        </div>

        {/* Snapshot tiles */}
        <div className="grid grid-cols-3 gap-2.5">
          {[
            { label: 'Avg kcal', value: String(avgCalories), hint: `goal ${state.goals.calories}` },
            { label: 'Days logged', value: `${daysLogged}`, hint: `of ${series.dayCount}` },
            { label: 'Meals', value: String(state.meals.filter((m) => series.points.some((p) => p.dateKey === m.dateKey)).length), hint: 'in range' },
          ].map((tile) => (
            <div key={tile.label} className="rounded-[20px] bg-white p-3 text-center shadow-card">
              <p className="text-[11px] font-semibold text-mute">{tile.label}</p>
              <p className="mt-1 text-[20px] font-bold tabular-nums leading-none text-ink">{tile.value}</p>
              <p className="mt-1 text-[10px] text-mute">{tile.hint}</p>
            </div>
          ))}
        </div>

        {/* Calories chart */}
        <section key={span} className="overflow-hidden rounded-[24px] bg-white shadow-card fade-swap">
          <div className="border-b border-ink/[0.05] px-4 py-3">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-[13px] font-semibold text-ink">Calories by day</p>
                <p className="mt-0.5 text-[12px] text-mute">
                  {span === 'week' ? 'Last 7 days' : 'Last 30 days'} · bars vs your goal
                </p>
              </div>
              <p className="rounded-full bg-lavender-soft px-2.5 py-1 text-[11px] font-semibold tabular-nums text-lavender">
                Goal {state.goals.calories}
              </p>
            </div>
          </div>
          <div className="px-3 pb-3 pt-4">
            <div className="relative flex h-36 items-end gap-1 sm:h-40">
              <div
                className="pointer-events-none absolute inset-x-0 border-t border-dashed border-lavender/40"
                style={{ bottom: `${Math.min(100, Math.round((state.goals.calories / ceiling) * 100))}%` }}
              />
              {series.points.map((point, index) => {
                const showLabel = span === 'week' || index % 5 === 0 || index === series.points.length - 1
                const over = point.calories > state.goals.calories
                const h = point.calories > 0 ? Math.max(8, Math.round((point.calories / ceiling) * 100)) : 0
                return (
                  <div key={point.dateKey} className="flex min-w-0 flex-1 flex-col items-center justify-end">
                    {point.calories > 0 && showLabel && span === 'week' ? (
                      <span className="mb-1 text-[9px] font-semibold tabular-nums text-mute">{Math.round(point.calories)}</span>
                    ) : (
                      <span className="mb-1 text-[9px] invisible">0</span>
                    )}
                    <div className="flex h-28 w-full items-end sm:h-32">
                      <div
                        className={`w-full rounded-t-lg transition-all duration-motion ease-out ${over ? 'bg-[#C084A8]' : 'bg-lavender'}`}
                        style={{ height: `${h}%` }}
                        title={`${point.dateKey}: ${Math.round(point.calories)} kcal`}
                      />
                    </div>
                    <span className={`mt-1.5 text-[9px] font-medium leading-none text-mute ${showLabel ? '' : 'invisible'}`}>
                      {point.label}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* Macro mix */}
        <section className="rounded-[24px] bg-white p-4 shadow-card">
          <p className="text-[13px] font-semibold text-ink">Macro mix</p>
          <p className="mt-0.5 text-[12px] text-mute">Share of calories from protein, carbs, and fat.</p>
          <div className="mt-4 flex items-center gap-4">
            <div
              className="relative h-32 w-32 shrink-0 rounded-full shadow-inner"
              style={{ background: pie || '#F4F0FA' }}
            >
              <div className="absolute inset-[14px] flex flex-col items-center justify-center rounded-full bg-white shadow-card">
                <span className="text-[18px] font-bold tabular-nums leading-none text-ink">
                  {Math.round(series.totals.calories)}
                </span>
                <span className="mt-0.5 text-[10px] text-mute">kcal total</span>
              </div>
            </div>
            <ul className="min-w-0 flex-1 space-y-2.5">
              {macroKcal.map((slice) => {
                const pct = macroTotal ? Math.round((slice.kcal / macroTotal) * 100) : 0
                return (
                  <li key={slice.key}>
                    <div className="mb-1 flex items-center justify-between gap-2 text-[12px]">
                      <span className="flex items-center gap-2 font-semibold text-ink">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: slice.color }} />
                        {slice.label}
                      </span>
                      <span className="tabular-nums text-mute">
                        {Math.round(slice.grams)}g · {pct}%
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-mist">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${Math.max(pct, slice.grams > 0 ? 4 : 0)}%`, background: slice.color }}
                      />
                    </div>
                  </li>
                )
              })}
              <li className="flex items-center justify-between pt-1 text-[12px]">
                <span className="flex items-center gap-2 font-semibold text-ink">
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--fibre)]" />
                  Fibre
                </span>
                <span className="tabular-nums text-mute">{Math.round(fibreTotal)}g</span>
              </li>
            </ul>
          </div>
        </section>

        {/* Water + movement */}
        <div className="grid grid-cols-2 gap-2.5">
          <section className="overflow-hidden rounded-[22px] bg-white shadow-card">
            <div className="bg-gradient-to-br from-[#E0F2FE] to-white px-3.5 py-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#0284C7]">Water</p>
              <p className="mt-1 text-[26px] font-bold tabular-nums leading-none text-ink">{waterAvg}</p>
              <p className="mt-1 text-[11px] text-mute">ml / day avg</p>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-white">
                <div
                  className="h-full rounded-full bg-[#38BDF8]"
                  style={{ width: `${Math.min(100, Math.round((waterAvg / Math.max(1, state.goals.waterMl)) * 100))}%` }}
                />
              </div>
              <p className="mt-1 text-[10px] text-mute">Goal {state.goals.waterMl} ml</p>
            </div>
          </section>
          <section className="overflow-hidden rounded-[22px] bg-white shadow-card">
            <div className="bg-gradient-to-br from-[#FEF3C7] to-white px-3.5 py-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#D97706]">Movement</p>
              <p className="mt-1 text-[26px] font-bold tabular-nums leading-none text-ink">{Math.round(series.totals.minutes)}</p>
              <p className="mt-1 text-[11px] text-mute">active min total</p>
              <p className="mt-3 text-[12px] font-semibold tabular-nums text-ink">~{minutesAvg} min/day</p>
              <p className="mt-0.5 text-[10px] text-mute">Goal {state.goals.activeMinutes} min/day</p>
            </div>
          </section>
        </div>

        {/* Written summary */}
        <section className="rounded-[24px] bg-white p-4 shadow-card">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-lavender">Summary</p>
          <p className="mt-2 text-[13px] leading-relaxed text-ink">{text}</p>
        </section>

        <button type="button" className="nm-btn w-full" onClick={() => void share()}>
          {copied ? 'Copied to clipboard' : 'Share summary'}
        </button>
      </div>
    </Screen>
  )
}
