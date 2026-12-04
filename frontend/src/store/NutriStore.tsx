import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { replyTo } from '../lib/assistant'
import { requestMealPlan, sendAssistantChat } from '../lib/api'
import { newId } from '../lib/id'
import { addDays, toDateKey, weekStartKey } from '../lib/dates'
import { buildMealPlan } from '../lib/mealPlan'
import { emptyWeek, oilMlForMeal, pantryMath } from '../lib/pantry'
import type {
  Appointment,
  ChatMessage,
  CookingMethod,
  DayActivity,
  Goals,
  GroceryItem,
  HealthStoreLink,
  MealLog,
  MealPlan,
  MedicalFile,
  Medication,
  NutriState,
  PantryFat,
  PantryWeek,
  ReminderPrefs,
  VitalEntry,
  WeightEntry,
} from '../lib/types'

const STORAGE_KEY = 'nutrimed_phase1_v1'

function clipPhoto(photo?: string) {
  if (photo && photo.startsWith('data:') && photo.length > 180_000) return undefined
  return photo
}

const defaultGoals: Goals = {
  calories: 2000,
  protein: 120,
  carbs: 220,
  fat: 65,
  fibre: 30,
  waterMl: 2500,
  activeMinutes: 30,
}

const defaultReminders: ReminderPrefs = {
  meal: true,
  water: true,
  medication: true,
  appointment: true,
  bottle: true,
  mealTime: '13:00',
  waterTime: '15:00',
  quietStart: '22:00',
  quietEnd: '07:00',
}

function emptyActivity(dateKey: string): DayActivity {
  return { dateKey, waterMl: 0, activeMinutes: 0, logged: false }
}

function freshState(displayName: string): NutriState {
  return {
    displayName: displayName || 'Friend',
    heightCm: 170,
    goals: defaultGoals,
    meals: [],
    weights: [],
    activityByDay: {},
    streakDays: [],
    unitWeight: 'kg',
    familySize: 4,
    conditions: '',
    avoidFoods: '',
    pantryWeeks: {},
    mealPlan: null,
    grocery: [],
    vitals: [],
    medications: [],
    appointments: [],
    files: [],
    reminders: defaultReminders,
    healthStore: { connected: false, kind: null },
    chat: [],
  }
}

function loadState(displayName: string): NutriState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<NutriState>
      const base = freshState(parsed.displayName || displayName || 'Friend')
      return {
        ...base,
        ...parsed,
        goals: { ...defaultGoals, ...parsed.goals },
        displayName: parsed.displayName || displayName || base.displayName,
        pantryWeeks: parsed.pantryWeeks || {},
        grocery: parsed.grocery || [],
        mealPlan: parsed.mealPlan || null,
        familySize: parsed.familySize || 4,
        conditions: parsed.conditions || '',
        avoidFoods: parsed.avoidFoods || '',
        vitals: parsed.vitals || [],
        medications: parsed.medications || [],
        appointments: parsed.appointments || [],
        files: parsed.files || [],
        reminders: { ...defaultReminders, ...parsed.reminders },
        healthStore: parsed.healthStore || { connected: false, kind: null },
        chat: parsed.chat || [],
      }
    }
  } catch {
    /* ignore */
  }
  return freshState(displayName)
}

