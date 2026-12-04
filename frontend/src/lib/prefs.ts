export type ThemeMode = 'light' | 'dark' | 'system'
export type AppLanguage = 'en'

export type AppPrefs = {
  theme: ThemeMode
  language: AppLanguage
  notificationsMaster: boolean
  analyticsOptIn: boolean
  shareHealthInsights: boolean
}

const PREFS_KEY = 'nutrimed_prefs_v1'

export const defaultPrefs: AppPrefs = {
  theme: 'light',
  language: 'en',
  notificationsMaster: true,
  analyticsOptIn: false,
  shareHealthInsights: false,
}

export function loadPrefs(): AppPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY)
    if (!raw) return { ...defaultPrefs }
    const parsed = JSON.parse(raw) as Partial<AppPrefs>
    return { ...defaultPrefs, ...parsed }
  } catch {
    return { ...defaultPrefs }
  }
}

export function savePrefs(prefs: AppPrefs) {
  localStorage.setItem(PREFS_KEY, JSON.stringify(prefs))
}

export function resolveTheme(theme: ThemeMode): 'light' | 'dark' {
  if (theme === 'dark') return 'dark'
  if (theme === 'light') return 'light'
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark'
  }
  return 'light'
}

export const APP_VERSION = '1.0.0'
