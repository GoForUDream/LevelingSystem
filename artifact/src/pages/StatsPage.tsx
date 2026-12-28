import { startTransition, useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { PageTitle } from '@/components/Shell'
import { Comparison, ExpChart, Heatmap, HourChart, OutcomeChart } from '@/components/stats/Charts'
import Radar from '@/components/stats/Radar'
import { useAuth } from '@/contexts/AuthContext'
import { useStats } from '@/hooks/useStats'
import { apiFetch } from '@/lib/utils'
import type { Period } from '@/types/stats'

const PERIODS: [Period, string][] = [['7d', 'last7Days'], ['30d', 'last30Days'], ['90d', 'last90Days'], ['all', 'allTime']]

function Panel({ title, note, wide, i, children }: { title: string; note?: string; wide?: boolean; i: number; children: ReactNode }) {
  return (
    <section className={`sys open-panel p-5 ${wide ? 'lg:col-span-2' : ''}`} style={{ '--i': i } as React.CSSProperties}>
      <h2 className="section-title">{title}</h2>
      {note && <p className="text-sm text-sl-silver-muted mt-1">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  )
}

/** Charts are drawn one after another, so opening the page never blocks. */
function Later({ turn, children }: { turn: number; children: ReactNode }) {
  const [ready, setReady] = useState(false)
  useEffect(() => { const timer = setTimeout(() => startTransition(() => setReady(true)), 40 + turn * 45); return () => clearTimeout(timer) }, [turn])
  return ready ? children : <div style={{ height: 240 }} />
}

export default function StatsPage() {
  const { t, i18n } = useTranslation()
  const { revision } = useAuth()
  const [period, setPeriod] = useState<Period>('30d')
  const { stats } = useStats(period)
  const [character, setCharacter] = useState<Record<string, number> | null>(null)
  useEffect(() => { void apiFetch('/api/achievements').then((r) => r.json()).then((d) => setCharacter(d.stats)) }, [revision])
  if (!stats || !character) return null
  const since = new Date(`${stats.account_created_at}T00:00:00`).toLocaleDateString(i18n.language.startsWith('vi') ? 'vi-VN' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric' })
  const facts = [['completed', stats.total_tasks_completed.toLocaleString()], ['netExp', stats.net_exp_change.toLocaleString()], ['rate', `${stats.completion_rate.toLocaleString()}%`], ['perDay', stats.average_tasks_per_day.toLocaleString()]]
  return (
    <>
      <PageTitle title={t('stats.title')} note={t('stats.hunterSince', { date: since, days: stats.account_age_days })}>
        <div className="segments">{PERIODS.map(([id, label]) => <button key={id} aria-pressed={id === period} onClick={() => setPeriod(id)}>{t(`stats.${label}`)}</button>)}</div>
      </PageTitle>
      <div className="grid lg:grid-cols-2 gap-5">
        <Panel i={0} title={t('stats.character')} note={t('stats.characterNote')}><Radar stats={character} /></Panel>
        <div className="grid grid-cols-2 gap-5">
          {facts.map(([k, v], i) => <div key={k} className="sys open-panel fact" style={{ '--i': i + 1 } as React.CSSProperties}><b className="num">{v}</b><span>{t(`stats.${k}`)}</span></div>)}
        </div>
        <Panel i={2} title={t('stats.outcomes')}><Later turn={0}><OutcomeChart data={stats} /></Later></Panel>
        <Panel i={3} title={t('stats.expOverTime')}><Later turn={1}><ExpChart data={stats} /></Later></Panel>
        <Panel i={4} title={t('stats.hours')}><Later turn={2}><HourChart data={stats} /></Later></Panel>
        <Panel i={5} title={t('stats.activity')}><Heatmap data={stats} /></Panel>
        {stats.monthly_comparison && <Panel i={6} title={t('stats.monthly')}><Comparison data={stats.monthly_comparison} /></Panel>}
        {stats.yearly_comparison && <Panel i={7} title={t('stats.yearly')}><Comparison data={stats.yearly_comparison} /></Panel>}
      </div>
    </>
  )
}
