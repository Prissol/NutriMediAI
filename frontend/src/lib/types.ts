export type TabId = 'today' | 'health' | 'scan' | 'fitness' | 'you'

export type ScanMode = 'food' | 'barcode' | 'label' | 'photo' | 'bottle'

export type CookingMethod = 'as-is' | 'fried' | 'grilled' | 'sauce-side'

export type MealLog = {
  id: string
  dateKey: string
  name: string
  calories: number
  protein: number
  carbs: number
  fat: number
  fibre: number
  time: string
  servings: number
  cookingMethod: CookingMethod
  source: 'Estimate' | 'Barcode' | 'Label' | 'Manual' | 'Pantry' | 'AI'
  preview?: string
  ingredients?: string
  oilMl?: number
}

export type Goals = {
  calories: number
  protein: number
  carbs: number
  fat: number
  fibre: number
  waterMl: number
  weightKg?: number
  activeMinutes: number
}

export type WeightEntry = {
  id: string
  dateKey: string
  kg: number
}

export type DayActivity = {
  dateKey: string
  waterMl: number
  steps?: number
  activeMinutes: number
  logged: boolean
}

export type PantryFat = 'oil' | 'ghee' | 'butter'

export type PantryWeek = {
  weekStart: string
  bottleMl: number
  familySize: number
  startPercent: number | null
  endPercent: number | null
  startPhoto?: string
  endPhoto?: string
  manualUsedMl: number | null
  purchasesMl: number
  guests: boolean
  mealsOut: boolean
  correctionApplied: boolean
}

export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack'

export type PlannedMeal = {
  id: string
  slot: MealSlot
  name: string
  calories: number
  protein: number
  carbs: number
  fat: number
  fibre: number
  note?: string
  ingredients: { name: string; aisle: string; pantryFat?: PantryFat; ml?: number }[]
}

export type MealPlan = {
  id: string
  conditions: string
  avoid: string
  meals: PlannedMeal[]
}

export type GroceryItem = {
  id: string
  name: string
  aisle: string
  checked: boolean
  pantryFat?: PantryFat
  ml?: number
}

export type SugarTiming = 'fasting' | 'before-meal' | 'after-meal' | 'bedtime'

export type VitalEntry = {
  id: string
  kind: 'bp' | 'sugar' | 'heart' | 'sleep'
  dateKey: string
  time: string
  source: 'manual' | 'health-store'
  systolic?: number
  diastolic?: number
  sugar?: number
  sugarTiming?: SugarTiming
  bpm?: number
  sleepHours?: number
}

export type Medication = {
  id: string
  name: string
  dose: string
  time: string
  repeat: 'daily' | 'weekdays' | 'once'
  notify: boolean
  takenDates: string[]
  skippedDates: string[]
}

export type Appointment = {
  id: string
  who: string
  role: 'doctor' | 'dietitian'
  place: string
  dateKey: string
  time: string
  remind: boolean
}

export type MedicalFile = {
  id: string
  title: string
  dateKey: string
  type: string
  fileName: string
  dataUrl: string
}

export type ReminderPrefs = {
  meal: boolean
  water: boolean
  medication: boolean
  appointment: boolean
  bottle: boolean
  mealTime: string
  waterTime: string
  quietStart: string
  quietEnd: string
}

export type HealthStoreLink = {
  connected: boolean
  kind: 'apple' | 'health-connect' | null
}

export type ChatMessage = {
  id: string
  role: 'user' | 'assistant'
  text: string
}

export type NutriState = {
  displayName: string
  heightCm: number
  goals: Goals
  meals: MealLog[]
  weights: WeightEntry[]
  activityByDay: Record<string, DayActivity>
  streakDays: string[]
  unitWeight: 'kg' | 'lb'
  familySize: number
  conditions: string
  avoidFoods: string
  pantryWeeks: Record<string, PantryWeek>
  mealPlan: MealPlan | null
  grocery: GroceryItem[]
  vitals: VitalEntry[]
  medications: Medication[]
  appointments: Appointment[]
  files: MedicalFile[]
  reminders: ReminderPrefs
  healthStore: HealthStoreLink
  chat: ChatMessage[]
}
