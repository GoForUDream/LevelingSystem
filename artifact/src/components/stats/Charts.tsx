import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { PeriodComparison, StatsData } from '@/types/stats'

const OUTCOMES = [['completed', '#4df0a8'], ['overdue', '#ff5470'], ['cancelled', '#7f93b2'], ['failed', '#ff9d4d']] as const
const GRID = 'rgba(130,175,235,.13)'
const axis = { tick: { fill: '#93a7c4', fontSize: 12 }, axisLine: false, tickLine: false } as const
const tip = {
  cursor: { fill: 'rgba(76,195,255,.08)', stroke: 'rgba(76,195,255,.4)' },
  contentStyle: { background: '#0a1426', border: '1px solid rgba(120,190,255,.35)', borderRadius: 0, fontSize: 14 },
  labelStyle: { color: '#fff', fontWeight: 700 }, itemStyle: { padding: 0 },
}
const useLocale = () => (useTranslation().i18n.language.startsWith('vi') ? 'vi-VN' : 'en-US')

function useTimeline(data: StatsData) {
  const locale = useLocale()
  return useMemo(() => {
    return data.timeline.map((d, i, all) => ({
      ...d, total: all.slice(0, i + 1).reduce((n, x) => n + x.net_exp, 0),
      label: new Date(`${d.date}T00:00:00`).toLocaleDateString(locale, data.timeline_granularity === 'month' ? { month: 'short', year: '2-digit' } : { day: 'numeric', month: 'numeric' }),
    }))
  }, [data, locale])
}

export function OutcomeChart({ data }: { data: StatsData }) {
  const { t } = useTranslation()
  const rows = useTimeline(data)
  const total = OUTCOMES.reduce((n, [k]) => n + data.outcome_breakdown[k], 0)
  return (
    <>
      <div className="split">{total > 0 && OUTCOMES.map(([k, color]) => <i key={k} style={{ flexGrow: data.outcome_breakdown[k], background: color }} />)}</div>
      <ul className="legend">
        {OUTCOMES.filter(([k]) => k !== 'failed' || data.outcome_breakdown.failed).map(([k, color]) => <li key={k}><i style={{ background: color }} />{t(`outcome.${k}`)} <b className="num">{data.outcome_breakdown[k]}</b></li>)}
      </ul>
      <ResponsiveContainer width="100%" height={210}>
        <BarChart data={rows} margin={{ top: 8, right: 4, left: -22, bottom: 0 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="label" {...axis} minTickGap={24} /><YAxis {...axis} allowDecimals={false} />
          <Tooltip {...tip} />
          {OUTCOMES.map(([k, color]) => <Bar key={k} dataKey={k} name={t(`outcome.${k}`)} stackId="all" fill={color} maxBarSize={26} animationDuration={700} />)}
        </BarChart>
      </ResponsiveContainer>
    </>
  )
}

export function ExpChart({ data }: { data: StatsData }) {
  const rows = useTimeline(data)
  return (
    <ResponsiveContainer width="100%" height={260}>
      <AreaChart data={rows} margin={{ top: 8, right: 4, left: -8, bottom: 0 }}>
        <defs><linearGradient id="exp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4cc3ff" stopOpacity=".5" /><stop offset="1" stopColor="#4cc3ff" stopOpacity="0" /></linearGradient></defs>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="label" {...axis} minTickGap={24} /><YAxis {...axis} allowDecimals={false} />
        <Tooltip {...tip} />
        <Area dataKey="total" name="EXP" type="monotone" stroke="#7fd6ff" strokeWidth={2.5} fill="url(#exp)" animationDuration={900} />
      </AreaChart>
    </ResponsiveContainer>
  )
}

export function HourChart({ data }: { data: StatsData }) {
  const { t } = useTranslation()
  const max = Math.max(1, ...data.time_of_day.map((h) => h.count))
  return (
    <>
      <div className="hours">
        {data.time_of_day.map((h) => <i key={h.hour} title={`${h.hour}:00 · ${h.count}`} className={h.hour === data.most_productive_hour ? 'peak' : ''} style={{ height: `${h.count ? 8 + (h.count / max) * 92 : 3}%` }} />)}
      </div>
      <div className="flex justify-between text-sm text-sl-silver-muted mt-2">{[0, 6, 12, 18, 23].map((h) => <span key={h}>{h}:00</span>)}</div>
      <p className="mt-3 text-sl-silver-muted">{data.most_productive_hour === null ? t('stats.noPeak') : t('stats.peak', { from: data.most_productive_hour, to: data.most_productive_hour + 1 })}</p>
    </>
  )
}

export function Heatmap({ data }: { data: StatsData }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const days = data.activity_heatmap
  const blank = days.length ? (new Date(`${days[0].date}T00:00:00`).getDay() + 6) % 7 : 0
  return (
    <div className="overflow-x-auto pb-1">
      <div className="heat">
        {Array.from({ length: blank }, (_, i) => <span key={i} />)}
        {days.map((d) => <i key={d.date} data-n={d.intensity} title={`${new Date(`${d.date}T00:00:00`).toLocaleDateString(locale)} · ${t('stats.tasks', { count: d.count })}`} />)}
      </div>
    </div>
  )
}

export function Comparison({ data }: { data: PeriodComparison }) {
  const { t } = useTranslation()
  const rows = [['completed', data.tasks_completed, ''], ['netExp', data.net_exp, ''], ['rate', data.completion_rate, '%'], ['perDay', data.average_daily_tasks, '']] as const
  return (
    <ul className="compare">
      {rows.map(([k, m, unit]) => (
        <li key={k}>
          <span>{t(`stats.${k}`)}</span><b className="num">{m.current.toLocaleString()}{unit}</b>
          <small>{t('stats.before', { value: `${m.previous.toLocaleString()}${unit}` })}</small>
          <em className={m.trend}>{m.trend === 'up' ? '+' : ''}{Math.round(m.change_percent)}%</em>
        </li>
      ))}
    </ul>
  )
}