type NutriStoreValue = {
  state: NutriState
  selectedDate: string
  setSelectedDate: (key: string) => void
  setDisplayName: (name: string) => void
  addMeal: (meal: Omit<MealLog, 'id'>) => void
  updateMeal: (id: string, patch: Partial<MealLog>) => void
  deleteMeal: (id: string) => void
  addWater: (ml: number, dateKey?: string) => void
  setActiveMinutes: (minutes: number, dateKey?: string) => void
  logWeight: (kg: number, dateKey?: string) => void
  setHeightCm: (cm: number) => void
  setUnitWeight: (u: 'kg' | 'lb') => void
  markDayLogged: (dateKey: string) => void
  mealsForDay: (dateKey: string) => MealLog[]
  activityForDay: (dateKey: string) => DayActivity
  totalsForDay: (dateKey: string) => {
    calories: number
    protein: number
    carbs: number
    fat: number
    fibre: number
  }
  currentStreak: number
  latestWeight: WeightEntry | null
  weekFor: (dateKey?: string) => PantryWeek
  saveBottle: (input: {
    dateKey?: string
    end: boolean
    percent: number | null
    photo?: string
    manualUsedMl: number | null
    bottleMl: number
    familySize: number
    guests: boolean
    mealsOut: boolean
  }) => void
  addPantryPurchase: (ml: number, dateKey?: string) => void
  setProfile: (patch: { conditions?: string; avoidFoods?: string; familySize?: number }) => void
  generatePlan: (conditions?: string, avoid?: string) => Promise<MealPlan>
  toggleGrocery: (id: string) => void
  addGrocery: (item: Omit<GroceryItem, 'id' | 'checked'>) => void
  removeGrocery: (id: string) => void
  loggedOilForWeek: (weekStart: string) => number
  setGoals: (patch: Partial<Goals>) => void
  addVital: (entry: Omit<VitalEntry, 'id'>) => void
  deleteVital: (id: string) => void
  addMedication: (med: Omit<Medication, 'id' | 'takenDates' | 'skippedDates'>) => void
  markMedication: (id: string, dateKey: string, status: 'taken' | 'skipped') => void
  deleteMedication: (id: string) => void
  addAppointment: (appt: Omit<Appointment, 'id'>) => void
  deleteAppointment: (id: string) => void
  addFile: (file: Omit<MedicalFile, 'id'>) => void
  deleteFile: (id: string) => void
  setReminders: (patch: Partial<ReminderPrefs>) => void
  connectHealthStore: (kind: HealthStoreLink['kind']) => void
  importHealth: (input: { dateKey: string; steps?: number; bpm?: number; sleepHours?: number }) => void
  sendChat: (text: string) => Promise<void>
  clearChat: () => void
  resetAll: () => void
}

const NutriStoreContext = createContext<NutriStoreValue | null>(null)

