import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import i18n from '@/i18n'
import { catchUp } from '@/local/api'
import { getState, startStore, subscribe, type StoreState } from '@/local/store'
import { queryClient } from '@/lib/queryClient'
import { apiFetch } from '@/lib/utils'

interface LevelProgress {
  level: number
  total_exp: number
  current_level_exp: number
  exp_to_next_level: number
  progress_percent: number
  rank_title: string
  rank_theme: string
}

interface User {
  id: number
  name: string
  avatar_url: string | null
  language: string | null
  total_exp: number
  level: number
  level_progress: LevelProgress
  created_at: string
}

interface AuthContextType {
  user: User | null
  /** Kept for the request helpers: set once the stored data has been read. */
  token: string | null
  storage: StoreState
  /** Goes up when data changes outside the current screen: another device, missed quests, a restore. */
  revision: number
  refreshUser: () => Promise<boolean>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [storage, setStorage] = useState<StoreState>(getState)
  const [revision, setRevision] = useState(0)

  const refreshUser = useCallback(async () => {
    const response = await apiFetch('/api/auth/me')
    if (!response.ok) return false
    const data: User = await response.json()
    setUser(data)
    if (data.language && data.language !== i18n.language) await i18n.changeLanguage(data.language)
    return true
  }, [])

  useEffect(() => {
    let first = true
    const reload = () => {
      setRevision((n) => n + 1)
      void refreshUser()
      void queryClient.invalidateQueries()
    }
    const settle = () => {
      if (getState() !== 'ready') return
      catchUp().then((changed) => { if (changed) reload() }).catch((e) => console.error('Catch-up failed', e))
    }
    const onStore = () => {
      const state = getState()
      setStorage(state)
      if (state !== 'ready') return
      if (first) {
        first = false
        // Settle missed quests before the first paint, so EXP doesn't jump after it.
        catchUp().catch((e) => console.error('Catch-up failed', e)).finally(reload)
      } else reload()
    }
    const unsubscribe = subscribe(onStore)
    startStore()
    if (first && getState() === 'ready') onStore()
    const timer = setInterval(settle, 60_000)
    document.addEventListener('visibilitychange', settle)
    return () => {
      unsubscribe()
      clearInterval(timer)
      document.removeEventListener('visibilitychange', settle)
    }
  }, [refreshUser])

  return (
    <AuthContext.Provider value={{ user, token: user ? 'local' : null, storage, revision, refreshUser }}>
      {children}
    </AuthContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) throw new Error('useAuth must be used within an AuthProvider')
  return context
}
