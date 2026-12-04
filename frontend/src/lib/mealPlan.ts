import { newId } from './id'
import type { Goals, MealPlan, MealSlot, PlannedMeal } from './types'

type Template = Omit<PlannedMeal, 'id'> & { avoid: string[] }

const library: Template[] = [
  {
    slot: 'breakfast',
    name: 'Oats, yogurt, berries',
    calories: 420,
    protein: 22,
    carbs: 52,
    fat: 12,
    fibre: 8,
    avoid: ['oat', 'dairy', 'yogurt', 'berry'],
    ingredients: [
      { name: 'Rolled oats', aisle: 'Grains' },
      { name: 'Plain yogurt', aisle: 'Dairy' },
      { name: 'Berries', aisle: 'Produce' },
    ],
  },
  {
    slot: 'breakfast',
    name: 'Eggs and greens',
    calories: 380,
    protein: 26,
    carbs: 12,
    fat: 24,
    fibre: 4,
    avoid: ['egg'],
    ingredients: [
      { name: 'Eggs', aisle: 'Dairy' },
      { name: 'Spinach', aisle: 'Produce' },
      { name: 'Olive oil', aisle: 'Pantry', pantryFat: 'oil', ml: 10 },
    ],
  },
  {
    slot: 'lunch',
    name: 'Grilled fish, rice, salad',
    calories: 560,
    protein: 38,
    carbs: 48,
    fat: 18,
    fibre: 6,
    avoid: ['fish', 'rice'],
    ingredients: [
      { name: 'White fish', aisle: 'Protein' },
      { name: 'Rice', aisle: 'Grains' },
      { name: 'Mixed salad', aisle: 'Produce' },
      { name: 'Olive oil', aisle: 'Pantry', pantryFat: 'oil', ml: 10 },
    ],
  },
  {
    slot: 'lunch',
    name: 'Lentil bowl',
    calories: 520,
    protein: 24,
    carbs: 62,
    fat: 14,
    fibre: 16,
    avoid: ['lentil'],
    ingredients: [
      { name: 'Lentils', aisle: 'Grains' },
      { name: 'Tomato', aisle: 'Produce' },
      { name: 'Olive oil', aisle: 'Pantry', pantryFat: 'oil', ml: 8 },
    ],
  },
  {
    slot: 'dinner',
    name: 'Chicken, vegetables, potato',
    calories: 620,
    protein: 42,
    carbs: 40,
    fat: 22,
    fibre: 7,
    avoid: ['chicken', 'potato'],
    ingredients: [
      { name: 'Chicken', aisle: 'Protein' },
      { name: 'Vegetables', aisle: 'Produce' },
      { name: 'Potato', aisle: 'Produce' },
      { name: 'Olive oil', aisle: 'Pantry', pantryFat: 'oil', ml: 12 },
    ],
  },
  {
    slot: 'dinner',
    name: 'Tofu stir-fry',
    calories: 540,
    protein: 28,
    carbs: 36,
    fat: 26,
    fibre: 8,
    avoid: ['tofu', 'soy'],
    ingredients: [
      { name: 'Tofu', aisle: 'Protein' },
      { name: 'Vegetables', aisle: 'Produce' },
      { name: 'Olive oil', aisle: 'Pantry', pantryFat: 'oil', ml: 12 },
    ],
  },
  {
    slot: 'snack',
    name: 'Fruit and nuts',
    calories: 220,
    protein: 6,
    carbs: 22,
    fat: 12,
    fibre: 4,
    avoid: ['nut', 'fruit'],
    ingredients: [
      { name: 'Fruit', aisle: 'Produce' },
      { name: 'Nuts', aisle: 'Pantry' },
    ],
  },
  {
    slot: 'snack',
    name: 'Yogurt',
    calories: 160,
    protein: 12,
    carbs: 14,
    fat: 6,
    fibre: 0,
    avoid: ['dairy', 'yogurt'],
    ingredients: [{ name: 'Plain yogurt', aisle: 'Dairy' }],
  },
]

function blocked(item: Template, avoid: string[]) {
  const blob = `${item.name} ${item.avoid.join(' ')} ${item.ingredients.map((i) => i.name).join(' ')}`.toLowerCase()
  return avoid.some((word) => word && blob.includes(word))
}

function pick(slot: MealSlot, avoid: string[], lowCarb: boolean): Template {
  const options = library.filter((item) => item.slot === slot && !blocked(item, avoid))
  const pool = options.length ? options : library.filter((item) => item.slot === slot)
  if (lowCarb) {
    return [...pool].sort((a, b) => a.carbs - b.carbs)[0]
  }
  return pool[0]
}

export function buildMealPlan(goals: Goals, conditions: string, avoidText: string): MealPlan {
  const avoid = avoidText
    .toLowerCase()
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean)
  const lowCarb = /diabet|sugar|low carb|prediabetes/i.test(conditions)
  const lowSalt = /pressure|hypertension|heart/i.test(conditions)
  const slots: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'snack']
  const picked = slots.map((slot) => pick(slot, avoid, lowCarb))
  const raw = picked.reduce((sum, meal) => sum + meal.calories, 0)
  const scale = raw > 0 ? Math.min(1.25, Math.max(0.75, goals.calories / raw)) : 1
  const meals: PlannedMeal[] = picked.map((meal) => ({
    id: newId(),
    slot: meal.slot,
    name: meal.name,
    calories: Math.round(meal.calories * scale),
    protein: Math.round(meal.protein * scale),
    carbs: Math.round(meal.carbs * scale),
    fat: Math.round(meal.fat * scale),
    fibre: meal.fibre,
    note: lowSalt ? 'Suggestion: keep salt light.' : lowCarb ? 'Suggestion: lower-carb option for the condition you typed.' : undefined,
    ingredients: meal.ingredients,
  }))
  return { id: newId(), conditions, avoid: avoidText, meals }
}
