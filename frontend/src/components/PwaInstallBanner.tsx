import { useEffect, useState } from 'react'

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const DISMISS_KEY = 'nutrimed_pwa_install_dismissed'

function isStandalone() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    ('standalone' in navigator && Boolean((navigator as { standalone?: boolean }).standalone))
  )
}

export function PwaInstallBanner() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null)
  const [visible, setVisible] = useState(false)
  const [iosHint, setIosHint] = useState(false)

  useEffect(() => {
    if (isStandalone()) return
    if (localStorage.getItem(DISMISS_KEY) === '1') return

    const ua = navigator.userAgent
    const isIos = /iPad|iPhone|iPod/.test(ua)
    const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua)
    if (isIos && isSafari) {
      setIosHint(true)
      setVisible(true)
      return
    }

    const onPrompt = (e: Event) => {
      e.preventDefault()
      setDeferred(e as BeforeInstallPromptEvent)
      setVisible(true)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    return () => window.removeEventListener('beforeinstallprompt', onPrompt)
  }, [])

  if (!visible) return null

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, '1')
    setVisible(false)
  }

  const install = async () => {
    if (!deferred) return
    await deferred.prompt()
    await deferred.userChoice
    setDeferred(null)
    setVisible(false)
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-[60] flex justify-center px-3 sm:bottom-6">
      <div className="pointer-events-auto flex max-w-md items-start gap-3 rounded-2xl border border-lavender/20 bg-white/95 p-3 shadow-raised backdrop-blur">
        <img src="/pwa-192.png" alt="" className="h-11 w-11 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink">Install NutriMed</p>
          <p className="mt-0.5 text-[12px] leading-snug text-mute">
            {iosHint
              ? 'Tap Share, then Add to Home Screen — open like an app anytime.'
              : 'Add to your home screen. Works on any Wi‑Fi without opening the laptop.'}
          </p>
          <div className="mt-2 flex gap-2">
            {!iosHint && deferred ? (
              <button type="button" className="rounded-full bg-lavender px-3 py-1.5 text-[12px] font-semibold text-white" onClick={() => void install()}>
                Install
              </button>
            ) : null}
            <button type="button" className="rounded-full bg-mist px-3 py-1.5 text-[12px] font-semibold text-mute" onClick={dismiss}>
              Not now
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
