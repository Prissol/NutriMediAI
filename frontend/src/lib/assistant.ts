import { addDays, toDateKey } from './dates'
import { pantryMath } from './pantry'
import type { NutriState } from './types'

const URGENT = /chest pain|can't breathe|cannot breathe|fainting|fainted|passed out|severe (sugar|glucose|blood pressure|bp)|sugar feels severe|pressure feels severe|unconscious/

export function replyTo(text: string, state: NutriState, todayKey = toDateKey()) {
  if (URGENT.test(text.toLowerCase())) {
    return 'Seek urgent care now. I will not coach symptoms that can be an emergency.'
  }

  const meals = state.meals.filter((m) => m.dateKey === todayKey)
  const calories = meals.reduce((s, m) => s + m.calories, 0)
  const protein = meals.reduce((s, m) => s + m.protein, 0)
  const water = state.activityByDay[todayKey]?.waterMl ?? 0
  const weekStart = (() => {
    const d = new Date(todayKey + 'T12:00:00')
    d.setDate(d.getDate() - d.getDay())
    return toDateKey(d)
  })()
  const week = state.pantryWeeks[weekStart]
  const loggedOil = state.meals
    .filter((m) => m.dateKey >= weekStart && m.dateKey <= addDays(weekStart, 6) && m.source !== 'Pantry')
    .reduce((s, m) => s + (m.oilMl ?? 0), 0)
  const math = week ? pantryMath(week, loggedOil) : null
  const weight = [...state.weights].sort((a, b) => b.dateKey.localeCompare(a.dateKey))[0]
  const nextMed = state.medications.find((m) => !m.takenDates.includes(todayKey))
  const nextAppt = [...state.appointments].sort((a, b) => a.dateKey.localeCompare(b.dateKey)).find((a) => a.dateKey >= todayKey)

  const lines = [
    `Today shows ${Math.round(calories)} of ${state.goals.calories} kcal and ${Math.round(protein)} g protein. Water is ${water} of ${state.goals.waterMl} ml.`,
  ]
  if (math?.ready && math.addMl) {
    lines.push(`The pantry gap is about +${math.addMl.toFixed(1)} ml oil per person a day, an upper estimate.`)
  }
  if (weight) lines.push(`Latest weight is ${weight.kg} kg on ${weight.dateKey}.`)
  if (state.conditions.trim()) lines.push(`You typed: ${state.conditions.trim()}.`)

  const over = calories > state.goals.calories
  const lowProtein = protein < state.goals.protein * 0.4
  lines.push(
    over
      ? 'One change for the next meal: keep it smaller and skip fried oil.'
      : lowProtein
        ? 'One change for the next meal: add a palm-sized protein, such as eggs, fish, or lentils.'
        : 'One change for the next meal: fill half the plate with vegetables.',
  )

  if (nextMed) lines.push(`Upcoming reminder: ${nextMed.name} ${nextMed.dose} at ${nextMed.time}.`)
  else if (nextAppt) lines.push(`Upcoming reminder: ${nextAppt.role} ${nextAppt.who} on ${nextAppt.dateKey} at ${nextAppt.time}.`)

  const medical = /medicat|dose|blood pressure|sugar|glucose|pain|symptom|heart/i.test(text)
  if (medical) {
    lines.push('I cannot prescribe or change a medicine. Ask your doctor whether this pattern needs a visit.')
  }
  return lines.join(' ')
}
