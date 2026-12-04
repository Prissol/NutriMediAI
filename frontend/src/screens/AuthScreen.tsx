import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useAuth } from '../AuthContext'

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: Record<string, unknown>) => void
          renderButton: (el: HTMLElement, config: Record<string, unknown>) => void
          prompt: () => void
        }
      }
    }
  }
}

const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim()

function loadGoogleScript() {
  return new Promise<void>((resolve, reject) => {
    if (window.google?.accounts?.id) {
      resolve()
      return
    }
    const existing = document.querySelector('script[data-google-gsi]')
    if (existing) {
      existing.addEventListener('load', () => resolve())
      existing.addEventListener('error', () => reject(new Error('Google script failed')))
      return
    }
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.defer = true
    script.dataset.googleGsi = '1'
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('Google script failed'))
    document.head.appendChild(script)
  })
}

export function AuthScreen({ onAuthenticated }: { onAuthenticated?: () => void }) {
  const { login, register, loginWithGoogle, error, clearError } = useAuth()
  const [mode, setMode] = useState<'login' | 'register'>('register')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [localError, setLocalError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const googleBtnRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || !googleBtnRef.current) return
    let cancelled = false
    void (async () => {
      try {
        await loadGoogleScript()
        if (cancelled || !googleBtnRef.current || !window.google?.accounts?.id) return
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: async (response: { credential?: string }) => {
            if (!response?.credential) return
            setBusy(true)
            setLocalError(null)
            clearError()
            try {
              await loginWithGoogle(response.credential)
              onAuthenticated?.()
            } catch (err) {
              setLocalError(err instanceof Error ? err.message : 'Google sign-in failed')
            } finally {
              setBusy(false)
            }
          },
        })
        googleBtnRef.current.innerHTML = ''
        window.google.accounts.id.renderButton(googleBtnRef.current, {
          theme: 'outline',
          size: 'large',
          width: 320,
          text: 'continue_with',
          shape: 'pill',
        })
      } catch {
        /* Google button optional if script blocked */
      }
    })()
    return () => {
      cancelled = true
    }
  }, [clearError, loginWithGoogle, onAuthenticated, mode])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    clearError()
    setLocalError(null)
    setBusy(true)
    try {
      if (mode === 'register') {
        await register({
          full_name: fullName,
          email,
          password,
          confirm_password: confirm,
        })
      } else {
        await login(email, password)
      }
      onAuthenticated?.()
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Request failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="absolute inset-0 z-50 flex min-h-[100dvh] w-full flex-col justify-center overflow-y-auto bg-mist px-5 py-10">
      <div className="nm-page-inner nm-page-inner--narrow w-full">
        <div className="mb-8">
          <p className="text-sm font-semibold tracking-wide text-lavender">NutriMed</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-ink">
            {mode === 'register' ? 'Create your space' : 'Welcome back'}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-mute">
            Sign in to sync your account. Local meal logs stay on this device.
          </p>
        </div>

        <form onSubmit={submit} className="nm-card space-y-3.5 p-5">
          {mode === 'register' && (
            <label className="block">
              <span className="nm-label">Full name</span>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 w-full rounded-2xl bg-mist px-3 py-3 outline-none focus:ring-2 focus:ring-lavender/30"
                placeholder="Your name"
                autoComplete="name"
              />
            </label>
          )}
          <label className="block">
            <span className="nm-label">Email</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-2xl bg-mist px-3 py-3 outline-none focus:ring-2 focus:ring-lavender/30"
              placeholder="you@example.com"
              autoComplete="email"
            />
          </label>
          <label className="block">
            <span className="nm-label">Password</span>
            <input
              type="password"
              required
              minLength={mode === 'register' ? 6 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-2xl bg-mist px-3 py-3 outline-none focus:ring-2 focus:ring-lavender/30"
              placeholder={mode === 'register' ? 'Min 6 characters' : 'Your password'}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
            />
          </label>
          {mode === 'register' && (
            <label className="block">
              <span className="nm-label">Confirm password</span>
              <input
                type="password"
                required
                minLength={6}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="mt-1 w-full rounded-2xl bg-mist px-3 py-3 outline-none focus:ring-2 focus:ring-lavender/30"
                autoComplete="new-password"
              />
            </label>
          )}
          {(localError || error) && <p className="text-sm text-red-500">{localError || error}</p>}
          <button type="submit" disabled={busy} className="nm-btn w-full">
            {busy ? 'Please wait…' : mode === 'register' ? 'Create account' : 'Log in'}
          </button>
        </form>

        {GOOGLE_CLIENT_ID ? (
          <div className="mt-4">
            <div className="mb-3 flex items-center gap-3">
              <span className="h-px flex-1 bg-ink/10" />
              <span className="text-[11px] font-semibold uppercase tracking-wide text-mute">or</span>
              <span className="h-px flex-1 bg-ink/10" />
            </div>
            <div className="flex justify-center">
              <div ref={googleBtnRef} />
            </div>
          </div>
        ) : (
          <p className="mt-4 text-center text-[12px] text-mute">
            Google Sign-In activates when <code className="text-ink">VITE_GOOGLE_CLIENT_ID</code> is set.
          </p>
        )}

        <p className="mt-5 text-center text-sm text-mute">
          {mode === 'register' ? 'Already have an account?' : 'New here?'}{' '}
          <button
            type="button"
            className="font-semibold text-lavender"
            onClick={() => {
              clearError()
              setLocalError(null)
              setMode(mode === 'register' ? 'login' : 'register')
            }}
          >
            {mode === 'register' ? 'Log in' : 'Register first'}
          </button>
        </p>
      </div>
    </div>
  )
}
