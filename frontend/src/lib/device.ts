export type ShellMode = 'full' | 'frame'
/** cover ≈ folded outer / phone; fold ≈ Z Fold inner; wide ≈ large tablet */
export type LayoutMode = 'cover' | 'fold' | 'wide'

/** Detect real phones / Fold / tablets so the app shell stays edge-to-edge. */
export function isMobileShell(): boolean {
  if (typeof window === 'undefined') return false
  const coarse =
    window.matchMedia('(pointer: coarse)').matches ||
    window.matchMedia('(any-pointer: coarse)').matches
  const narrow = window.matchMedia('(max-width: 1280px)').matches
  const touch = (navigator.maxTouchPoints || 0) > 0
  const ua = navigator.userAgent || ''
  const mobileUa = /Android|iPhone|iPad|iPod|Mobile|SamsungBrowser|webOS/i.test(ua)
  return coarse || touch || mobileUa || narrow
}

export function detectLayoutMode(): LayoutMode {
  if (typeof window === 'undefined') return 'cover'
  const w = window.innerWidth
  if (w >= 900) return 'wide'
  if (w >= 600) return 'fold'
  return 'cover'
}

export function applyShellMode(): () => void {
  const sync = () => {
    const full = isMobileShell()
    const layout = detectLayoutMode()
    const root = document.documentElement
    root.dataset.shell = full ? 'full' : 'frame'
    root.dataset.layout = layout
    document.body.classList.toggle('nm-shell-full', full)
    document.body.classList.toggle('nm-shell-frame', !full)
    document.body.classList.toggle('nm-layout-cover', layout === 'cover')
    document.body.classList.toggle('nm-layout-fold', layout === 'fold')
    document.body.classList.toggle('nm-layout-wide', layout === 'wide')
  }

  sync()
  const mqShell = window.matchMedia('(max-width: 1280px)')
  const mqFold = window.matchMedia('(min-width: 600px)')
  const mqWide = window.matchMedia('(min-width: 900px)')
  const onChange = () => sync()

  mqShell.addEventListener?.('change', onChange)
  mqFold.addEventListener?.('change', onChange)
  mqWide.addEventListener?.('change', onChange)
  window.addEventListener('orientationchange', onChange)
  window.addEventListener('resize', onChange)

  return () => {
    mqShell.removeEventListener?.('change', onChange)
    mqFold.removeEventListener?.('change', onChange)
    mqWide.removeEventListener?.('change', onChange)
    window.removeEventListener('orientationchange', onChange)
    window.removeEventListener('resize', onChange)
  }
}
