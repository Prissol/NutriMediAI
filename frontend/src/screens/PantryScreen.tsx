import { Screen } from '../components/Screen'
import { weekStartKey } from '../lib/dates'
import { PANTRY_EXAMPLE, pantryMath } from '../lib/pantry'
import { photos } from '../lib/photos'
import { useNutri } from '../store/NutriStore'

export function PantryScreen({ onBack, onBottle }: { onBack: () => void; onBottle: () => void }) {
  const { weekFor, loggedOilForWeek, addPantryPurchase, selectedDate } = useNutri()
  const week = weekFor(selectedDate)
  const logged = loggedOilForWeek(week.weekStart)
  const math = pantryMath(week, logged)
  const due = week.endPercent == null && week.manualUsedMl == null

  return (
    <Screen rail="wide">
      <button type="button" onClick={onBack} className="nm-btn-ghost -ml-2 mb-2">
        ← Back
      </button>
      <h1 className="nm-title">Pantry Truth</h1>
      <p className="mt-1 max-w-2xl text-sm text-mute">One bottle photo a week. No smart bottle. An upper estimate, not a lab result.</p>

      <img src={week.endPhoto || week.startPhoto || photos.oil} alt="" className="mt-4 h-40 w-full rounded-card object-cover fold:h-48" />

      <div className="nm-card p-4 mt-3">
        <p className="text-sm font-semibold text-ink">{due ? 'Bottle photo due Sunday' : 'Your kitchen this week'}</p>
        <p className="text-xs text-mute mt-1">Week of {weekStartKey(selectedDate)}</p>
        <dl className="mt-3 space-y-2 text-sm">
          <Row label="Oil used" value={math.usedMl == null ? 'Need both photos or a manual ml' : `${Math.round(math.usedMl)} ml`} />
          <Row label="Per person per day" value={math.perPersonPerDay == null ? '—' : `${math.perPersonPerDay.toFixed(1)} ml`} />
          <Row label="Oil in meal logs" value={`${(logged / Math.max(1, week.familySize) / 7).toFixed(1)} ml / person / day`} />
          <Row
            label="Added to next logs"
            value={math.addMl == null ? '—' : `+${math.addMl.toFixed(1)} ml (about ${math.addKcal} kcal)`}
          />
          <Row label="Bought this week" value={`${week.purchasesMl} ml`} />
        </dl>
        {(week.guests || week.mealsOut) && (
          <p className="text-xs text-mute mt-3">Guests and meals out are not fairly split across the family.</p>
        )}
        <button type="button" className="nm-btn w-full mt-4" onClick={onBottle}>
          {week.startPercent == null ? 'Start-of-week photo' : 'End-of-week photo'}
        </button>
      </div>

      <div className="nm-card p-4 mt-3">
        <p className="text-sm font-semibold text-ink">Receipt</p>
        <p className="text-xs text-mute mt-1">Oil, ghee, or butter you bought. This raises the upper estimate.</p>
        <div className="flex gap-2 mt-3">
          {([
            ['Oil', 250],
            ['Ghee', 200],
            ['Butter', 100],
          ] as const).map(([label, ml]) => (
            <button key={label} type="button" className="nm-btn flex-1 text-xs py-2" onClick={() => addPantryPurchase(ml)}>
              +{label}
            </button>
          ))}
        </div>
      </div>

      <p className="mt-4 text-xs leading-relaxed text-mute">{PANTRY_EXAMPLE}</p>
      <p className="mt-2 text-xs leading-relaxed text-mute">
        Clear bottles work best. If the level is unclear, retake the photo or enter millilitres by hand. This reading is not clinically validated.
      </p>
    </Screen>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="text-mute">{label}</dt>
      <dd className="font-semibold text-ink text-right">{value}</dd>
    </div>
  )
}
