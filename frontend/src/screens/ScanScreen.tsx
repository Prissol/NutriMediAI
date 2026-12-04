import { useEffect, useRef, useState } from 'react'
import { ApiError, analyzeMealImage, type AiMealEstimate } from '../lib/api'
import { formatTime, toDateKey } from '../lib/dates'
import { cloneGalleryBlob, dataUrlToJpegBlob, shrinkPhoto } from '../lib/image'
import { photos } from '../lib/photos'
import type { CookingMethod, ScanMode } from '../lib/types'
import { useNutri } from '../store/NutriStore'

type DraftMeal = {
  name: string
  calories: number
  protein: number
  carbs: number
  fat: number
  fibre: number
  servings: number
  cookingMethod: CookingMethod
  ingredients: string
  source: 'Estimate' | 'Barcode' | 'Label' | 'Manual' | 'AI'
  preview?: string
  time: string
  aiMeta?: {
    confidence: AiMealEstimate['confidence']
    uncertainty: string
    summary: string
    nutritionScore: number
    alternatives: string[]
    clarifyingQuestion: string
    offlineFallback?: boolean
    error?: string
  }
}

const modes: { id: ScanMode; label: string; tint?: string }[] = [
  { id: 'food', label: 'Scan food' },
  { id: 'barcode', label: 'Bar Code' },
  { id: 'label', label: 'Food Label' },
  { id: 'photo', label: 'Photo', tint: 'lavender' },
  { id: 'bottle', label: 'Bottle' },
]

