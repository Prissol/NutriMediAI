/** Bump when intro slides/assets change so users see the updated welcome once. */
export const WELCOME_VERSION = '3'
export const WELCOME_KEY = `nutrimed_welcomed_v${WELCOME_VERSION}`

const LEGACY_KEYS = ['nutrimed_welcomed', 'nutrimed_welcomed_v2']

export function hasCompletedWelcome(): boolean {
  try {
    return localStorage.getItem(WELCOME_KEY) === '1'
  } catch {
    return false
  }
}

export function markWelcomeDone(): void {
  try {
    localStorage.setItem(WELCOME_KEY, '1')
    for (const key of LEGACY_KEYS) localStorage.removeItem(key)
  } catch {
    /* private mode */
  }
}

export function resetWelcome(): void {
  try {
    localStorage.removeItem(WELCOME_KEY)
    for (const key of LEGACY_KEYS) localStorage.removeItem(key)
  } catch {
    /* private mode */
  }
}