export function NutriStoreProvider({
  children,
  displayName,
}: {
  children: ReactNode
  displayName: string
}) {
  const [state, setState] = useState<NutriState>(() => loadState(displayName))
  const [selectedDate, setSelectedDate] = useState(toDateKey())
  const saveGaveUp = useRef(false)

  useEffect(() => {
    if (displayName && displayName !== 'Friend') {
      setState((s) => ({ ...s, displayName }))
    }
  }, [displayName])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
      saveGaveUp.current = false
    } catch {
      if (saveGaveUp.current) return
      saveGaveUp.current = true
      setState((s) => ({
        ...s,
        meals: s.meals.map((m) => ({ ...m, preview: clipPhoto(m.preview) })),
        pantryWeeks: Object.fromEntries(
          Object.entries(s.pantryWeeks).map(([key, week]) => [
            key,
            { ...week, startPhoto: clipPhoto(week.startPhoto), endPhoto: clipPhoto(week.endPhoto) },
          ]),
        ),
      }))
    }
  }, [state])

  const setDisplayName = useCallback((name: string) => {
    setState((s) => ({ ...s, displayName: name }))
  }, [])

  const markDayLogged = useCallback((dateKey: string) => {
    setState((s) => {
      const streakDays = s.streakDays.includes(dateKey) ? s.streakDays : [...s.streakDays, dateKey].sort()
      const prev = s.activityByDay[dateKey] || emptyActivity(dateKey)
      return {
        ...s,
        streakDays,
        activityByDay: { ...s.activityByDay, [dateKey]: { ...prev, logged: true } },
      }
    })
  }, [])

  const addMeal = useCallback(
    (meal: Omit<MealLog, 'id'>) => {
      const id = newId()
      setState((s) => ({ ...s, meals: [{ ...meal, id }, ...s.meals] }))
      markDayLogged(meal.dateKey)
    },
    [markDayLogged],
  )

  const updateMeal = useCallback((id: string, patch: Partial<MealLog>) => {
    setState((s) => ({
      ...s,
      meals: s.meals.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    }))
  }, [])

  const deleteMeal = useCallback((id: string) => {
    setState((s) => ({ ...s, meals: s.meals.filter((m) => m.id !== id) }))
  }, [])

  const addWater = useCallback(
    (ml: number, dateKey = selectedDate) => {
      setState((s) => {
        const prev = s.activityByDay[dateKey] || emptyActivity(dateKey)
        return {
          ...s,
          activityByDay: {
            ...s.activityByDay,
            [dateKey]: { ...prev, waterMl: Math.max(0, prev.waterMl + ml) },
          },
        }
      })
    },
    [selectedDate],
  )

  const setActiveMinutes = useCallback(
    (minutes: number, dateKey = selectedDate) => {
      setState((s) => {
        const prev = s.activityByDay[dateKey] || emptyActivity(dateKey)
        return {
          ...s,
          activityByDay: {
            ...s.activityByDay,
            [dateKey]: { ...prev, activeMinutes: Math.max(0, minutes) },
          },
        }
      })
    },
    [selectedDate],
  )

  const logWeight = useCallback(
    (kg: number, dateKey = selectedDate) => {
      setState((s) => {
        const entry: WeightEntry = { id: newId(), dateKey, kg }
        return { ...s, weights: [entry, ...s.weights.filter((w) => w.dateKey !== dateKey)] }
      })
    },
    [selectedDate],
  )

  const setHeightCm = useCallback((cm: number) => {
    setState((s) => ({ ...s, heightCm: cm }))
  }, [])

  const setUnitWeight = useCallback((u: 'kg' | 'lb') => {
    setState((s) => ({ ...s, unitWeight: u }))
  }, [])

  const mealsForDay = useCallback(
    (dateKey: string) => state.meals.filter((m) => m.dateKey === dateKey),
    [state.meals],
  )

  const activityForDay = useCallback(
    (dateKey: string) => state.activityByDay[dateKey] || emptyActivity(dateKey),
    [state.activityByDay],
  )

  const totalsForDay = useCallback(
    (dateKey: string) => {
      return state.meals
        .filter((m) => m.dateKey === dateKey)
        .reduce(
          (acc, m) => ({
            calories: acc.calories + m.calories,
            protein: acc.protein + m.protein,
            carbs: acc.carbs + m.carbs,
            fat: acc.fat + m.fat,
            fibre: acc.fibre + m.fibre,
          }),
          { calories: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 },
        )
    },
    [state.meals],
  )

  const currentStreak = useMemo(() => {
    let streak = 0
    let cursor = toDateKey()
    const set = new Set(state.streakDays)
    while (set.has(cursor)) {
      streak += 1
      const d = new Date(cursor + 'T12:00:00')
      d.setDate(d.getDate() - 1)
      cursor = toDateKey(d)
    }
    return streak
  }, [state.streakDays])

  const latestWeight = useMemo(() => {
    if (!state.weights.length) return null
    return [...state.weights].sort((a, b) => b.dateKey.localeCompare(a.dateKey))[0]
  }, [state.weights])

  const weekFor = useCallback(
    (dateKey = selectedDate) => {
      const start = weekStartKey(dateKey)
      return state.pantryWeeks[start] || emptyWeek(start, state.familySize)
    },
    [selectedDate, state.familySize, state.pantryWeeks],
  )

  const loggedOilForWeek = useCallback(
    (weekStart: string) => {
      const end = addDays(weekStart, 6)
      return state.meals
        .filter((m) => m.dateKey >= weekStart && m.dateKey <= end && m.source !== 'Pantry')
        .reduce((sum, m) => sum + oilMlForMeal(m), 0)
    },
    [state.meals],
  )

  const saveBottle = useCallback(
    (input: {
      dateKey?: string
      end: boolean
      percent: number | null
      photo?: string
      manualUsedMl: number | null
      bottleMl: number
      familySize: number
      guests: boolean
      mealsOut: boolean
    }) => {
      const dateKey = input.dateKey || selectedDate
      const start = weekStartKey(dateKey)
      setState((s) => {
        const prev = s.pantryWeeks[start] || emptyWeek(start, input.familySize)
        const next: PantryWeek = {
          ...prev,
          bottleMl: input.bottleMl,
          familySize: input.familySize,
          guests: input.guests,
          mealsOut: input.mealsOut,
          manualUsedMl: input.manualUsedMl,
        }
        if (input.end) {
          next.endPercent = input.percent
          next.endPhoto = input.photo || prev.endPhoto
        } else {
          next.startPercent = input.percent
          next.startPhoto = input.photo || prev.startPhoto
        }

        let meals = s.meals
        const logged = meals
          .filter((m) => m.dateKey >= start && m.dateKey <= addDays(start, 6) && m.source !== 'Pantry')
          .reduce((sum, m) => sum + oilMlForMeal(m), 0)
        const math = pantryMath(next, logged)
        if (math.ready && math.addMl && math.addMl >= 0.5 && !next.correctionApplied) {
          const monday = addDays(start, 7)
          meals = [
            {
              id: newId(),
              dateKey: monday,
              name: 'Pantry oil correction',
              calories: math.addKcal || 0,
              protein: 0,
              carbs: 0,
              fat: Math.round((math.addMl || 0) * 0.92 * 10) / 10,
              fibre: 0,
              time: 'Morning',
              servings: 1,
              cookingMethod: 'as-is' as CookingMethod,
              source: 'Pantry' as const,
              oilMl: Math.round((math.addMl || 0) * 10) / 10,
              ingredients: 'Upper estimate from the weekly bottle gap. Not a lab reading.',
            },
            ...meals.filter((m) => !(m.source === 'Pantry' && m.dateKey === monday)),
          ]
          next.correctionApplied = true
        }

        return {
          ...s,
          familySize: input.familySize,
          meals,
          pantryWeeks: { ...s.pantryWeeks, [start]: next },
        }
      })
    },
    [selectedDate],
  )

  const addPantryPurchase = useCallback(
    (ml: number, dateKey = selectedDate) => {
      const start = weekStartKey(dateKey)
      setState((s) => {
        const prev = s.pantryWeeks[start] || emptyWeek(start, s.familySize)
        return {
          ...s,
          pantryWeeks: {
            ...s.pantryWeeks,
            [start]: { ...prev, purchasesMl: Math.max(0, prev.purchasesMl + ml) },
          },
        }
      })
    },
    [selectedDate],
  )

  const setProfile = useCallback((patch: { conditions?: string; avoidFoods?: string; familySize?: number }) => {
    setState((s) => ({ ...s, ...patch }))
  }, [])

  const applyPlan = useCallback((plan: MealPlan, conditions?: string, avoid?: string) => {
    const grocery: GroceryItem[] = []
    const seen = new Set<string>()
    for (const meal of plan.meals) {
      for (const item of meal.ingredients) {
        const key = item.name.toLowerCase()
        if (seen.has(key)) continue
        seen.add(key)
        grocery.push({
          id: newId(),
          name: item.name,
          aisle: item.aisle,
          checked: false,
          pantryFat: item.pantryFat,
          ml: item.ml,
        })
      }
    }
    setState((s) => ({
      ...s,
      conditions: conditions ?? s.conditions,
      avoidFoods: avoid ?? s.avoidFoods,
      mealPlan: plan,
      grocery,
    }))
    return plan
  }, [])

  const generatePlan = useCallback(
    async (conditions?: string, avoid?: string) => {
      const nextConditions = conditions ?? state.conditions
      const nextAvoid = avoid ?? state.avoidFoods
      try {
        const { plan } = await requestMealPlan({
          goals: {
            calories: state.goals.calories,
            protein: state.goals.protein,
            carbs: state.goals.carbs,
            fat: state.goals.fat,
            fibre: state.goals.fibre,
          },
          conditions: nextConditions,
          avoid: nextAvoid,
        })
        const mapped: MealPlan = {
          id: plan.id || newId(),
          conditions: plan.conditions || nextConditions,
          avoid: plan.avoid || nextAvoid,
          meals: plan.meals.map((m) => ({
            ...m,
            id: m.id || newId(),
            ingredients: (m.ingredients || []).map((ing) => ({
              name: ing.name,
              aisle: ing.aisle || 'Other',
            })),
          })),
        }
        return applyPlan(mapped, nextConditions, nextAvoid)
      } catch {
        const plan = buildMealPlan(state.goals, nextConditions, nextAvoid)
        return applyPlan(plan, nextConditions, nextAvoid)
      }
    },
    [state.avoidFoods, state.conditions, state.goals, applyPlan],
  )

  const toggleGrocery = useCallback((id: string) => {
    setState((s) => {
      const item = s.grocery.find((g) => g.id === id)
      if (!item) return s
      const checked = !item.checked
      let pantryWeeks = s.pantryWeeks
      if (item.pantryFat && item.ml) {
        const start = weekStartKey(toDateKey())
        const prev = pantryWeeks[start] || emptyWeek(start, s.familySize)
        const delta = checked ? item.ml : -item.ml
        pantryWeeks = {
          ...pantryWeeks,
          [start]: { ...prev, purchasesMl: Math.max(0, prev.purchasesMl + delta) },
        }
      }
      return {
        ...s,
        pantryWeeks,
        grocery: s.grocery.map((g) => (g.id === id ? { ...g, checked } : g)),
      }
    })
  }, [])

  const addGrocery = useCallback((item: Omit<GroceryItem, 'id' | 'checked'>) => {
    setState((s) => ({
      ...s,
      grocery: [{ ...item, id: newId(), checked: false }, ...s.grocery],
    }))
  }, [])

  const removeGrocery = useCallback((id: string) => {
    setState((s) => ({ ...s, grocery: s.grocery.filter((g) => g.id !== id) }))
  }, [])

  const setGoals = useCallback((patch: Partial<Goals>) => {
    setState((s) => ({ ...s, goals: { ...s.goals, ...patch } }))
  }, [])

  const addVital = useCallback((entry: Omit<VitalEntry, 'id'>) => {
    setState((s) => ({ ...s, vitals: [{ ...entry, id: newId() }, ...s.vitals] }))
  }, [])

  const deleteVital = useCallback((id: string) => {
    setState((s) => ({ ...s, vitals: s.vitals.filter((v) => v.id !== id) }))
  }, [])

  const addMedication = useCallback((med: Omit<Medication, 'id' | 'takenDates' | 'skippedDates'>) => {
    setState((s) => ({
      ...s,
      medications: [{ ...med, id: newId(), takenDates: [], skippedDates: [] }, ...s.medications],
    }))
  }, [])

  const markMedication = useCallback((id: string, dateKey: string, status: 'taken' | 'skipped') => {
    setState((s) => ({
      ...s,
      medications: s.medications.map((m) => {
        if (m.id !== id) return m
        const takenDates = m.takenDates.filter((d) => d !== dateKey)
        const skippedDates = m.skippedDates.filter((d) => d !== dateKey)
        return status === 'taken'
          ? { ...m, takenDates: [...takenDates, dateKey], skippedDates }
          : { ...m, skippedDates: [...skippedDates, dateKey], takenDates }
      }),
    }))
  }, [])

  const deleteMedication = useCallback((id: string) => {
    setState((s) => ({ ...s, medications: s.medications.filter((m) => m.id !== id) }))
  }, [])

  const addAppointment = useCallback((appt: Omit<Appointment, 'id'>) => {
    setState((s) => ({ ...s, appointments: [{ ...appt, id: newId() }, ...s.appointments] }))
  }, [])

  const deleteAppointment = useCallback((id: string) => {
    setState((s) => ({ ...s, appointments: s.appointments.filter((a) => a.id !== id) }))
  }, [])

  const addFile = useCallback((file: Omit<MedicalFile, 'id'>) => {
    setState((s) => ({ ...s, files: [{ ...file, id: newId() }, ...s.files] }))
  }, [])

  const deleteFile = useCallback((id: string) => {
    setState((s) => ({ ...s, files: s.files.filter((f) => f.id !== id) }))
  }, [])

  const setReminders = useCallback((patch: Partial<ReminderPrefs>) => {
    setState((s) => ({ ...s, reminders: { ...s.reminders, ...patch } }))
  }, [])

  const connectHealthStore = useCallback((kind: HealthStoreLink['kind']) => {
    setState((s) => ({ ...s, healthStore: { connected: Boolean(kind), kind } }))
  }, [])

  const importHealth = useCallback((input: { dateKey: string; steps?: number; bpm?: number; sleepHours?: number }) => {
    setState((s) => {
      const vitals = [...s.vitals]
      const time = 'Imported'
      if (input.bpm) {
        vitals.unshift({ id: newId(), kind: 'heart', dateKey: input.dateKey, time, source: 'health-store', bpm: input.bpm })
      }
      if (input.sleepHours) {
        vitals.unshift({
          id: newId(),
          kind: 'sleep',
          dateKey: input.dateKey,
          time,
          source: 'health-store',
          sleepHours: input.sleepHours,
        })
      }
      const prev = s.activityByDay[input.dateKey] || emptyActivity(input.dateKey)
      return {
        ...s,
        vitals,
        activityByDay:
          input.steps != null
            ? { ...s.activityByDay, [input.dateKey]: { ...prev, steps: input.steps } }
            : s.activityByDay,
      }
    })
  }, [])

  const sendChat = useCallback(async (text: string) => {
    const trimmed = text.trim()
    if (!trimmed) return

    const prior = state
    const history = prior.chat.slice(-8).map((m) => ({ role: m.role, content: m.text }))
    const user: ChatMessage = { id: newId(), role: 'user', text: trimmed }
    setState((s) => ({ ...s, chat: [...s.chat, user] }))

    const meals = prior.meals.filter((m) => m.dateKey === selectedDate)
    const caloriesToday = meals.reduce((sum, m) => sum + m.calories, 0)
    const proteinToday = meals.reduce((sum, m) => sum + m.protein, 0)
    const waterMl = prior.activityByDay[selectedDate]?.waterMl ?? 0
    const latestWeight = [...prior.weights].sort((a, b) => b.dateKey.localeCompare(a.dateKey))[0]

    try {
      const { reply } = await sendAssistantChat({
        message: trimmed,
        history,
        context: {
          caloriesToday,
          proteinToday,
          waterMl,
          goals: {
            calories: prior.goals.calories,
            protein: prior.goals.protein,
            carbs: prior.goals.carbs,
            fat: prior.goals.fat,
            fibre: prior.goals.fibre,
            waterMl: prior.goals.waterMl,
          },
          conditions: prior.conditions,
          avoidFoods: prior.avoidFoods,
          latestWeightKg: latestWeight?.kg ?? null,
          shareHealthInsights: true,
        },
      })
      const assistant: ChatMessage = { id: newId(), role: 'assistant', text: reply }
      setState((s) => ({ ...s, chat: [...s.chat, assistant] }))
    } catch (err) {
      const fallback = replyTo(trimmed, prior, selectedDate)
      const detail =
        err instanceof Error && err.message
          ? `${fallback}\n\n(AI unavailable: ${err.message}. Showing on-device guidance.)`
          : `${fallback}\n\n(AI unavailable. Showing on-device guidance.)`
      const assistant: ChatMessage = { id: newId(), role: 'assistant', text: detail }
      setState((s) => ({ ...s, chat: [...s.chat, assistant] }))
    }
  }, [selectedDate, state])

  const clearChat = useCallback(() => {
    setState((s) => ({ ...s, chat: [] }))
  }, [])

  const resetAll = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY)
    setState(freshState('Friend'))
  }, [])

  const value: NutriStoreValue = {
    state,
    selectedDate,
    setSelectedDate,
    setDisplayName,
    addMeal,
    updateMeal,
    deleteMeal,
    addWater,
    setActiveMinutes,
    logWeight,
    setHeightCm,
    setUnitWeight,
    markDayLogged,
    mealsForDay,
    activityForDay,
    totalsForDay,
    currentStreak,
    latestWeight,
    weekFor,
    saveBottle,
    addPantryPurchase,
    setProfile,
    generatePlan,
    toggleGrocery,
    addGrocery,
    removeGrocery,
    loggedOilForWeek,
    setGoals,
    addVital,
    deleteVital,
    addMedication,
    markMedication,
    deleteMedication,
    addAppointment,
    deleteAppointment,
    addFile,
    deleteFile,
    setReminders,
    connectHealthStore,
    importHealth,
    sendChat,
    clearChat,
    resetAll,
  }

  return <NutriStoreContext.Provider value={value}>{children}</NutriStoreContext.Provider>
}

export function useNutri() {
  const ctx = useContext(NutriStoreContext)
  if (!ctx) throw new Error('useNutri must be used within NutriStoreProvider')
  return ctx
}

export type { CookingMethod, PantryFat }
