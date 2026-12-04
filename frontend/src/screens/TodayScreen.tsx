import { useState } from 'react'
import { useAuth } from '../AuthContext'
import { CalorieRing } from '../components/CalorieRing'
import { Screen } from '../components/Screen'
import { StreakSheet } from '../components/StreakSheet'
import { WeekStrip } from '../components/WeekStrip'
import { mealPhoto, photos } from '../lib/photos'
import { useNutri } from '../store/NutriStore'

function MacroMini({
  label,
  left,
  unit,
  color,
}: {
  label: string
  left: number
  unit: string
  color: string
}) {
  return (
    <div className="nm-card min-w-0 p-3 sm:p-3.5">
      <div className="mb-2 flex items-center gap-1.5">
        <span className="h-2 w-2 rounded-full" style={{ background: color }} />
        <span className="nm-label truncate">{label}</span>
      </div>
      <div className="text-lg font-bold leading-none tabular-nums text-ink sm:text-xl">
        {Math.max(0, Math.round(left))}
        <span className="ml-0.5 text-xs font-medium text-mute">{unit}</span>
      </div>
      <div className="nm-label mt-1">left</div>
    </div>
  )
}

export function TodayScreen({ onScan }: { onScan: () => void }) {
  const {
    state,
    selectedDate,
    setSelectedDate,
    mealsForDay,
    totalsForDay,
    activityForDay,
    addWater,
    currentStreak,
    deleteMeal,
  } = useNutri()
  const { user } = useAuth()
  const [streakOpen, setStreakOpen] = useState(false)
  const [dayKey, setDayKey] = useState(0)

  const totals = totalsForDay(selectedDate)
  const activity = activityForDay(selectedDate)
  const meals = mealsForDay(selectedDate)
  const goals = state.goals
  const left = Math.max(0, goals.calories - totals.calories)
  const avatar = user?.profile_picture || photos.avatar
  const title = user?.full_name || state.displayName

  // Prefer the latest scanned photo for this day; otherwise a soft empty plate look
  const latestWithPhoto = meals.find((m) => Boolean(m.preview))
  const plateSrc = latestWithPhoto?.preview || (meals[0] ? mealPhoto(0) : photos.salad)
  const plateIsScan = Boolean(latestWithPhoto?.preview)

  const onSelectDay = (key: string) => {
    setSelectedDate(key)
    setDayKey((k) => k + 1)
  }

  return (
    <Screen rail="wide" flushTop>
      <div className="relative -mx-4 h-28 overflow-hidden fold:-mx-6 fold:h-40 wide:h-44 sm:h-36">
        <img
          src={plateIsScan ? plateSrc : photos.hero}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-ink/25 via-mist/20 to-mist" />
      </div>
      <div className="relative -mt-10">
        <header className="mb-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="nm-label">Good day</p>
            <h1 className="truncate text-xl font-semibold text-ink fold:text-2xl">{title}</h1>
          </div>
          <img
            src={avatar}
            alt=""
            className="h-11 w-11 shrink-0 rounded-full object-cover shadow-raised fold:h-12 fold:w-12"
          />
        </header>

        <WeekStrip selectedDate={selectedDate} onSelect={onSelectDay} />

        <div
          key={`hero-${dayKey}`}
          className="mt-4 grid grid-cols-1 gap-2.5 fade-swap min-[380px]:grid-cols-[minmax(0,1.2fr)_minmax(0,0.9fr)] fold:grid-cols-[minmax(0,1.35fr)_minmax(0,0.85fr)] fold:gap-3"
        >
          <div className="nm-card relative flex min-h-[200px] flex-col items-center justify-center overflow-hidden p-3 fold:min-h-[260px]">
            <img
              src={plateSrc}
              alt={plateIsScan ? 'Your scanned meal' : 'Meal plate'}
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className={`absolute inset-0 ${plateIsScan ? 'bg-white/70' : 'bg-white/82'}`} />
            <div className="relative">
              <CalorieRing
                compact
                left={left}
                goal={goals.calories}
                eaten={totals.calories}
                animateKey={`${selectedDate}-${dayKey}`}
              />
            </div>
            <p className="relative mt-2 text-center text-[11px] font-medium text-ink/80">
              {plateIsScan
                ? latestWithPhoto?.name || 'Your scan'
                : meals.length
                  ? 'Add a photo on next scan'
                  : 'Scan a meal to show your plate here'}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 min-[380px]:grid-cols-1 min-[380px]:grid-rows-4">
            <MacroMini label="Protein" left={goals.protein - totals.protein} unit="g" color="var(--protein)" />
            <MacroMini label="Carbs" left={goals.carbs - totals.carbs} unit="g" color="var(--carbs)" />
            <MacroMini label="Fat" left={goals.fat - totals.fat} unit="g" color="var(--fat)" />
            <MacroMini label="Fibre" left={goals.fibre - totals.fibre} unit="g" color="var(--fibre)" />
          </div>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2.5 fold:gap-3">
          <button
            type="button"
            onClick={() => {
              addWater(250)
            }}
            className="nm-card p-3 text-left transition-transform duration-motion ease-out active:scale-[0.98] sm:p-3.5"
          >
            <div className="nm-label">Water</div>
            <div className="mt-1 scale-in text-base font-bold tabular-nums text-ink sm:text-lg" key={activity.waterMl}>
              {activity.waterMl}
              <span className="text-xs font-medium text-mute"> ml</span>
            </div>
            <div className="mt-1 text-[10px] text-mute">of {goals.waterMl}</div>
          </button>
          <div className="nm-card p-3 sm:p-3.5">
            <div className="nm-label">Active</div>
            <div className="mt-1 text-base font-bold tabular-nums text-ink sm:text-lg">
              {activity.activeMinutes}
              <span className="text-xs font-medium text-mute"> min</span>
            </div>
            <div className="mt-1 text-[10px] text-mute">goal {goals.activeMinutes}</div>
          </div>
          <button
            type="button"
            onClick={() => setStreakOpen(true)}
            className="nm-card p-3 text-left transition-transform duration-motion ease-out active:scale-[0.98] sm:p-3.5"
          >
            <div className="nm-label">Streak</div>
            <div className="mt-1 text-base font-bold tabular-nums text-ink sm:text-lg">
              {currentStreak}
              <span className="text-xs font-medium text-mute"> days</span>
            </div>
            <div className="mt-1 text-[10px] text-mute">Tap for week</div>
          </button>
        </div>

        <section className="mt-5">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink sm:text-base">Today&apos;s meals</h2>
          </div>

          {meals.length === 0 ? (
            <div className="nm-card overflow-hidden text-center">
              <div className="flex h-36 items-center justify-center bg-lavender-soft sm:h-44">
                <p className="px-6 text-sm text-mute">Your scanned plate will appear here</p>
              </div>
              <div className="p-5">
                <p className="text-sm text-mute">No meals logged for this day.</p>
                <button type="button" onClick={onScan} className="nm-btn mt-4">
                  Scan a meal
                </button>
              </div>
            </div>
          ) : (
            <ul className="grid gap-2.5 fold:grid-cols-2">
              {meals.map((m, i) => (
                <li key={m.id} className="nm-card flex items-center gap-3 p-3.5 scale-in">
                  <img
                    src={m.preview || mealPhoto(i)}
                    alt=""
                    className="h-14 w-14 rounded-2xl bg-lavender-soft object-cover sm:h-16 sm:w-16"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="truncate font-semibold text-ink">{m.name}</p>
                      <span className="flex-shrink-0 text-[11px] text-mute">{m.time}</span>
                    </div>
                    <button type="button" onClick={() => deleteMeal(m.id)} className="mt-0.5 text-[11px] text-lavender">
                      Delete
                    </button>
                    <p className="mt-0.5 text-sm font-bold tabular-nums text-ink">{Math.round(m.calories)} kcal</p>
                    <p className="mt-0.5 text-[11px] tabular-nums text-mute">
                      P {Math.round(m.protein)}g · C {Math.round(m.carbs)}g · F {Math.round(m.fat)}g · Fi{' '}
                      {Math.round(m.fibre)}g
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <StreakSheet
          open={streakOpen}
          streak={currentStreak}
          streakDays={state.streakDays}
          onClose={() => setStreakOpen(false)}
        />
      </div>
    </Screen>
  )
}
