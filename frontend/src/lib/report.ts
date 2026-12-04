import { addDays, parseDateKey, toDateKey } from './dates'
import type { NutriState } from './types'

export type DayPoint = {
  dateKey: string
  label: string
  calories: number
  protein: number
  carbs: number
  fat: number
  fibre: number
  waterMl: number
  minutes: number
}

export function progressSeries(state: NutriState, span: 'week' | 'month', today = toDateKey()) {
  const start = span === 'week' ? addDays(today, -6) : addDays(today, -29)
  const dayCount = Math.max(1, daysBetween(start, today))
  const points: DayPoint[] = []
  for (let i = 0; i < dayCount; i += 1) {
    const dateKey = addDays(start, i)
    const meals = state.meals.filter((m) => m.dateKey === dateKey)
    const sum = meals.reduce(
      (a, m) => ({
        calories: a.calories + m.calories,
        protein: a.protein + m.protein,
        carbs: a.carbs + m.carbs,
        fat: a.fat + m.fat,
        fibre: a.fibre + m.fibre,
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 },
    )
    const activity = state.activityByDay[dateKey]
    const date = parseDateKey(dateKey)
    points.push({
      dateKey,
      label: span === 'week' ? ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'][date.getDay()] : String(date.getDate()),
      calories: sum.calories,
      protein: sum.protein,
      carbs: sum.carbs,
      fat: sum.fat,
      fibre: sum.fibre,
      waterMl: activity?.waterMl ?? 0,
      minutes: activity?.activeMinutes ?? 0,
    })
  }
  const totals = points.reduce(
    (a, p) => ({
      calories: a.calories + p.calories,
      protein: a.protein + p.protein,
      carbs: a.carbs + p.carbs,
      fat: a.fat + p.fat,
      fibre: a.fibre + p.fibre,
      waterMl: a.waterMl + p.waterMl,
      minutes: a.minutes + p.minutes,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0, fibre: 0, waterMl: 0, minutes: 0 },
  )
  return { start, today, points, totals, dayCount }
}

function rangeMeals(state: NutriState, start: string, end: string) {
  return state.meals.filter((m) => m.dateKey >= start && m.dateKey <= end)
}

function daysBetween(start: string, end: string) {
  const a = new Date(start + 'T12:00:00').getTime()
  const b = new Date(end + 'T12:00:00').getTime()
  return Math.round((b - a) / 86400000) + 1
}

export function buildReport(state: NutriState, span: 'week' | 'month', today = toDateKey()) {
  const start = span === 'week' ? addDays(today, -6) : addDays(today, -29)
  const meals = rangeMeals(state, start, today)
  const dayCount = Math.max(1, daysBetween(start, today))
  const daysWithMeals = new Set(meals.map((m) => m.dateKey)).size || 1
  const sum = meals.reduce(
    (a, m) => ({
      calories: a.calories + m.calories,
      protein: a.protein + m.protein,
      carbs: a.carbs + m.carbs,
      fat: a.fat + m.fat,
      fibre: a.fibre + m.fibre,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 },
  )
  let water = 0
  let minutes = 0
  for (let i = 0; i < dayCount; i += 1) {
    const key = addDays(start, i)
    water += state.activityByDay[key]?.waterMl ?? 0
    minutes += state.activityByDay[key]?.activeMinutes ?? 0
  }
  const weights = state.weights.filter((w) => w.dateKey >= start && w.dateKey <= today).sort((a, b) => a.dateKey.localeCompare(b.dateKey))
  const weightLine =
    weights.length >= 2
      ? `Weight changed by ${Math.round((weights[weights.length - 1].kg - weights[0].kg) * 10) / 10} kg.`
      : 'Not enough weight entries to describe a change.'
  const pantry = meals.filter((m) => m.source === 'Pantry')
  const pantryLine = pantry.length
    ? `Pantry correction added about ${Math.round(pantry.reduce((s, m) => s + m.calories, 0))} kcal across ${pantry.length} day${pantry.length === 1 ? '' : 's'}.`
    : 'No pantry correction in this period.'
  const vitals = state.vitals.filter((v) => v.dateKey >= start && v.dateKey <= today)
  const vitalLine = vitals.length
    ? `You saved ${vitals.length} vital record${vitals.length === 1 ? '' : 's'}. The app does not interpret them as a diagnosis.`
    : 'No vitals were saved in this period.'

  const title = span === 'week' ? 'This week' : 'This month'
  const sentences = [
    `${title}, from ${start} to ${today}.`,
    `Meals logged: ${meals.length}. On days with a log, averages were ${Math.round(sum.calories / daysWithMeals)} kcal, ${Math.round(sum.protein / daysWithMeals)} g protein, ${Math.round(sum.carbs / daysWithMeals)} g carbs, ${Math.round(sum.fat / daysWithMeals)} g fat, and ${Math.round(sum.fibre / daysWithMeals)} g fibre.`,
    `Water averaged ${Math.round(water / dayCount)} ml a day. Exercise was ${minutes} minutes in total.`,
    weightLine,
    pantryLine,
    vitalLine,
  ]
  return sentences.join(' ')
}
