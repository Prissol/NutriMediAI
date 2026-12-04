import { useMemo, useRef, useState } from 'react'
import { Screen } from '../components/Screen'
import { StreakSheet } from '../components/StreakSheet'
import { bmiCategory, bmiMarkerPercent, calcBmi, kgToLb, lbToKg } from '../lib/bmi'
import { photos } from '../lib/photos'
import { useNutri } from '../store/NutriStore'

export function FitnessScreen() {
  const {
    state,
    latestWeight,
    logWeight,
    setHeightCm,
    setUnitWeight,
    setActiveMinutes,
    selectedDate,
    activityForDay,
    currentStreak,
  } = useNutri()
  const activity = activityForDay(selectedDate)
  const [streakOpen, setStreakOpen] = useState(false)
  const [exerciseType, setExerciseType] = useState('Walk')
  const [minutes, setMinutes] = useState(20)
  const [effort, setEffort] = useState<'easy' | 'steady' | 'hard'>('steady')

  const unit = state.unitWeight
  const kg = latestWeight?.kg ?? 70
  const displayValue = unit === 'kg' ? Math.round(kg * 10) / 10 : kgToLb(kg)

  const bmi = calcBmi(kg, state.heightCm)
  const category = bmi ? bmiCategory(bmi) : null
  const marker = bmi ? bmiMarkerPercent(bmi) : 40

  const rulerRef = useRef<HTMLDivElement>(null)
  const ticks = useMemo(() => {
    const start = unit === 'kg' ? 40 : 90
    const end = unit === 'kg' ? 140 : 300
    return Array.from({ length: end - start + 1 }, (_, i) => start + i)
  }, [unit])

  const onRulerScroll = () => {
    const el = rulerRef.current
    if (!el) return
    const center = el.scrollLeft + el.clientWidth / 2
    const tickWidth = 12
    const start = unit === 'kg' ? 40 : 90
    const idx = Math.round(center / tickWidth)
    const raw = start + idx
    const nextKg = unit === 'kg' ? raw : lbToKg(raw)
    logWeight(Math.min(200, Math.max(30, nextKg)))
  }

  const effortCal = Math.round(minutes * (effort === 'easy' ? 4 : effort === 'hard' ? 8 : 6))

  return (
    <Screen rail="wide">
      <img src={photos.fitness} alt="" className="h-36 w-full rounded-card object-cover fold:h-44" />
      <h1 className="nm-title mt-4">Fitness</h1>
      <p className="mt-1 max-w-2xl text-sm text-mute">Weight, movement, and your streak live here.</p>

      <section className="nm-card p-5 mt-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-ink">Log weight</h2>
          <div className="flex rounded-full bg-mist p-0.5">
            {(['kg', 'lb'] as const).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => setUnitWeight(u)}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors duration-motion ease-out ${
                  unit === u ? 'bg-lavender text-white' : 'text-mute'
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        </div>

        <div className="text-center mt-4">
          <div className="text-5xl font-bold text-ink tabular-nums tracking-tight">
            {displayValue}
            <span className="text-lg text-mute font-semibold ml-1">{unit}</span>
          </div>
        </div>

        <div
          ref={rulerRef}
          onScroll={onRulerScroll}
          className="mt-5 overflow-x-auto no-scrollbar relative h-16"
        >
          <div className="flex items-end h-14 px-[50%]" style={{ width: ticks.length * 12 + 100 }}>
            {ticks.map((t) => (
              <div key={t} className="flex-shrink-0 w-3 flex flex-col items-center justify-end">
                <div
                  className={`w-0.5 rounded-full ${t % 5 === 0 ? 'h-8 bg-ink/40' : 'h-4 bg-ink/20'}`}
                />
              </div>
            ))}
          </div>
          <div className="pointer-events-none absolute left-1/2 top-0 bottom-2 w-0.5 -translate-x-1/2 bg-lavender" />
        </div>

        <label className="block mt-4">
          <span className="nm-label">Height (cm)</span>
          <input
            type="number"
            className="mt-1 w-full rounded-2xl bg-mist px-3 py-2.5 outline-none"
            value={state.heightCm}
            onChange={(e) => setHeightCm(Number(e.target.value) || 170)}
          />
        </label>

        {bmi && category && (
          <div className="mt-5">
            <div className="flex items-end justify-between">
              <div>
                <p className="nm-label">BMI</p>
                <p className="text-2xl font-bold text-ink tabular-nums">{bmi}</p>
              </div>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full text-white" style={{ background: category.tone }}>
                {category.label}
              </span>
            </div>
            <div className="relative mt-3 h-2.5 rounded-full overflow-hidden"
              style={{
                background: 'linear-gradient(90deg,#38BDF8 0%,#34D399 28%,#FBBF24 62%,#F87171 100%)',
              }}
            >
              <span
                className="absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-white border-2 border-ink shadow transition-all duration-motion ease-out"
                style={{ left: `calc(${marker}% - 7px)` }}
              />
            </div>
            <p className="text-[11px] text-mute mt-2">{category.note}</p>
          </div>
        )}
      </section>

      <section className="nm-card p-5 mt-3">
        <h2 className="text-sm font-semibold text-ink">Exercise</h2>
        <label className="block mt-3">
          <span className="nm-label">Type</span>
          <select
            className="mt-1 w-full rounded-2xl bg-mist px-3 py-2.5 outline-none"
            value={exerciseType}
            onChange={(e) => setExerciseType(e.target.value)}
          >
            {['Walk', 'Run', 'Strength', 'Yoga', 'Cycle', 'Other'].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-3 mt-3">
          <label>
            <span className="nm-label">Minutes</span>
            <input
              type="number"
              className="mt-1 w-full rounded-2xl bg-mist px-3 py-2.5 outline-none"
              value={minutes}
              onChange={(e) => setMinutes(Number(e.target.value) || 0)}
            />
          </label>
          <label>
            <span className="nm-label">Effort</span>
            <select
              className="mt-1 w-full rounded-2xl bg-mist px-3 py-2.5 outline-none"
              value={effort}
              onChange={(e) => setEffort(e.target.value as typeof effort)}
            >
              <option value="easy">Easy</option>
              <option value="steady">Steady</option>
              <option value="hard">Hard</option>
            </select>
          </label>
        </div>
        <p className="text-xs text-mute mt-3">
          Calories burned estimate: <span className="font-semibold text-ink tabular-nums">{effortCal} kcal</span>
        </p>
        <button
          type="button"
          className="nm-btn w-full mt-4"
          onClick={() => setActiveMinutes(activity.activeMinutes + minutes)}
        >
          Save activity
        </button>
      </section>

      <section className="nm-card p-5 mt-3">
        <h2 className="text-sm font-semibold text-ink">Activity</h2>
        <p className="text-xs text-mute mt-1 leading-relaxed">
          {state.healthStore.connected
            ? 'Steps appear after you confirm an import from Apple Health or Health Connect. Minutes still work by hand.'
            : 'Steps stay hidden until a health store is connected. Minutes are entered by hand.'}
        </p>
        {state.healthStore.connected && (
          <div className="mt-3 text-2xl font-bold text-ink tabular-nums">
            {activity.steps ?? 0}
            <span className="text-sm text-mute font-medium ml-1">steps</span>
          </div>
        )}
        <div className="mt-3 text-2xl font-bold text-ink tabular-nums">
          {activity.activeMinutes}
          <span className="text-sm text-mute font-medium ml-1">min today</span>
        </div>
      </section>

      <button
        type="button"
        onClick={() => setStreakOpen(true)}
        className="nm-card p-5 mt-3 w-full text-left flex items-center justify-between active:scale-[0.99] transition-transform duration-motion ease-out"
      >
        <div>
          <p className="nm-label">Streak</p>
          <p className="text-3xl font-bold text-ink tabular-nums mt-1">{currentStreak}</p>
          <p className="text-xs text-mute mt-1">One more day, one step closer</p>
        </div>
        <span className="text-4xl" aria-hidden>
          🔥
        </span>
      </button>

      <StreakSheet
        open={streakOpen}
        streak={currentStreak}
        streakDays={state.streakDays}
        onClose={() => setStreakOpen(false)}
      />
    </Screen>
  )
}
