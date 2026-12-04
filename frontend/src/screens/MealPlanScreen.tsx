import { useMemo, useState } from 'react'
import { Screen } from '../components/Screen'
import type { MealSlot, PlannedMeal } from '../lib/types'
import { useNutri } from '../store/NutriStore'

const slotLabel: Record<MealSlot, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snack',
}

const slotAccent: Record<MealSlot, string> = {
  breakfast: '#EA580C',
  lunch: '#059669',
  dinner: '#7C3AED',
  snack: '#DB2777',
}

function DaySummary({ meals, calorieGoal }: { meals: PlannedMeal[]; calorieGoal: number }) {
  const totals = useMemo(
    () =>
      meals.reduce(
        (acc, m) => ({
          calories: acc.calories + m.calories,
          protein: acc.protein + m.protein,
          carbs: acc.carbs + m.carbs,
          fat: acc.fat + m.fat,
          fibre: acc.fibre + m.fibre,
        }),
        { calories: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 },
      ),
    [meals],
  )
  const share = calorieGoal > 0 ? Math.min(100, Math.round((totals.calories / calorieGoal) * 100)) : 0

  return (
    <div className="rounded-[22px] bg-white p-4 shadow-card">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-lavender">Day total</p>
          <p className="mt-1 text-[28px] font-bold leading-none tabular-nums text-ink">
            {Math.round(totals.calories)}
            <span className="ml-1 text-sm font-medium text-mute">kcal</span>
          </p>
          <p className="mt-1 text-[12px] text-mute">Goal {calorieGoal}</p>
        </div>
        <p className="text-[20px] font-bold tabular-nums text-lavender">{share}%</p>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-mist">
        <div className="h-full rounded-full bg-lavender transition-all duration-motion ease-out" style={{ width: `${share}%` }} />
      </div>
      <div className="mt-3 grid grid-cols-4 gap-2 text-center">
        {[
          { label: 'P', value: totals.protein, color: 'var(--protein)' },
          { label: 'C', value: totals.carbs, color: 'var(--carbs)' },
          { label: 'F', value: totals.fat, color: 'var(--fat)' },
          { label: 'Fi', value: totals.fibre, color: 'var(--fibre)' },
        ].map((row) => (
          <div key={row.label} className="rounded-xl bg-mist px-1 py-2">
            <p className="text-[14px] font-bold tabular-nums text-ink" style={{ color: row.color }}>
              {Math.round(row.value)}
            </p>
            <p className="text-[10px] font-semibold text-mute">{row.label}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

function MealCard({ meal }: { meal: PlannedMeal }) {
  const accent = slotAccent[meal.slot] || slotAccent.lunch
  const macros = [
    { label: 'P', value: meal.protein, color: 'var(--protein)', max: 60 },
    { label: 'C', value: meal.carbs, color: 'var(--carbs)', max: 100 },
    { label: 'F', value: meal.fat, color: 'var(--fat)', max: 40 },
    { label: 'Fi', value: meal.fibre, color: 'var(--fibre)', max: 25 },
  ]

  return (
    <article className="rounded-[22px] bg-white p-4 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold" style={{ color: accent }}>
            {slotLabel[meal.slot]}
          </p>
          <h2 className="mt-0.5 text-[16px] font-semibold leading-snug text-ink">{meal.name}</h2>
        </div>
        <p className="shrink-0 text-[15px] font-bold tabular-nums text-ink">
          {Math.round(meal.calories)}
          <span className="ml-0.5 text-[11px] font-medium text-mute">kcal</span>
        </p>
      </div>

      <div className="mt-3 flex gap-2">
        {macros.map((m) => (
          <div key={m.label} className="min-w-0 flex-1">
            <div className="mb-1 flex justify-between text-[10px]">
              <span className="font-semibold text-mute">{m.label}</span>
              <span className="font-bold tabular-nums text-ink">{Math.round(m.value)}</span>
            </div>
            <div className="h-1 overflow-hidden rounded-full bg-mist">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.min(100, Math.max(4, (m.value / m.max) * 100))}%`,
                  background: m.color,
                }}
              />
            </div>
          </div>
        ))}
      </div>

      {meal.note ? <p className="mt-3 text-[12px] leading-relaxed text-mute">{meal.note}</p> : null}
    </article>
  )
}

export function MealPlanScreen({ onBack, onGrocery }: { onBack: () => void; onGrocery: () => void }) {
  const { state, generatePlan } = useNutri()
  const [conditions, setConditions] = useState(state.conditions)
  const [avoid, setAvoid] = useState(state.avoidFoods)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)

  const make = async () => {
    if (busy) return
    setBusy(true)
    setNote(null)
    try {
      await generatePlan(conditions, avoid)
      setNote('Plan ready — approximate suggestions only.')
    } catch {
      setNote('Could not build a plan. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const plan = state.mealPlan

  return (
    <Screen rail="wide">
      <button type="button" onClick={onBack} className="nm-btn-ghost -ml-2 mb-2 self-start">
        ‹ Back
      </button>

      <header className="mb-4">
        <h1 className="text-[26px] font-semibold tracking-tight text-ink">Meal plan</h1>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-mute">
          Built around your {state.goals.calories} kcal goal, conditions, and foods to avoid.
        </p>
      </header>

      <div className="space-y-3">
        <div className="rounded-[22px] bg-white p-4 shadow-card">
          <div className="grid gap-2.5 fold:grid-cols-2">
            <label className="block">
              <span className="nm-label">Conditions</span>
              <input
                className="mt-1 w-full rounded-2xl bg-mist px-3 py-2.5 text-sm font-medium text-ink outline-none"
                placeholder="e.g. PCOS, diabetes"
                value={conditions}
                onChange={(e) => setConditions(e.target.value)}
                disabled={busy}
              />
            </label>
            <label className="block">
              <span className="nm-label">Foods to avoid</span>
              <input
                className="mt-1 w-full rounded-2xl bg-mist px-3 py-2.5 text-sm font-medium text-ink outline-none"
                placeholder="e.g. fast food"
                value={avoid}
                onChange={(e) => setAvoid(e.target.value)}
                disabled={busy}
              />
            </label>
          </div>
          <button type="button" className="nm-btn mt-3 w-full" onClick={() => void make()} disabled={busy}>
            {busy ? 'Building…' : plan ? 'Rebuild plan' : 'Build plan'}
          </button>
          {note ? <p className="mt-2 text-[12px] text-mute">{note}</p> : null}
        </div>

        {!plan && !busy && (
          <div className="rounded-[22px] bg-white px-4 py-8 text-center shadow-card">
            <p className="text-sm font-semibold text-ink">No plan yet</p>
            <p className="mt-1 text-[13px] text-mute">Tap Build plan for breakfast through snack.</p>
          </div>
        )}

        {busy && (
          <div className="rounded-[22px] bg-white px-4 py-5 text-center shadow-card">
            <p className="text-sm font-semibold text-ink">Crafting meals…</p>
            <p className="mt-1 text-[12px] text-mute">Balancing calories and your avoid list.</p>
          </div>
        )}

        {plan && (
          <>
            <DaySummary meals={plan.meals} calorieGoal={state.goals.calories} />

            <div className="space-y-2.5">
              {plan.meals.map((meal) => (
                <MealCard key={meal.id} meal={meal} />
              ))}
            </div>

            <button type="button" className="nm-btn w-full" onClick={onGrocery} disabled={busy}>
              Open grocery list
            </button>
            <p className="pb-1 text-center text-[11px] text-mute">Suggestion only — not a prescription.</p>
          </>
        )}
      </div>
    </Screen>
  )
}
