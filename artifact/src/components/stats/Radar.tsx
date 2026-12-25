import { useTranslation } from 'react-i18next'
import { BADGE_RULES, type Progress } from '@/local/engine'

const AXES: [string, keyof Progress][] = [
  ['discipline', 'longest_streak'], ['strength', 'total_tasks_completed'], ['speed', 'instant_completions'],
  ['precision', 'perfect_days'], ['will', 'total_goals_completed'], ['recovery', 'longest_inactive_days'],
]

/** 0 to 100: each of the stat's six badge tiers is worth a sixth, with partial credit towards the next. */
function score(stat: keyof Progress, value: number): number {
  const steps = BADGE_RULES.filter(([, s]) => s === stat).map(([, , needed]) => needed)
  const tier = steps.filter((n) => value >= n).length
  if (tier === steps.length) return 100
  const from = tier ? steps[tier - 1] : 0
  return Math.round(((tier + (value - from) / (steps[tier] - from)) / steps.length) * 100)
}

const point = (i: number, r: number) => {
  const a = (i / AXES.length) * Math.PI * 2 - Math.PI / 2
  return [160 + Math.cos(a) * r, 140 + Math.sin(a) * r]
}
const ring = (r: number) => AXES.map((_, i) => point(i, r).join()).join(' ')

export default function Radar({ stats }: { stats: Record<string, number> }) {
  const { t } = useTranslation()
  const scores = AXES.map(([, stat]) => score(stat, Number(stats[stat] ?? 0)))
  const area = scores.map((s, i) => point(i, 6 + s * 0.92).join()).join(' ')
  return (
    <svg viewBox="0 0 320 280" className="radar" role="img" aria-label={AXES.map(([k], i) => `${t(`radar.${k}`)} ${scores[i]}`).join(', ')}>
      {[25, 49, 73, 98].map((r) => <polygon key={r} points={ring(r)} className="radar-ring" />)}
      {AXES.map((_, i) => { const [x, y] = point(i, 98); return <line key={i} x1="160" y1="140" x2={x} y2={y} className="radar-ring" /> })}
      <polygon points={area} className="radar-area" />
      {scores.map((s, i) => { const [x, y] = point(i, 6 + s * 0.92); return <circle key={i} cx={x} cy={y} r="3" className="radar-dot" /> })}
      {AXES.map(([k], i) => {
        const [x, y] = point(i, 116)
        const anchor = Math.abs(x - 160) < 5 ? 'middle' : x > 160 ? 'start' : 'end'
        return (
          <text key={k} x={x} y={y + (i === 0 ? -8 : i === 3 ? 6 : 0)} textAnchor={anchor}>
            <tspan className="radar-name">{t(`radar.${k}`)}</tspan>
            <tspan x={x} dy="15" className="radar-score">{scores[i]}</tspan>
          </text>
        )
      })}
    </svg>
  )
}
