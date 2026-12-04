import { useState } from 'react'
import { PageShell, TextInput } from '../components/PageShell'
import { useNutri } from '../store/NutriStore'

const suggestions = {
  calories: 2000,
  protein: 120,
  carbs: 220,
  fat: 65,
  fibre: 30,
  waterMl: 2500,
  weightKg: 70,
  activeMinutes: 30,
}

export function GoalsScreen({ onBack }: { onBack: () => void }) {
  const { state, setGoals } = useNutri()
  const g = state.goals
  const [calories, setCalories] = useState(g.calories)
  const [protein, setProtein] = useState(g.protein)
  const [carbs, setCarbs] = useState(g.carbs)
  const [fat, setFat] = useState(g.fat)
  const [fibre, setFibre] = useState(g.fibre)
  const [water, setWater] = useState(g.waterMl)
  const [minutes, setMinutes] = useState(g.activeMinutes)
  const [weight, setWeight] = useState(g.weightKg ?? suggestions.weightKg)
  const [saved, setSaved] = useState(false)

  const touch = <T,>(setter: (v: T) => void) => (v: T) => {
    setter(v)
    setSaved(false)
  }

  const save = () => {
    setGoals({
      calories,
      protein,
      carbs,
      fat,
      fibre,
      waterMl: water,
      activeMinutes: minutes,
      weightKg: weight,
    })
    setSaved(true)
  }

  return (
    <PageShell title="Goals" subtitle="Daily targets used on Today and in reports." onBack={onBack} backLabel="More">
      <div className="nm-card space-y-4 p-4">
        <GoalField label="Calories" suggestion={suggestions.calories} value={calories} onChange={touch(setCalories)} />
        <GoalField label="Protein (g)" suggestion={suggestions.protein} value={protein} onChange={touch(setProtein)} />
        <GoalField label="Carbs (g)" suggestion={suggestions.carbs} value={carbs} onChange={touch(setCarbs)} />
        <GoalField label="Fat (g)" suggestion={suggestions.fat} value={fat} onChange={touch(setFat)} />
        <GoalField label="Fibre (g)" suggestion={suggestions.fibre} value={fibre} onChange={touch(setFibre)} />
        <GoalField label="Water (ml)" suggestion={suggestions.waterMl} value={water} onChange={touch(setWater)} />
        <GoalField label="Active minutes" suggestion={suggestions.activeMinutes} value={minutes} onChange={touch(setMinutes)} />
        <GoalField label="Weight goal (kg)" suggestion={suggestions.weightKg} value={weight} onChange={touch(setWeight)} />
      </div>
      <button type="button" className="nm-btn w-full" onClick={save}>
        {saved ? 'Saved' : 'Save goals'}
      </button>
    </PageShell>
  )
}

function GoalField({
  label,
  suggestion,
  value,
  onChange,
}: {
  label: string
  suggestion: number
  value: number
  onChange: (n: number) => void
}) {
  return (
    <label className="block">
      <span className="nm-label">{label}</span>
      <TextInput
        type="number"
        className="mt-1"
        value={value}
        onChange={(e) => onChange(Number(e.target.value) || 0)}
      />
      <span className="mt-1 block text-[11px] text-mute">Suggestion: {suggestion}</span>
    </label>
  )
}
