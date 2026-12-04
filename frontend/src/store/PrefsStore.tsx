import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  APP_VERSION,
  defaultPrefs,
  loadPrefs,
  resolveTheme,
  savePrefs,
  type AppPrefs,
  type ThemeMode,
} from '../lib/prefs'

type PrefsValue = {
  prefs: AppPrefs
  themeResolved: 'light' | 'dark'
  version: string
  setTheme: (theme: ThemeMode) => void
  setLanguage: (language: AppPrefs['language']) => void
  setNotificationsMaster: (on: boolean) => void
  setAnalyticsOptIn: (on: boolean) => void
  setShareHealthInsights: (on: boolean) => void
  resetPrefs: () => void
}

const PrefsContext = createContext<PrefsValue | null>(null)

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<AppPrefs>(() => loadPrefs())
  const [systemDark, setSystemDark] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)').matches : false,
  )

  useEffect(() => {
    savePrefs(prefs)
  }, [prefs])

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => setSystemDark(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const themeResolved = useMemo(() => {
    if (prefs.theme === 'system') return systemDark ? 'dark' : 'light'
    return resolveTheme(prefs.theme)
  }, [prefs.theme, systemDark])

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = themeResolved
    const phone = document.querySelector('.nm-phone')
    if (phone) phone.setAttribute('data-theme', themeResolved)
  }, [themeResolved])

  const patch = useCallback((next: Partial<AppPrefs>) => {
    setPrefs((p) => ({ ...p, ...next }))
  }, [])

  const value = useMemo<PrefsValue>(
    () => ({
      prefs,
      themeResolved,
      version: APP_VERSION,
      setTheme: (theme) => patch({ theme }),
      setLanguage: (language) => patch({ language }),
      setNotificationsMaster: (notificationsMaster) => patch({ notificationsMaster }),
      setAnalyticsOptIn: (analyticsOptIn) => patch({ analyticsOptIn }),
      setShareHealthInsights: (shareHealthInsights) => patch({ shareHealthInsights }),
      resetPrefs: () => setPrefs({ ...defaultPrefs }),
    }),
    [prefs, themeResolved, patch],
  )

  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>
}

export function usePrefs() {
  const ctx = useContext(PrefsContext)
  if (!ctx) throw new Error('usePrefs must be used within PrefsProvider')
  return ctx
}
