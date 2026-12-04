import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'

const API_BASE = import.meta.env.DEV
  ? import.meta.env.VITE_API_URL || '/api'
  : '/api'
const TOKEN_KEY = 'nutrimedai_token'

export type AuthUser = {
  id: string
  full_name: string
  email: string
  auth_providers: string[]
  profile_picture?: string | null
}

type AuthContextValue = {
  user: AuthUser | null
  token: string | null
  loading: boolean
  error: string | null
  login: (email: string, password: string) => Promise<void>
  register: (input: {
    full_name: string
    email: string
    password: string
    confirm_password: string
  }) => Promise<void>
  loginWithGoogle: (idToken: string) => Promise<void>
  updateProfile: (input: { full_name?: string; profile_picture?: string | null }) => Promise<void>
  logout: () => void
  clearError: () => void
  refreshMe: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

function detailMessage(data: unknown, fallback: string) {
  if (!data || typeof data !== 'object') return fallback
  const detail = (data as { detail?: unknown }).detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail) && detail[0]?.msg) return String(detail[0].msg)
  return fallback
}

function mapUser(raw: any): AuthUser {
  return {
    id: String(raw?.id || ''),
    full_name: String(raw?.full_name || raw?.email || 'Friend'),
    email: String(raw?.email || ''),
    auth_providers: Array.isArray(raw?.auth_providers) ? raw.auth_providers.map(String) : [],
    profile_picture: raw?.profile_picture ?? null,
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY))
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const clearError = useCallback(() => setError(null), [])

  const applySession = useCallback((accessToken: string, rawUser: unknown) => {
    localStorage.setItem(TOKEN_KEY, accessToken)
    setToken(accessToken)
    setUser(mapUser(rawUser))
  }, [])

  const loadUser = useCallback(async (t: string) => {
    try {
      const res = await fetch(`${API_BASE}/auth/me`, {
        credentials: 'include',
        headers: { Authorization: `Bearer ${t}` },
      })
      if (!res.ok) {
        localStorage.removeItem(TOKEN_KEY)
        setToken(null)
        setUser(null)
        return
      }
      const data = await res.json()
      setUser(mapUser(data))
    } catch {
      localStorage.removeItem(TOKEN_KEY)
      setToken(null)
      setUser(null)
    }
  }, [])

  useEffect(() => {
    if (!token) {
      setUser(null)
      setLoading(false)
      return
    }
    loadUser(token).finally(() => setLoading(false))
  }, [token, loadUser])

  const fetchAuth = useCallback(async (path: string, body: unknown) => {
    const controller = new AbortController()
    const timer = window.setTimeout(() => controller.abort(), 15000)
    try {
      const res = await fetch(`${API_BASE}${path}`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      })
      const data = await res.json().catch(() => ({}))
      return { res, data }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw new Error('Server is not responding. Make sure the backend is running on port 8000.')
      }
      throw new Error('Cannot reach server. Check that backend is running.')
    } finally {
      window.clearTimeout(timer)
    }
  }, [])

  const login = useCallback(
    async (email: string, password: string) => {
      setError(null)
      const { res, data } = await fetchAuth('/auth/login', {
        email: email.trim().toLowerCase(),
        password,
      })
      if (!res.ok) {
        const msg = detailMessage(data, 'Login failed')
        setError(msg)
        throw new Error(msg)
      }
      applySession(data.access_token, data.user)
    },
    [applySession, fetchAuth],
  )

  const register = useCallback(
    async (input: {
      full_name: string
      email: string
      password: string
      confirm_password: string
    }) => {
      setError(null)
      if (input.password.length < 6) {
        const msg = 'Password must be at least 6 characters'
        setError(msg)
        throw new Error(msg)
      }
      if (input.password !== input.confirm_password) {
        const msg = 'Passwords do not match'
        setError(msg)
        throw new Error(msg)
      }
      const { res, data } = await fetchAuth('/auth/register', {
        full_name: input.full_name.trim(),
        email: input.email.trim().toLowerCase(),
        password: input.password,
        confirm_password: input.confirm_password,
      })
      if (!res.ok) {
        const msg = detailMessage(data, 'Registration failed')
        setError(msg)
        throw new Error(msg)
      }
      // Immediate login after register (no email verification)
      applySession(data.access_token, data.user)
    },
    [applySession, fetchAuth],
  )

  const loginWithGoogle = useCallback(
    async (idToken: string) => {
      setError(null)
      const { res, data } = await fetchAuth('/auth/google', { id_token: idToken })
      if (!res.ok) {
        const msg = detailMessage(data, 'Google sign-in failed')
        setError(msg)
        throw new Error(msg)
      }
      applySession(data.access_token, data.user)
    },
    [applySession, fetchAuth],
  )

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY)
    setToken(null)
    setUser(null)
    setError(null)
  }, [])

  const updateProfile = useCallback(
    async (input: { full_name?: string; profile_picture?: string | null }) => {
      if (!token) {
        const msg = 'Not signed in'
        setError(msg)
        throw new Error(msg)
      }
      setError(null)
      const body: Record<string, string> = {}
      if (input.full_name != null) body.full_name = input.full_name.trim()
      if (input.profile_picture !== undefined) {
        body.profile_picture = input.profile_picture ?? ''
      }
      const res = await fetch(`${API_BASE}/auth/profile`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        const msg = detailMessage(data, 'Could not update profile')
        setError(msg)
        throw new Error(msg)
      }
      setUser(mapUser(data))
    },
    [token],
  )

  const refreshMe = useCallback(async () => {
    if (!token) return
    await loadUser(token)
  }, [token, loadUser])

  const value: AuthContextValue = {
    user,
    token,
    loading,
    error,
    login,
    register,
    loginWithGoogle,
    updateProfile,
    logout,
    clearError,
    refreshMe,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
