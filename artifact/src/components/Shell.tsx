import type { ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { BarChart3, Settings, Swords, Target, Trophy } from 'lucide-react'

const TABS = [
  { path: '/', icon: Swords, label: 'nav.quests' },
  { path: '/goals', icon: Target, label: 'nav.goals' },
  { path: '/achievements', icon: Trophy, label: 'nav.achievements' },
  { path: '/stats', icon: BarChart3, label: 'nav.stats' },
  { path: '/settings', icon: Settings, label: 'nav.settings' },
]

/** Brand and tabs: along the top on a computer, along the bottom on a phone. */
export default function Shell({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  return (
    <div className="shell">
      <header className="topbar">
        <span className="brand">Leveling System</span>
        <nav className="tabs">
          {TABS.map(({ path, icon: Icon, label }) => (
            <button key={path} onClick={() => navigate(path)} aria-current={pathname === path ? 'page' : undefined} className="tab">
              <Icon size={18} /><span>{t(label)}</span>
            </button>
          ))}
        </nav>
      </header>
      <main key={pathname} className="page">{children}</main>
    </div>
  )
}

export function PageTitle({ title, note, children }: { title: string; note?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
      <div>
        <h1 className="page-title">{title}</h1>
        {note && <p className="mt-1.5 text-sl-silver-muted">{note}</p>}
      </div>
      {children}
    </div>
  )
}
