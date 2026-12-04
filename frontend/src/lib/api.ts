/**
 * Frontend API client for NutriMed backend.
 * OpenAI keys never leave the server — do not add VITE_OPENAI_* vars.
 */

export const API_BASE = import.meta.env.DEV
  ? (import.meta.env.VITE_API_URL || '/api')
  : '/api'

export type AiMealEstimate = {
  name: string
  calories: number
  protein: number
  carbs: number
  fat: number
  fibre: number
  sugar?: number
  sodium_mg?: number
  ingredients: string
  confidence: 'low' | 'medium' | 'high'
  uncertainty: string
  summary: string
  nutrition_score: number
  alternatives: string[]
  condition_notes: string
  needs_clarification: boolean
  clarifying_question: string
  estimated: boolean
}

export type ChatHistoryItem = { role: 'user' | 'assistant'; content: string }

export type ChatContext = {
  caloriesToday?: number
  proteinToday?: number
  waterMl?: number
  goals?: Record<string, number>
  conditions?: string
  avoidFoods?: string
  latestWeightKg?: number | null
  shareHealthInsights?: boolean
}

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function readError(res: Response): Promise<string> {
  try {
    const data = await res.json()
    if (typeof data?.detail === 'string') return data.detail
    if (Array.isArray(data?.detail)) {
      return data.detail.map((d: { msg?: string }) => d.msg || JSON.stringify(d)).join('; ')
    }
    if (typeof data?.message === 'string') return data.message
  } catch {
    /* ignore */
  }
  return res.statusText || 'Request failed'
}

export async function getAiHealth(): Promise<{
  configured: boolean
  chat_model: string
  vision_model: string
}> {
  const res = await fetch(`${API_BASE}/health/ai`, { credentials: 'include' })
  if (!res.ok) throw new ApiError(await readError(res), res.status)
  return res.json()
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, b64] = dataUrl.split(',')
  const mime = header.match(/:(.*?);/)?.[1] || 'image/jpeg'
  const binary = atob(b64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return new Blob([bytes], { type: mime.startsWith('image/') ? mime : 'image/jpeg' })
}

export async function analyzeMealImage(input: {
  image: Blob | string
  currentConditions?: string
  concernedConditions?: string
  userDescription?: string
  signal?: AbortSignal
}): Promise<{ meal: AiMealEstimate; model?: string }> {
  let blob = typeof input.image === 'string' ? dataUrlToBlob(input.image) : input.image
  // Backend only accepts png/jpeg/gif/webp — always send a jpeg-named part for gallery picks
  const type = (blob.type || '').toLowerCase()
  if (
    !type ||
    type === 'application/octet-stream' ||
    type.includes('heic') ||
    type.includes('heif') ||
    !['image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(type)
  ) {
    blob = new Blob([await blob.arrayBuffer()], { type: 'image/jpeg' })
  } else if (type !== 'image/jpeg') {
    // Keep png/webp/gif as-is but still name as meal.jpg when jpeg preferred — ok for png/webp
  }
  const fd = new FormData()
  const filename =
    type.includes('png') ? 'meal.png' : type.includes('webp') ? 'meal.webp' : type.includes('gif') ? 'meal.gif' : 'meal.jpg'
  fd.append('file', blob, filename)
  fd.append(
    'current_conditions',
    (input.currentConditions || '').trim() || 'No current medical conditions',
  )
  fd.append(
    'concerned_conditions',
    (input.concernedConditions || '').trim() || 'None specified',
  )
  if (input.userDescription?.trim()) {
    fd.append('user_description', input.userDescription.trim().slice(0, 2000))
  }

  const res = await fetch(`${API_BASE}/analyze/meal`, {
    method: 'POST',
    body: fd,
    credentials: 'include',
    signal: input.signal,
  })
  if (!res.ok) throw new ApiError(await readError(res), res.status)
  const data = await res.json()
  if (!data?.meal || typeof data.meal !== 'object') {
    throw new ApiError('Invalid meal analysis response.', 502)
  }
  return data
}

export async function sendAssistantChat(input: {
  message: string
  history?: ChatHistoryItem[]
  context?: ChatContext
  signal?: AbortSignal
}): Promise<{ reply: string; model?: string }> {
  const res = await fetch(`${API_BASE}/chat`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    signal: input.signal,
    body: JSON.stringify({
      message: input.message,
      history: input.history || [],
      context: input.context || {},
    }),
  })
  if (!res.ok) throw new ApiError(await readError(res), res.status)
  const data = await res.json()
  if (typeof data?.reply !== 'string' || !data.reply.trim()) {
    throw new ApiError('Invalid chat response.', 502)
  }
  return data
}

export async function requestMealPlan(input: {
  goals: Record<string, number>
  conditions?: string
  avoid?: string
  signal?: AbortSignal
}): Promise<{
  plan: {
    id: string
    conditions: string
    avoid: string
    meals: Array<{
      id: string
      slot: 'breakfast' | 'lunch' | 'dinner' | 'snack'
      name: string
      calories: number
      protein: number
      carbs: number
      fat: number
      fibre: number
      note?: string
      ingredients: { name: string; aisle: string }[]
    }>
  }
}> {
  const res = await fetch(`${API_BASE}/meal-plan`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    signal: input.signal,
    body: JSON.stringify({
      goals: input.goals,
      conditions: input.conditions || '',
      avoid: input.avoid || '',
    }),
  })
  if (!res.ok) throw new ApiError(await readError(res), res.status)
  const data = await res.json()
  if (!data?.plan?.meals?.length) throw new ApiError('Invalid meal plan response.', 502)
  return data
}
