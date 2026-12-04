import type { MealLog, PantryWeek } from './types'

const KCAL_PER_ML = 9

export function emptyWeek(weekStart: string, familySize: number): PantryWeek {
  return {
    weekStart,
    bottleMl: 1000,
    familySize,
    startPercent: null,
    endPercent: null,
    manualUsedMl: null,
    purchasesMl: 0,
    guests: false,
    mealsOut: false,
    correctionApplied: false,
  }
}

export function oilMlForMeal(meal: Pick<MealLog, 'cookingMethod' | 'servings' | 'oilMl'>) {
  if (typeof meal.oilMl === 'number') return meal.oilMl
  const per =
    meal.cookingMethod === 'fried' ? 12 : meal.cookingMethod === 'grilled' ? 4 : meal.cookingMethod === 'sauce-side' ? 3 : 5
  return per * (meal.servings || 1)
}

export type PantryMath = {
  ready: boolean
  usedMl: number | null
  perPersonPerDay: number | null
  loggedPerPersonPerDay: number | null
  addMl: number | null
  addKcal: number | null
}

/** Upper estimate. Discarded oil still counts as used. Not a lab reading. */
export function pantryMath(week: PantryWeek, loggedOilMl: number): PantryMath {
  let usedMl: number | null = null
  if (week.manualUsedMl != null) usedMl = week.manualUsedMl
  else if (week.startPercent != null && week.endPercent != null) {
    const drop = Math.max(0, week.startPercent - week.endPercent)
    usedMl = Math.round((drop / 100) * week.bottleMl + week.purchasesMl)
  }
  if (usedMl == null) {
    return { ready: false, usedMl: null, perPersonPerDay: null, loggedPerPersonPerDay: null, addMl: null, addKcal: null }
  }
  const people = Math.max(1, week.familySize)
  const perPersonPerDay = usedMl / people / 7
  const loggedPerPersonPerDay = loggedOilMl / people / 7
  const addMl = Math.max(0, perPersonPerDay - loggedPerPersonPerDay)
  return {
    ready: true,
    usedMl,
    perPersonPerDay,
    loggedPerPersonPerDay,
    addMl,
    addKcal: Math.round(addMl * KCAL_PER_ML),
  }
}

export const PANTRY_EXAMPLE =
  'Example only: a 1 litre bottle from Monday 100% to Sunday 70% is 300 ml used, about 11 ml a day for a family of 4. If logs showed about 4 ml, add +7 ml (about 60 kcal a day). Thrown-away oil still counts, so this is an upper estimate.'
