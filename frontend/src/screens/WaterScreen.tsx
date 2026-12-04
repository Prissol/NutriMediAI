import { Screen } from '../components/Screen'
import { photos } from '../lib/photos'
import { useNutri } from '../store/NutriStore'

export function WaterScreen({ onBack }: { onBack: () => void }) {
  const { state, selectedDate, activityForDay, addWater } = useNutri()
  const activity = activityForDay(selectedDate)
  const goal = Math.max(1, state.goals.waterMl)
  const pct = Math.min(100, Math.round((activity.waterMl / goal) * 100))
  const glasses = Math.min(12, Math.round(activity.waterMl / 250))

  return (
    <Screen rail="wide" flushTop>
      <div className="relative -mx-4 h-40 overflow-hidden fold:-mx-6 fold:h-48">
        <img src={photos.water} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0c4a6e]/70 via-[#0c4a6e]/40 to-mist" />
        <div className="relative flex h-full flex-col justify-between px-4 pb-4 pt-3 fold:px-6">
          <button type="button" onClick={onBack} className="self-start rounded-full bg-white/20 px-3 py-1.5 text-[14px] font-medium text-white backdrop-blur">
            ‹ Back
          </button>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/75">Hydration</p>
            <h1 className="mt-1 text-[28px] font-semibold text-white">Water today</h1>
          </div>
        </div>
      </div>

      <div className="relative -mt-4 space-y-3">
        <div className="overflow-hidden rounded-[24px] bg-white shadow-card">
          <div className="flex items-center gap-4 p-4">
            <div className="relative h-28 w-20 overflow-hidden rounded-[18px] border-2 border-[#7DD3FC] bg-[#E0F2FE]">
              <div
                className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0284C7] to-[#38BDF8] transition-all duration-motion ease-out"
                style={{ height: `${pct}%` }}
              />
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-sm font-bold tabular-nums text-ink mix-blend-multiply">{pct}%</span>
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[34px] font-bold leading-none tabular-nums text-ink">
                {activity.waterMl}
                <span className="ml-1 text-base font-medium text-mute">ml</span>
              </p>
              <p className="mt-1 text-sm text-mute">of {state.goals.waterMl} ml goal</p>
              <div className="mt-3 flex flex-wrap gap-1">
                {Array.from({ length: 8 }).map((_, i) => (
                  <span
                    key={i}
                    className={`h-3 w-3 rounded-full ${i < glasses ? 'bg-[#38BDF8]' : 'bg-mist'}`}
                  />
                ))}
              </div>
              <p className="mt-1 text-[11px] text-mute">~{glasses} × 250 ml glasses</p>
            </div>
          </div>
        </div>

        <p className="px-0.5 text-[13px] font-semibold text-ink">Quick add</p>
        <div className="grid grid-cols-3 gap-2.5">
          {[
            { ml: 150, label: 'Sip' },
            { ml: 250, label: 'Glass' },
            { ml: 500, label: 'Bottle' },
          ].map((item) => (
            <button
              key={item.ml}
              type="button"
              onClick={() => addWater(item.ml)}
              className="rounded-[22px] bg-white p-4 text-center shadow-card transition-transform duration-motion ease-out active:scale-[0.98]"
            >
              <p className="text-lg font-bold text-ink">+{item.ml}</p>
              <p className="mt-0.5 text-[11px] font-medium text-mute">{item.label}</p>
            </button>
          ))}
        </div>
      </div>
    </Screen>
  )
}
