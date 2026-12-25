import { useEffect, useState, type PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Lock } from 'lucide-react'
import { PageTitle } from '@/components/Shell'
import { badgeProgress, ranks, type Badge } from '@/constants/achievements'
import { useAuth } from '@/contexts/AuthContext'
import { apiFetch } from '@/lib/utils'

const COLOR: Record<string, string> = { E: '#b9c8de', D: '#4df0a8', C: '#4cc3ff', B: '#b18cff', A: '#ff9d4d', S: '#ff5470' }

/** Tips the card towards the pointer and moves its highlight. */
function tilt(e: PointerEvent<HTMLElement>) {
  if (e.pointerType !== 'mouse') return
  const el = e.currentTarget, box = el.getBoundingClientRect()
  const x = (e.clientX - box.left) / box.width, y = (e.clientY - box.top) / box.height
  el.style.setProperty('--rx', `${(0.5 - y) * 22}deg`)
  el.style.setProperty('--ry', `${(x - 0.5) * 26}deg`)
  el.style.setProperty('--gx', `${x * 100}%`)
  el.style.setProperty('--gy', `${y * 100}%`)
}
const level = (e: PointerEvent<HTMLElement>) => ['--rx', '--ry'].forEach((v) => e.currentTarget.style.removeProperty(v))

function BadgeCard({ badge, unlocked, value }: { badge: Badge; unlocked: boolean; value: number }) {
  const { t } = useTranslation()
  const { threshold } = badgeProgress[badge.badgeId]
  return (
    <article className={`badge ${unlocked ? 'is-open' : ''}`} onPointerMove={tilt} onPointerLeave={level}>
      <div className="badge-face">
        <img src={badge.image} alt="" loading="lazy" decoding="async" width={132} height={132} />
        <h3>{badge.name}</h3>
        <p>{t(`badgeRule.${badge.category}`, { count: threshold })}</p>
        {unlocked ? <b className="badge-state">{t('achievements.unlockedShort')}</b> : (
          <div className="badge-progress"><i><u style={{ width: `${Math.min(100, (value / threshold) * 100)}%` }} /></i><span className="num">{Math.min(value, threshold)}/{threshold}</span></div>
        )}
        {!unlocked && <Lock size={15} className="badge-lock" />}
      </div>
    </article>
  )
}

export default function AchievementsPage() {
  const { t } = useTranslation()
  const { revision } = useAuth()
  const [data, setData] = useState<{ stats: Record<string, number>; unlocked: { badge_id: string }[] } | null>(null)
  useEffect(() => { void apiFetch('/api/achievements').then((r) => r.json()).then(setData) }, [revision])
  const open = new Set(data?.unlocked.map((b) => b.badge_id))
  return (
    <>
      <PageTitle title={t('achievements.title')} note={t('achievements.summary', { unlocked: open.size })} />
      {ranks.map((section) => (
        <section key={section.rank} className="badge-section" style={{ '--q': COLOR[section.rank[0]] } as React.CSSProperties}>
          <h2><b className="num">{section.rank[0]}</b><span>{section.badges.filter((b) => open.has(b.badgeId)).length}/{section.badges.length}</span></h2>
          <div className="badge-grid">
            {section.badges.map((b) => <BadgeCard key={b.badgeId} badge={b} unlocked={open.has(b.badgeId)} value={data?.stats[badgeProgress[b.badgeId].statKey] ?? 0} />)}
          </div>
        </section>
      ))}
    </>
  )
}
