import { lazy, Suspense, useEffect, useState } from 'react'
import { MemoryRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { AuthProvider, useAuth } from '@/contexts/AuthContext'
import { Toaster } from '@/components/ui/sonner'
import LevelUpOverlay from '@/components/LevelUpOverlay'
import Boot from '@/components/Boot'
import PenaltyAlert from '@/components/PenaltyAlert'
import Shell from '@/components/Shell'
import { rankAt } from '@/constants/ranks'
import HomePage from '@/pages/HomePage'
import Scene from '@/scene/Scene'
import { useGraphics } from '@/three/mode'
import Scene3D from '@/three/Scene3D'

const loadAchievements = () => import('@/pages/AchievementsPage')
const AchievementsPage = lazy(loadAchievements)
const loadGoals = () => import('@/pages/GoalsPage')
const GoalsPage = lazy(loadGoals)
const loadStats = () => import('@/pages/StatsPage')
const StatsPage = lazy(loadStats)
const loadSettings = () => import('@/pages/SettingsPage')
const SettingsPage = lazy(loadSettings)

// The artifact's address only carries a plain #name ("settings" is reserved by claude.ai).
const NAMES: Record<string, string> = { '/goals': 'goals', '/achievements': 'achievements', '/stats': 'stats', '/settings': 'options' }
const pathFromHash = () => Object.keys(NAMES).find((p) => `#${NAMES[p]}` === location.hash) ?? '/'

function HashSync() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  useEffect(() => {
    if (pathFromHash() !== pathname) location.hash = NAMES[pathname] ?? ''
  }, [pathname])
  useEffect(() => {
    const follow = () => navigate(pathFromHash())
    window.addEventListener('hashchange', follow)
    return () => window.removeEventListener('hashchange', follow)
  }, [navigate])
  return null
}

/** A new key each day redraws the calendar around the new "today", but never while a form is open. */
function useToday() {
  const [day, setDay] = useState(() => new Date().toDateString())
  useEffect(() => {
    const check = () => { if (!document.querySelector('[role=dialog]')) setDay(new Date().toDateString()) }
    const timer = setInterval(check, 30_000)
    document.addEventListener('visibilitychange', check)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', check) }
  }, [])
  return day
}

function Game() {
  const { t } = useTranslation()
  const { user, storage } = useAuth()
  const { pathname } = useLocation()
  const day = useToday()
  const [phone] = useState(() => matchMedia('(max-width: 760px)').matches)
  const [booted, setBooted] = useState(false)
  const rank = rankAt(user?.level ?? 1)
  const solid = useGraphics() === '3d'
  // Fetch the other pages once the first one is up, so that opening them is instant.
  useEffect(() => {
    if (!booted) return
    const timer = setTimeout(() => { for (const load of [loadGoals, loadAchievements, loadStats, loadSettings]) void load().catch(() => {}) }, 2500)
    return () => clearTimeout(timer)
  }, [booted])
  const problem = storage === 'unavailable' || storage === 'slow' ? t(`storage.${storage}`) : null
  return (
    <div className={`game ${pathname === '/' ? '' : 'inner'} ${solid ? 'solid' : ''}`} style={{ '--rank': rank.color, '--deep': rank.deep } as React.CSSProperties}>
      {solid ? user && <Scene3D level={user.level} page={pathname} booted={booted} /> : <Scene color={rank.color} deep={rank.deep} />}
      {booted && user && storage !== 'unavailable' ? (
        <Shell>
          <Suspense fallback={null}>
            <Routes>
              <Route path="/" element={<HomePage key={day} />} />
              <Route path="/achievements" element={<AchievementsPage />} />
              <Route path="/goals" element={<GoalsPage />} />
              <Route path="/stats" element={<StatsPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </Shell>
      ) : <Boot ready={!!user && !problem} problem={problem} name={user?.name ?? ''} onDone={() => setBooted(true)} />}
      <PenaltyAlert ready={booted} />
      <LevelUpOverlay />
      <Toaster position={phone ? 'bottom-center' : 'top-right'} offset={76} mobileOffset={{ bottom: 78, left: 12, right: 12 }} duration={phone ? 2200 : 3500} />
    </div>
  )
}

export default function App() {
  const start = pathFromHash()
  return (
    <MemoryRouter initialEntries={start === '/' ? ['/'] : ['/', start]}>
      <HashSync />
      <AuthProvider><Game /></AuthProvider>
    </MemoryRouter>
  )
}