function ModeIcon({ id, active }: { id: ScanMode; active: boolean }) {
  const stroke = active ? '#2E1064' : '#FFFFFF'
  const common = { width: 28, height: 28, viewBox: '0 0 24 24', fill: 'none', stroke, strokeWidth: 1.7 } as const
  if (id === 'food') {
    return (
      <svg {...common}>
        <rect x="4" y="4" width="16" height="16" rx="3" />
        <circle cx="12" cy="12" r="3.2" />
        <path d="M12 4v2.5M12 17.5V20M4 12h2.5M17.5 12H20" strokeLinecap="round" />
      </svg>
    )
  }
  if (id === 'barcode') {
    return (
      <svg {...common}>
        <path d="M4 7v10M7 6v12M10 7v10M12.5 6v12M15 7v10M18 6v12M20 7v10" strokeLinecap="round" />
      </svg>
    )
  }
  if (id === 'label') {
    return (
      <svg {...common}>
        <path d="M3 12l9-9 9 9-9 9-9-9z" strokeLinejoin="round" />
        <circle cx="9.5" cy="9.5" r="1.4" fill={stroke} stroke="none" />
      </svg>
    )
  }
  if (id === 'photo') {
    return (
      <svg {...common}>
        <rect x="3" y="6" width="18" height="13" rx="2.5" />
        <circle cx="12" cy="12.5" r="3" />
        <path d="M8 6l1.2-2h5.6L16 6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )
  }
  return (
    <svg {...common}>
      <path d="M8 20c0-4 2-7 4-9 2 2 4 5 4 9" strokeLinecap="round" />
      <path d="M9 8c1.5-2 2.5-3.5 3-5 .5 1.5 1.5 3 3 5" strokeLinecap="round" />
      <path d="M8 20h8" strokeLinecap="round" />
    </svg>
  )
}

function estimateFromMode(mode: ScanMode, preview?: string): DraftMeal {
  if (mode === 'bottle') {
    return {
      name: 'Pantry oil bottle',
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
      fibre: 0,
      servings: 1,
      cookingMethod: 'as-is',
      ingredients: 'Weekly bottle level capture (estimate only)',
      source: 'Estimate',
      preview,
      time: formatTime(),
    }
  }
  // Offline / error fallback only — never presented as verified lab values
  return {
    name: mode === 'barcode' || mode === 'label' ? 'Packaged food' : 'Scanned meal',
    calories: 420,
    protein: 24,
    carbs: 38,
    fat: 16,
    fibre: 5,
    servings: 1,
    cookingMethod: 'as-is',
    ingredients: 'Offline placeholder — edit before logging.',
    source: mode === 'barcode' ? 'Barcode' : mode === 'label' ? 'Label' : 'Estimate',
    preview,
    time: formatTime(),
    aiMeta: {
      confidence: 'low',
      uncertainty: 'AI analysis was unavailable. Values are a temporary placeholder.',
      summary: '',
      nutritionScore: 0,
      alternatives: [],
      clarifyingQuestion: '',
      offlineFallback: true,
    },
  }
}

function draftFromAi(meal: AiMealEstimate, mode: ScanMode, preview?: string): DraftMeal {
  const source: DraftMeal['source'] =
    mode === 'barcode' ? 'Barcode' : mode === 'label' ? 'Label' : 'AI'
  return {
    name: meal.name || 'Scanned meal',
    calories: Math.max(0, Math.round(Number(meal.calories) || 0)),
    protein: Math.max(0, Number(meal.protein) || 0),
    carbs: Math.max(0, Number(meal.carbs) || 0),
    fat: Math.max(0, Number(meal.fat) || 0),
    fibre: Math.max(0, Number(meal.fibre) || 0),
    servings: 1,
    cookingMethod: 'as-is',
    ingredients: [meal.ingredients, meal.summary].filter(Boolean).join(' · '),
    source,
    preview,
    time: formatTime(),
    aiMeta: {
      confidence: meal.confidence,
      uncertainty: meal.uncertainty,
      summary: meal.summary,
      nutritionScore: meal.nutrition_score,
      alternatives: meal.alternatives || [],
      clarifyingQuestion: meal.needs_clarification ? meal.clarifying_question : '',
    },
  }
}

export function ScanScreen({
  onClose,
  onAdded,
  initialMode = 'food',
}: {
  onClose: () => void
  onAdded: () => void
  initialMode?: ScanMode
}) {
  const { addMeal, weekFor, saveBottle, setSelectedDate, state } = useNutri()
  const openWeek = weekFor()
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const cameraGen = useRef(0)
  const analyzeAbort = useRef<AbortController | null>(null)
  const analyzeBusy = useRef(false)
  const galleryRef = useRef<HTMLInputElement>(null)
  const shutterFileRef = useRef<HTMLInputElement>(null)
  const galleryModeRef = useRef<ScanMode>(initialMode)
  const pickGen = useRef(0)
  const [mode, setMode] = useState<ScanMode>(initialMode)
  const [asEnd, setAsEnd] = useState(openWeek.startPercent != null)
  const [percent, setPercent] = useState(openWeek.startPercent != null ? 70 : 100)
  const [unclear, setUnclear] = useState(false)
  const [manualMl, setManualMl] = useState('')
  const [bottleMl, setBottleMl] = useState(openWeek.bottleMl)
  const [family, setFamily] = useState(openWeek.familySize)
  const [guests, setGuests] = useState(openWeek.guests)
  const [mealsOut, setMealsOut] = useState(openWeek.mealsOut)
  const [flash, setFlash] = useState(false)
  const [help, setHelp] = useState(false)
  const [draft, setDraft] = useState<DraftMeal | null>(null)
  const [cameraError, setCameraError] = useState<'denied' | 'fallback' | null>(null)
  const [live, setLive] = useState(false)
  const [reading, setReading] = useState(false)
  const [readingLabel, setReadingLabel] = useState('Reading photo…')

  const stopStream = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
  }

  const startCamera = async () => {
    const gen = ++cameraGen.current
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setLive(false)
      setCameraError('fallback')
      return false
    }
    const attempts: MediaStreamConstraints[] = [
      { audio: false, video: { facingMode: { ideal: 'environment' } } },
      { audio: false, video: { facingMode: 'user' } },
      { audio: false, video: true },
    ]
    let denied = false
    for (const constraints of attempts) {
      try {
        const s = await navigator.mediaDevices.getUserMedia(constraints)
        if (gen !== cameraGen.current) {
          s.getTracks().forEach((t) => t.stop())
          return false
        }
        stopStream()
        streamRef.current = s
        setLive(true)
        setCameraError(null)
        const video = videoRef.current
        if (video) {
          video.muted = true
          video.srcObject = s
          await video.play().catch(() => undefined)
        }
        return true
      } catch (err) {
        const name = err instanceof DOMException ? err.name : ''
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') denied = true
      }
    }
    if (gen !== cameraGen.current) return false
    stopStream()
    setLive(false)
    setCameraError(denied ? 'denied' : 'fallback')
    return false
  }

  useEffect(() => {
    void startCamera()
    return () => {
      cameraGen.current += 1
      stopStream()
      analyzeAbort.current?.abort()
    }
    // Camera starts once when Scan opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const video = videoRef.current
    const s = streamRef.current
    if (!video || !s) return
    video.muted = true
    video.srcObject = s
    video.play().catch(() => undefined)
  }, [live])

  useEffect(() => {
    const track = streamRef.current?.getVideoTracks()?.[0]
    if (!track) return
    const caps = track.getCapabilities?.() as { torch?: boolean } | undefined
    if (!caps?.torch) return
    void track.applyConstraints({ advanced: [{ torch: flash } as MediaTrackConstraintSet] }).catch(() => undefined)
  }, [flash])

  const finishReading = (controller: AbortController) => {
    if (analyzeAbort.current === controller) {
      analyzeBusy.current = false
      setReading(false)
      setReadingLabel('Reading photo…')
    }
  }

  const runFoodAnalysis = async (preview: string, scanMode: ScanMode, controller: AbortController) => {
    if (scanMode === 'bottle') {
      setDraft(estimateFromMode(scanMode, preview))
      return
    }
    setReadingLabel('Analyzing with AI…')
    try {
      const jpeg = dataUrlToJpegBlob(preview)
      const { meal } = await analyzeMealImage({
        image: jpeg,
        currentConditions: state.conditions,
        concernedConditions: state.conditions ? 'General prevention' : 'None specified',
        signal: controller.signal,
      })
      if (controller.signal.aborted) return
      setDraft(draftFromAi(meal, scanMode, preview))
    } catch (err) {
      if (controller.signal.aborted) return
      const message =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Analysis failed'
      const fallback = estimateFromMode(scanMode, preview)
      setDraft({
        ...fallback,
        aiMeta: {
          ...fallback.aiMeta!,
          error: message,
          offlineFallback: true,
        },
      })
    }
  }

  /** Single path for gallery / camera file picks — never drops the request silently. */
  const acceptPhoto = async (file: Blob, scanMode: ScanMode) => {
    const gen = ++pickGen.current
    analyzeAbort.current?.abort()
    const controller = new AbortController()
    analyzeAbort.current = controller
    analyzeBusy.current = true
    setReading(true)
    setReadingLabel(scanMode === 'bottle' ? 'Preparing bottle photo…' : 'Preparing photo…')

    // Gallery food picks always run meal analysis (Photo chip is still a meal photo)
    const analyzeMode: ScanMode = scanMode === 'bottle' ? 'bottle' : scanMode === 'barcode' || scanMode === 'label' ? scanMode : 'food'

    try {
      const preview = await shrinkPhoto(file)
      if (gen !== pickGen.current || controller.signal.aborted) return

      // Show the photo + editable estimate immediately so Samsung gallery never feels "stuck"
      if (analyzeMode === 'bottle') {
        setDraft(estimateFromMode('bottle', preview))
        return
      }
      const pending = estimateFromMode(analyzeMode, preview)
      setDraft({
        ...pending,
        name: 'Reading meal…',
        calories: pending.calories,
        aiMeta: {
          ...pending.aiMeta!,
          confidence: 'low',
          uncertainty: 'Analyzing photo…',
          offlineFallback: false,
          error: undefined,
        },
      })
      setReadingLabel('Analyzing with AI…')
      await runFoodAnalysis(preview, analyzeMode, controller)
    } catch {
      if (gen !== pickGen.current || controller.signal.aborted) return
      const fallback = estimateFromMode(analyzeMode, analyzeMode === 'bottle' ? photos.oil : undefined)
      setDraft({
        ...fallback,
        aiMeta: {
          ...fallback.aiMeta!,
          error: 'Could not read this gallery photo. Try a JPG or PNG, or take a new picture.',
          offlineFallback: true,
        },
      })
    } finally {
      if (gen === pickGen.current) finishReading(controller)
    }
  }

  const takePhotoFile = (file: File | undefined, input: HTMLInputElement, scanMode: ScanMode) => {
    if (!file) return
    const chosen = scanMode
    // Clone bytes BEFORE clearing the input — Samsung Gallery can invalidate the File after reset
    void (async () => {
      try {
        const stable = await cloneGalleryBlob(file)
        input.value = ''
        await acceptPhoto(stable, chosen)
      } catch {
        input.value = ''
        const fallback = estimateFromMode(chosen === 'bottle' ? 'bottle' : 'food')
        setDraft({
          ...fallback,
          aiMeta: {
            ...fallback.aiMeta!,
            error: 'Could not open that gallery photo. Try another JPG/PNG.',
            offlineFallback: true,
          },
        })
        setReading(false)
      }
    })()
  }

  const captureFrame = () => {
    const video = videoRef.current
    if (!video || !video.videoWidth) return

    analyzeAbort.current?.abort()
    const controller = new AbortController()
    analyzeAbort.current = controller
    analyzeBusy.current = true
    setReading(true)
    setReadingLabel('Capturing…')
    setDraft(null)

    const maxEdge = 720
    const scale = Math.min(1, maxEdge / Math.max(video.videoWidth, video.videoHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale))
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale))
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      finishReading(controller)
      return
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    const preview = canvas.toDataURL('image/jpeg', 0.72)
    void (async () => {
      try {
        await runFoodAnalysis(preview, mode, controller)
      } finally {
        finishReading(controller)
      }
    })()
  }

  const cookingFactor = (method: CookingMethod) => {
    if (method === 'fried') return 1.15
    if (method === 'sauce-side') return 0.92
    if (method === 'grilled') return 0.95
    return 1
  }

  const addToLog = () => {
    if (!draft) return
    if (mode === 'bottle') {
      saveBottle({
        end: asEnd,
        percent: unclear ? null : percent,
        photo: draft.preview,
        manualUsedMl: unclear && manualMl ? Number(manualMl) : null,
        bottleMl,
        familySize: Math.max(1, family),
        guests,
        mealsOut,
      })
      setDraft(null)
      onAdded()
      return
    }
    const factor = cookingFactor(draft.cookingMethod)
    const servings = Math.max(0.25, draft.servings)
    const dateKey = toDateKey()
    setSelectedDate(dateKey)
    addMeal({
      dateKey,
      name: draft.name.trim() || 'Meal',
      calories: Math.round(draft.calories * servings * factor),
      protein: Math.round(draft.protein * servings * factor * 10) / 10,
      carbs: Math.round(draft.carbs * servings * factor * 10) / 10,
      fat: Math.round(draft.fat * servings * factor * 10) / 10,
      fibre: Math.round(draft.fibre * servings * 10) / 10,
      time: draft.time,
      servings,
      cookingMethod: draft.cookingMethod,
      source: draft.source,
      preview: draft.preview,
      ingredients: draft.ingredients,
      oilMl:
        (draft.cookingMethod === 'fried' ? 12 : draft.cookingMethod === 'grilled' ? 4 : draft.cookingMethod === 'sauce-side' ? 3 : 5) *
        servings,
    })
    setDraft(null)
    onAdded()
  }

  const openGallery = (forMode?: ScanMode) => {
    galleryModeRef.current = forMode || (mode === 'bottle' ? 'food' : mode)
    // Prefer showPicker when available (Android Chrome); fall back to click
    const input = galleryRef.current
    if (!input) return
    try {
      const anyInput = input as HTMLInputElement & { showPicker?: () => void }
      if (typeof anyInput.showPicker === 'function') anyInput.showPicker()
      else input.click()
    } catch {
      input.click()
    }
  }

  const onShutter = () => {
    if (reading) return
    if (mode === 'photo') {
      openGallery('photo')
      return
    }
    if (live) {
      captureFrame()
      return
    }
    shutterFileRef.current?.click()
  }

  const glassBtn =
    'flex h-12 w-12 items-center justify-center rounded-full border border-white/25 bg-white/15 text-white shadow-[0_8px_24px_rgba(46,16,100,0.18)] backdrop-blur-xl transition-all duration-motion ease-out active:scale-95'

  return (
    <div className="nm-scan absolute inset-0 z-30 flex w-full flex-col bg-black text-white">
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className={`absolute inset-0 h-full w-full object-cover ${live ? '' : 'invisible'}`}
        />
        {!live && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-[#1C1233] via-[#2a1848] to-[#1C1233] px-8 text-center">
            <p className="max-w-[16rem] text-sm leading-relaxed text-white/85">
              {cameraError === 'denied'
                ? 'Camera is blocked. Choose Photo below to pick from gallery.'
                : 'Use the shutter for camera, or Photo to pick an existing picture.'}
            </p>
          </div>
        )}

        {/* Soft vignette — keeps UI readable without heavy bars */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_42%,rgba(28,18,51,0.45)_100%)]" />

        <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-4">
          <div className="nm-scan-stage relative aspect-square w-[78%] scan-pulse">
            <span className="absolute left-0 top-0 h-11 w-11 rounded-tl-2xl border-l-[2.5px] border-t-[2.5px] border-white/95" />
            <span className="absolute right-0 top-0 h-11 w-11 rounded-tr-2xl border-r-[2.5px] border-t-[2.5px] border-white/95" />
            <span className="absolute bottom-0 left-0 h-11 w-11 rounded-bl-2xl border-b-[2.5px] border-l-[2.5px] border-white/95" />
            <span className="absolute bottom-0 right-0 h-11 w-11 rounded-br-2xl border-b-[2.5px] border-r-[2.5px] border-white/95" />
            <span className="absolute left-1/2 top-0 h-px w-10 -translate-x-1/2 bg-lavender/80" />
            <span className="absolute bottom-0 left-1/2 h-px w-10 -translate-x-1/2 bg-lavender/80" />
          </div>
        </div>

        <div className="absolute inset-x-0 top-0 z-10 flex justify-center px-4 pt-[max(1rem,env(safe-area-inset-top))]">
          <div className="nm-scan-stage flex w-full items-start justify-between">
            <button type="button" onClick={onClose} className={glassBtn} aria-label="Close">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
              </svg>
            </button>
            <div className="rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[11px] font-semibold tracking-[0.14em] text-white/90 backdrop-blur-xl">
              SCAN
            </div>
            <button
              type="button"
              onClick={() => setFlash((f) => !f)}
              className={`${glassBtn} ${flash ? 'border-lavender/50 bg-lavender text-white' : ''}`}
              aria-label="Flash"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M13 2L6 13h5l-1 9 8-12h-5l1-8z" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
        </div>

        {help && (
          <div className="absolute inset-x-0 top-[4.75rem] z-20 flex justify-center px-4 fade-swap">
            <div className="nm-scan-stage rounded-2xl border border-white/20 bg-white/85 p-3 text-xs leading-relaxed text-ink shadow-raised backdrop-blur-xl">
              Center the meal in the frame. Food and Photo use AI analysis. Edit calories before adding to today.
            </div>
          </div>
        )}

        {reading && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-[#1C1233]/50 px-6 text-center backdrop-blur-[2px]">
            <div className="nm-scan-stage rounded-2xl border border-white/20 bg-white/15 px-5 py-4 backdrop-blur-xl">
              <p className="text-sm font-medium text-white">{readingLabel}</p>
              <p className="mt-1 text-[11px] text-white/70">This can take a few seconds on slow networks.</p>
            </div>
          </div>
        )}

        <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-[#1C1233]/75 via-[#1C1233]/25 to-transparent pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-16">
          <div className="nm-scan-stage px-1">
            <div className="flex justify-center gap-2.5 overflow-x-auto no-scrollbar pb-5">
              {modes.map((m) => {
                const active = mode === m.id
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setMode(m.id)
                      if (m.id === 'photo') openGallery('photo')
                    }}
                    className={`flex w-[5.35rem] flex-shrink-0 flex-col items-center gap-2 rounded-[22px] px-2.5 py-3.5 transition-all duration-motion ease-out fold:w-[6rem] ${
                      active
                        ? 'bg-white text-ink shadow-[0_12px_32px_rgba(146,93,168,0.35)]'
                        : m.tint === 'lavender'
                          ? 'border border-lavender/40 bg-lavender/25 text-white backdrop-blur-xl'
                          : 'border border-white/20 bg-white/12 text-white backdrop-blur-xl'
                    }`}
                  >
                    <ModeIcon id={m.id} active={active} />
                    <span className={`text-center text-[11px] font-semibold leading-tight ${active ? 'text-ink' : 'text-white/95'}`}>
                      {m.label}
                    </span>
                  </button>
                )
              })}
            </div>

            <div className="flex items-center justify-center gap-8 px-2">
              <button
                type="button"
                onClick={() => openGallery(mode === 'bottle' ? 'food' : mode)}
                disabled={reading}
                className={`${glassBtn} disabled:opacity-50`}
                aria-label="Gallery"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <circle cx="8.5" cy="10" r="1.5" fill="currentColor" stroke="none" />
                  <path d="M21 16l-5.5-5.5L9 17" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>

              <button
                type="button"
                onClick={onShutter}
                disabled={reading}
                className="relative flex h-[76px] w-[76px] items-center justify-center rounded-full border-[3px] border-white/90 bg-white/10 shadow-[0_0_0_6px_rgba(146,93,168,0.28)] backdrop-blur-sm transition-transform duration-motion ease-out active:scale-90 disabled:opacity-55"
                aria-label="Capture"
              >
                <span className="h-[58px] w-[58px] rounded-full bg-white" />
              </button>

              <button type="button" onClick={() => setHelp((h) => !h)} className={glassBtn} aria-label="Help">
                <span className="text-lg font-semibold leading-none">?</span>
              </button>
            </div>
          </div>
        </div>

        {/* Visually hidden — NOT display:none (Samsung often blocks programmatic click on hidden inputs) */}
        <input
          ref={galleryRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/*"
          className="pointer-events-none absolute h-px w-px opacity-0"
          tabIndex={-1}
          onChange={(e) => takePhotoFile(e.target.files?.[0], e.target, galleryModeRef.current)}
        />
        <input
          ref={shutterFileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/*"
          capture="environment"
          className="pointer-events-none absolute h-px w-px opacity-0"
          tabIndex={-1}
          onChange={(e) => takePhotoFile(e.target.files?.[0], e.target, mode)}
        />
      </div>

      {draft && (
        <div className="absolute inset-0 z-40 flex items-end justify-center bg-ink/50" onClick={() => setDraft(null)}>
          <div
            className="nm-scan-sheet flex max-h-[92%] w-full flex-col overflow-hidden rounded-t-[28px] bg-mist text-ink shadow-raised sheet-rise"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-center pt-2.5 pb-1">
              <span className="h-1 w-10 rounded-full bg-ink/15" />
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto no-scrollbar">
              {mode === 'bottle' ? (
                <div className="px-5 pb-4">
                  {draft.preview ? (
                    <img src={draft.preview} alt="" className="mb-4 h-36 w-full rounded-card object-cover" />
                  ) : null}
                  <h2 className="text-lg font-semibold">Bottle level</h2>
                  <p className="mt-1 text-xs text-mute">Approximate. Clear bottles work best. Not a lab reading.</p>
                  <div className="mt-4 flex rounded-full bg-white p-0.5 shadow-card">
                    {([false, true] as const).map((end) => (
                      <button
                        key={String(end)}
                        type="button"
                        onClick={() => setAsEnd(end)}
                        className={`flex-1 rounded-full py-2 text-xs font-semibold ${asEnd === end ? 'bg-lavender text-white' : 'text-mute'}`}
                      >
                        {end ? 'End of week' : 'Start of week'}
                      </button>
                    ))}
                  </div>
                  <label className="mt-4 block">
                    <span className="nm-label">Level {percent}%</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={percent}
                      disabled={unclear}
                      onChange={(e) => setPercent(Number(e.target.value))}
                      className="mt-2 w-full accent-[#925DA8]"
                    />
                  </label>
                  <label className="mt-3 flex items-center gap-2 text-sm text-ink">
                    <input type="checkbox" checked={unclear} onChange={(e) => setUnclear(e.target.checked)} />
                    Level is unclear
                  </label>
                  {unclear && (
                    <label className="mt-3 block">
                      <span className="nm-label">Manual ml used this week</span>
                      <input
                        type="number"
                        className="mt-1 w-full rounded-2xl bg-white px-3 py-2.5 shadow-card outline-none"
                        value={manualMl}
                        onChange={(e) => setManualMl(e.target.value)}
                        placeholder="Retake, or enter ml"
                      />
                    </label>
                  )}
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <label>
                      <span className="nm-label">Bottle ml</span>
                      <input type="number" className="mt-1 w-full rounded-2xl bg-white px-3 py-2.5 shadow-card outline-none" value={bottleMl} onChange={(e) => setBottleMl(Number(e.target.value) || 1000)} />
                    </label>
                    <label>
                      <span className="nm-label">Family size</span>
                      <input type="number" className="mt-1 w-full rounded-2xl bg-white px-3 py-2.5 shadow-card outline-none" value={family} onChange={(e) => setFamily(Number(e.target.value) || 1)} />
                    </label>
                  </div>
                  <label className="mt-3 flex items-center gap-2 text-sm text-ink">
                    <input type="checkbox" checked={guests} onChange={(e) => setGuests(e.target.checked)} />
                    Guests this week
                  </label>
                  <label className="mt-2 flex items-center gap-2 text-sm text-ink">
                    <input type="checkbox" checked={mealsOut} onChange={(e) => setMealsOut(e.target.checked)} />
                    Meals out this week
                  </label>
                </div>
              ) : (
                <MealResultInfographic draft={draft} setDraft={setDraft} />
              )}
            </div>

            <div className="shrink-0 border-t border-ink/[0.06] bg-white/90 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
              <button type="button" className="nm-btn w-full" onClick={addToLog}>
                {mode === 'bottle' ? 'Save bottle photo' : 'Add to today'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function MacroBar({
  label,
  value,
  unit,
  color,
  max,
  onChange,
}: {
  label: string
  value: number
  unit: string
  color: string
  max: number
  onChange: (n: number) => void
}) {
  const pct = Math.min(100, Math.round((Math.max(0, value) / max) * 100))
  return (
    <div className="rounded-2xl bg-white px-3 py-2.5 shadow-card">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
          <span className="text-[12px] font-semibold text-ink">{label}</span>
        </div>
        <div className="flex items-center gap-1">
          <input
            type="number"
            className="w-14 rounded-xl bg-mist px-2 py-1 text-right text-sm font-bold tabular-nums text-ink outline-none"
            value={value}
            onChange={(e) => onChange(Number(e.target.value) || 0)}
          />
          <span className="text-[11px] text-mute">{unit}</span>
        </div>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-mist">
        <div
          className="h-full rounded-full transition-all duration-motion ease-out"
          style={{ width: `${Math.max(pct, value > 0 ? 6 : 0)}%`, background: color }}
        />
      </div>
    </div>
  )
}

function ScoreRing({ score }: { score: number }) {
  const r = 28
  const c = 2 * Math.PI * r
  const offset = c * (1 - Math.min(1, Math.max(0, score) / 100))
  return (
    <div className="relative h-[72px] w-[72px]">
      <svg width="72" height="72" viewBox="0 0 72 72" className="-rotate-90">
        <circle cx="36" cy="36" r={r} fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="7" />
        <circle
          cx="36"
          cy="36"
          r={r}
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center text-white">
        <span className="text-lg font-bold leading-none tabular-nums">{score}</span>
        <span className="text-[9px] font-medium opacity-80">/100</span>
      </div>
    </div>
  )
}

function MealResultInfographic({
  draft,
  setDraft,
}: {
  draft: DraftMeal
  setDraft: (d: DraftMeal) => void
}) {
  const score = draft.aiMeta?.nutritionScore || 0
  const confidence = draft.aiMeta?.confidence || 'medium'
  const offline = draft.aiMeta?.offlineFallback || Boolean(draft.aiMeta?.error)
  const macros = [
    { key: 'protein' as const, label: 'Protein', unit: 'g', color: 'var(--protein)', max: 80 },
    { key: 'carbs' as const, label: 'Carbs', unit: 'g', color: 'var(--carbs)', max: 120 },
    { key: 'fat' as const, label: 'Fat', unit: 'g', color: 'var(--fat)', max: 50 },
    { key: 'fibre' as const, label: 'Fibre', unit: 'g', color: 'var(--fibre)', max: 30 },
  ]

  return (
    <div className="pb-4">
      {/* Hero */}
      <div className="relative mx-4 overflow-hidden rounded-[24px] bg-ink shadow-card">
        {draft.preview ? (
          <img src={draft.preview} alt="" className="h-48 w-full object-cover sm:h-56" />
        ) : (
          <div className="flex h-40 items-center justify-center bg-[#2a1a40] px-6 text-center text-sm text-white/80">
            No photo — you can still edit and save this estimate.
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/35 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4">
          <div className="min-w-0 flex-1">
            <div className="mb-2 flex flex-wrap gap-1.5">
              <span className="rounded-full bg-white/20 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-white backdrop-blur">
                {draft.source}
              </span>
              {!offline && (
                <span className="rounded-full bg-white/20 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur">
                  {confidence} confidence
                </span>
              )}
              {offline && (
                <span className="rounded-full bg-amber-400/90 px-2.5 py-1 text-[10px] font-semibold text-ink">
                  Offline estimate
                </span>
              )}
            </div>
            <input
              className="w-full border-0 bg-transparent text-[22px] font-semibold leading-tight text-white outline-none placeholder:text-white/50"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              placeholder="Meal name"
            />
          </div>
          {score > 0 ? <ScoreRing score={score} /> : null}
        </div>
      </div>

      {/* Calorie spotlight */}
      <div className="mx-4 mt-3 grid grid-cols-[1.1fr_0.9fr] gap-2.5">
        <div className="rounded-[22px] bg-white p-4 shadow-card">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-lavender">Calories</p>
          <div className="mt-1 flex items-end gap-1">
            <input
              type="number"
              className="w-24 border-0 bg-transparent text-[34px] font-bold leading-none tabular-nums text-ink outline-none"
              value={draft.calories}
              onChange={(e) => setDraft({ ...draft, calories: Number(e.target.value) || 0 })}
            />
            <span className="mb-1 text-sm font-medium text-mute">kcal</span>
          </div>
          <p className="mt-2 text-[12px] leading-snug text-mute">Per serving · estimate, not lab data</p>
        </div>
        <div className="grid gap-2">
          <label className="rounded-[18px] bg-white px-3 py-2.5 shadow-card">
            <span className="nm-label">Time</span>
            <input
              className="mt-0.5 w-full bg-transparent text-sm font-semibold text-ink outline-none"
              value={draft.time}
              onChange={(e) => setDraft({ ...draft, time: e.target.value })}
            />
          </label>
          <label className="rounded-[18px] bg-white px-3 py-2.5 shadow-card">
            <span className="nm-label">Servings</span>
            <input
              type="number"
              min={0.25}
              step={0.25}
              className="mt-0.5 w-full bg-transparent text-sm font-semibold text-ink outline-none"
              value={draft.servings}
              onChange={(e) => setDraft({ ...draft, servings: Number(e.target.value) || 1 })}
            />
          </label>
        </div>
      </div>

      {/* Macro infographic */}
      <div className="mx-4 mt-3">
        <p className="mb-2 px-0.5 text-[13px] font-semibold text-ink">Macro breakdown</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {macros.map((m) => (
            <MacroBar
              key={m.key}
              label={m.label}
              value={draft[m.key]}
              unit={m.unit}
              color={m.color}
              max={m.max}
              onChange={(n) => setDraft({ ...draft, [m.key]: n })}
            />
          ))}
        </div>
      </div>

      {/* AI insight cards */}
      {draft.aiMeta && (
        <div className="mx-4 mt-3 space-y-2">
          <p className="px-0.5 text-[13px] font-semibold text-ink">Insights</p>
          <div className="rounded-[22px] bg-white p-4 shadow-card">
            <p className="text-[13px] leading-relaxed text-ink">
              {draft.aiMeta.error ||
                draft.aiMeta.summary ||
                draft.aiMeta.uncertainty ||
                'Review the numbers, then add this meal to today.'}
            </p>
            {draft.aiMeta.clarifyingQuestion ? (
              <p className="mt-2 rounded-xl bg-lavender-soft px-3 py-2 text-[12px] font-medium leading-snug text-ink">
                {draft.aiMeta.clarifyingQuestion}
              </p>
            ) : null}
          </div>
          {draft.aiMeta.alternatives?.length ? (
            <div className="rounded-[22px] bg-white p-4 shadow-card">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-lavender">Try instead</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {draft.aiMeta.alternatives.map((alt) => (
                  <span key={alt} className="rounded-full bg-mist px-3 py-1.5 text-[12px] font-medium text-ink">
                    {alt}
                  </span>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* Cooking + ingredients */}
      <div className="mx-4 mt-3 space-y-2 pb-1">
        <p className="px-0.5 text-[13px] font-semibold text-ink">Details</p>
        <label className="block rounded-[22px] bg-white px-4 py-3 shadow-card">
          <span className="nm-label">Cooking</span>
          <select
            className="mt-1 w-full bg-transparent text-sm font-semibold text-ink outline-none"
            value={draft.cookingMethod}
            onChange={(e) => setDraft({ ...draft, cookingMethod: e.target.value as CookingMethod })}
          >
            <option value="as-is">As scanned</option>
            <option value="fried">Fried</option>
            <option value="grilled">Grilled</option>
            <option value="sauce-side">Sauce on the side</option>
          </select>
        </label>
        <label className="block rounded-[22px] bg-white px-4 py-3 shadow-card">
          <span className="nm-label">Ingredients & notes</span>
          <textarea
            className="mt-1 min-h-[72px] w-full resize-none bg-transparent text-sm leading-relaxed text-ink outline-none"
            value={draft.ingredients}
            onChange={(e) => setDraft({ ...draft, ingredients: e.target.value })}
          />
        </label>
        <p className="px-1 text-[11px] leading-relaxed text-mute">
          Estimates only — adjust portion and cooking before it hits your log.
        </p>
      </div>
    </div>
  )
}
