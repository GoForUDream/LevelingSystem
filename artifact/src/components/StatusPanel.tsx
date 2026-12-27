import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronRight, Flame } from 'lucide-react'
import Warrior from '@/components/Warrior'
import RanksDialog from '@/components/RanksDialog'
import { GATES, RANK_LADDER, rankAt } from '@/constants/ranks'
import { useAuth } from '@/contexts/AuthContext'
import { useStreak } from '@/hooks/useStreak'

/** Rolls from the old number to the new one. */
function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(value)
  const from = useRef(value)
  useEffect(() => {
    const start = performance.now(), first = from.current
    let frame = requestAnimationFrame(function step(now) {
      const p = Math.min(1, Math.max(0, (now - start) / 1100))
      from.current = Math.round(first + (value - first) * (1 - (1 - p) ** 3))
      setShown(from.current)
      if (p < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [value])
  return <>{shown.toLocaleString()}</>
}

const OCTAGON = 'M50 3 L83 17 L97 50 L83 83 L50 97 L17 83 L3 50 L17 17 Z'

export default function StatusPanel({ done, total, expToday, open }: { done: number; total: number; expToday: number; open: number }) {
  const { t } = useTranslation()
  const { user, token, revision } = useAuth()
  const { currentStreak, longestStreak, isAtRisk } = useStreak(token, (user?.total_exp ?? 0) + revision)
  const [ranksOpen, setRanksOpen] = useState(false)
  if (!user) return null
  const p = user.level_progress
  const rank = rankAt(p.level)
  const next = RANK_LADDER[RANK_LADDER.indexOf(rank) + 1]

  return (
    <div className="side">
    <aside className="status sys open-panel" aria-label={t('status.title')}>
      <div className="status-level">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <path d={OCTAGON} className="ring-track" />
          <path d={OCTAGON} className="ring-fill" pathLength={100} strokeDasharray={`${p.progress_percent} 100`} />
        </svg>
        <div className="status-number"><span>{t('status.level')}</span><b className="num">{p.level}</b></div>
      </div>

      <div className="status-main">
        <p className="status-name">{user.name}</p>
        <button className="status-rank" onClick={() => setRanksOpen(true)}>
          <span>{t(`rankTitles.${p.rank_title}`)}</span><ChevronRight size={18} />
        </button>
        <p className="status-gate">{t('status.gate')} <b>{GATES[rank.gate]}</b></p>
        <p className="status-theme">{t(`rankThemes.${p.rank_theme}`)}</p>

        <div data-exp-bar className="exp">
          <div className="exp-track"><i style={{ width: `${p.progress_percent}%` }} /></div>
          <p className="exp-text"><b className="num"><CountUp value={p.current_level_exp} /></b> {p.level < 100 && ` / ${p.exp_to_next_level.toLocaleString()}`} EXP</p>
        </div>
      </div>

      <dl className="status-facts">
        <div>
          <dt>{t('status.streak')}</dt>
          <dd className={isAtRisk && currentStreak ? 'text-amber-300' : ''}>
            <Flame size={18} className={currentStreak ? 'flame' : 'opacity-40'} /><b className="num">{currentStreak}</b> {t('status.days')}
          </dd>
        </div>
        <div><dt>{t('status.best')}</dt><dd><b className="num">{longestStreak}</b> {t('status.days')}</dd></div>
        <div><dt>{t('status.today')}</dt><dd><b className="num">{done}/{total}</b></dd></div>
        <div><dt>{t('status.expToday')}</dt><dd className={expToday < 0 ? 'text-sl-red' : ''}><b className="num">{expToday > 0 ? '+' : ''}{expToday}</b></dd></div>
      </dl>
      {isAtRisk && currentStreak > 0 && <p className="status-note text-amber-300">{t('status.atRisk')}</p>}
      {next && <p className="status-note">{t('status.nextRank', { count: next.min - p.level })} <b style={{ color: next.color }}>{t(`rankTitles.${next.title}`)}</b></p>}
      <RanksDialog open={ranksOpen} onClose={() => setRanksOpen(false)} level={p.level} />
    </aside>
    <Warrior level={p.level} open={open} total={total} expLeft={p.exp_to_next_level - p.current_level_exp} name={user.name} />
    </div>
  )
}
