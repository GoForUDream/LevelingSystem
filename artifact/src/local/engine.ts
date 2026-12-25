// Game rules, ported from the FastAPI backend (services/, jobs/, constants/).
// Everything that can be computed (EXP, level, streak, counters) is derived from the task
// history, so there is no running total that could drift from what actually happened.
import type { Period, StatsData, PeriodComparison, ComparisonMetric } from '@/types/stats'

export type Status = 'TODO' | 'IN_PROGRESS' | 'COMPLETED' | 'ON_HOLD' | 'RESCHEDULED' | 'OVERDUE' | 'FAILED' | 'CANCELLED'

export interface StoredTask {
  id: number
  title: string
  description?: string | null
  status: Status
  importance: string
  exp_value: number
  due_date?: string | null
  exp_earned?: number | null
  exp_penalty?: number | null
  goal_id?: number | null
  completed_at?: string | null
  /** Minutes east of UTC where the task was completed: keeps early-bird/streak days stable when travelling. */
  completed_tz?: number | null
  failed_at?: string | null
  cancelled_at?: string | null
  is_recurring?: boolean
  recurrence_type?: string | null
  recurrence_days?: number[] | null
  recurrence_interval?: number | null
  created_at: string
}

export interface StoredGoal {
  id: number
  title: string
  description?: string | null
  rank: 'S' | 'A' | 'B' | 'C' | 'D'
  start_date: string
  end_date: string
  is_done: boolean
  deleted?: boolean
  created_at: string
  updated_at: string
}

export const DAY = 86_400_000
export const IMPORTANCE_EXP: Record<string, number> = { TRIVIAL: 10, LOW: 25, MEDIUM: 50, HIGH: 100, CRITICAL: 200 }

// Total EXP needed to reach level 1, 2, ... 100
export const LEVEL_THRESHOLDS = [0, 100, 250, 450, 720, 1070, 1510, 2060, 2740, 3560, 4530, 5660, 6960, 8440, 10110, 11980, 14060, 16360, 18890, 21660, 24680, 27960, 31510, 35340, 39460, 43880, 48610, 53660, 59040, 64760, 70830, 77260, 84060, 91240, 98810, 106780, 115160, 123970, 133210, 142900, 153050, 163670, 174770, 186360, 198460, 211080, 224220, 237910, 252150, 266960, 282350, 298330, 314910, 332100, 349920, 368370, 387480, 407250, 427700, 448840, 470690, 493260, 516560, 540610, 565420, 591000, 617370, 644540, 672530, 701350, 731020, 761550, 792960, 825260, 858470, 892600, 927670, 963690, 1000680, 1038660, 1077640, 1117640, 1158670, 1200750, 1243890, 1288110, 1333420, 1379840, 1427380, 1476060, 1525890, 1576890, 1629070, 1682450, 1737040, 1792860, 1849920, 1908240, 1967830, 2028710]

export const RANKS: [number, string, string][] = [
  [1, "Awakened One", "Just discovered their potential"],
  [6, "Beginner Warrior", "Starting the journey"],
  [11, "Task Slayer", "Learning to conquer daily challenges"],
  [21, "Dungeon Crawler", "Consistently tackling goals"],
  [31, "Goal Hunter", "Actively pursuing objectives"],
  [41, "Elite Achiever", "Proven track record"],
  [51, "S-Rank Executor", "High-level discipline"],
  [61, "Master of Habits", "Habits are now second nature"],
  [71, "Sovereign of Will", "Unshakeable determination"],
  [81, "Ruler of Self", "Complete self-mastery"],
  [91, "Monarch's Equal", "Among the elite few"],
  [100, "Shadow Monarch", "Absolute discipline, unlimited potential"],
]

export function levelFromExp(exp: number): number {
  let level = 1
  LEVEL_THRESHOLDS.forEach((needed, i) => { if (exp >= needed) level = i + 1 })
  return level
}

export function levelProgress(total: number) {
  const level = levelFromExp(total)
  const floor = LEVEL_THRESHOLDS[level - 1]
  const next = LEVEL_THRESHOLDS[Math.min(level, 99)]
  const size = next - floor
  const [, title, theme] = [...RANKS].reverse().find(([min]) => level >= min)!
  return {
    level,
    total_exp: total,
    current_level_exp: total - floor,
    exp_to_next_level: size,
    progress_percent: level >= 100 ? 100 : Math.round(((total - floor) / size) * 1000) / 10,
    rank_title: title,
    rank_theme: theme,
  }
}

export const BADGE_RULES: [string, keyof Progress, number][] = [
  ['streak_e', 'longest_streak', 3],
  ['streak_d', 'longest_streak', 7],
  ['streak_c', 'longest_streak', 14],
  ['streak_b', 'longest_streak', 30],
  ['streak_a', 'longest_streak', 90],
  ['streak_s', 'longest_streak', 365],
  ['tasks_e', 'total_tasks_completed', 10],
  ['tasks_d', 'total_tasks_completed', 50],
  ['tasks_c', 'total_tasks_completed', 150],
  ['tasks_b', 'total_tasks_completed', 500],
  ['tasks_a', 'total_tasks_completed', 1500],
  ['tasks_s', 'total_tasks_completed', 5000],
  ['goals_e', 'total_goals_completed', 1],
  ['goals_d', 'total_goals_completed', 5],
  ['goals_c', 'total_goals_completed', 15],
  ['goals_b', 'total_goals_completed', 30],
  ['goals_a', 'total_goals_completed', 60],
  ['goals_s', 'total_goals_completed', 100],
  ['early_bird_e', 'early_bird_count', 5],
  ['early_bird_d', 'early_bird_count', 20],
  ['early_bird_c', 'early_bird_count', 50],
  ['early_bird_b', 'early_bird_count', 100],
  ['early_bird_a', 'early_bird_count', 250],
  ['early_bird_s', 'early_bird_count', 500],
  ['night_owl_e', 'night_owl_count', 5],
  ['night_owl_d', 'night_owl_count', 20],
  ['night_owl_c', 'night_owl_count', 50],
  ['night_owl_b', 'night_owl_count', 100],
  ['night_owl_a', 'night_owl_count', 250],
  ['night_owl_s', 'night_owl_count', 500],
  ['comeback_e', 'longest_inactive_days', 3],
  ['comeback_d', 'longest_inactive_days', 7],
  ['comeback_c', 'longest_inactive_days', 14],
  ['comeback_b', 'longest_inactive_days', 30],
  ['comeback_a', 'longest_inactive_days', 60],
  ['comeback_s', 'longest_inactive_days', 90],
  ['perfect_day_e', 'perfect_days', 3],
  ['perfect_day_d', 'perfect_days', 10],
  ['perfect_day_c', 'perfect_days', 25],
  ['perfect_day_b', 'perfect_days', 50],
  ['perfect_day_a', 'perfect_days', 100],
  ['perfect_day_s', 'perfect_days', 250],
  ['speed_e', 'instant_completions', 5],
  ['speed_d', 'instant_completions', 20],
  ['speed_c', 'instant_completions', 50],
  ['speed_b', 'instant_completions', 100],
  ['speed_a', 'instant_completions', 250],
  ['speed_s', 'instant_completions', 500],
]

export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const dayNumber = (key: string) => Date.parse(`${key}T00:00:00Z`) / DAY

function addDays(d: Date, n: number): Date {
  const r = new Date(d)
  r.setDate(r.getDate() + n)
  return r
}

/** Next due date strictly after `task.due_date` (local calendar days, same time of day). */
export function nextOccurrence(task: StoredTask, after?: Date): Date | null {
  const due = new Date(task.due_date ?? task.created_at)
  const threshold = after && after > due ? after : due
  // Start at the latest day that can still be on or before the threshold, then step forward.
  const wholeDays = Math.max(0, Math.floor((threshold.getTime() - due.getTime()) / DAY) - 1)

  if (task.recurrence_type === 'DAILY' || task.recurrence_type === 'CUSTOM') {
    const step = task.recurrence_type === 'DAILY' ? 1 : Math.max(1, Math.floor(task.recurrence_interval || 1))
    let n = Math.max(1, Math.floor(wholeDays / step)) * step
    while (addDays(due, n) <= threshold) n += step
    return addDays(due, n)
  }
  const days = task.recurrence_days ?? []
  if (!days.length) return null
  if (task.recurrence_type === 'WEEKLY') {
    for (let n = Math.max(1, wholeDays), i = 0; i < 10; n++, i++) {
      const d = addDays(due, n)
      if (d > threshold && days.includes((d.getDay() + 6) % 7)) return d // 0 = Monday
    }
  }
  if (task.recurrence_type === 'MONTHLY') {
    for (let m = 0; m < 24; m++) {
      const first = new Date(threshold.getFullYear(), threshold.getMonth() + m, 1)
      const last = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
      const targets = [...new Set(days.map((d) => (d === -1 ? last : Math.min(d, last))))].sort((a, b) => a - b)
      for (const day of targets) {
        const d = new Date(due)
        d.setFullYear(first.getFullYear(), first.getMonth(), day)
        if (d > threshold) return d
      }
    }
  }
  return null
}

/** Same parent, same id: two devices (or a retried write) can never create the next quest twice. */
export function childId(parent: number): number {
  let a = 0x811c9dc5, b = 0x01000193
  for (const c of `next:${parent}`) {
    a = Math.imul(a ^ c.charCodeAt(0), 0x01000193)
    b = Math.imul(b ^ c.charCodeAt(0), 0x5bd1e995) ^ (b >>> 13)
  }
  return (a >>> 0) * 0x100000 + ((b >>> 0) & 0xfffff)
}

export function buildNext(task: StoredTask, createdAt: Date, after?: Date): StoredTask | null {
  const due = nextOccurrence(task, after)
  if (!due) return null
  return {
    id: childId(task.id),
    title: task.title,
    description: task.description ?? null,
    status: 'TODO',
    importance: task.importance,
    exp_value: task.exp_value,
    due_date: due.toISOString(),
    goal_id: task.goal_id ?? null,
    is_recurring: true,
    recurrence_type: task.recurrence_type,
    recurrence_days: task.recurrence_days ?? null,
    recurrence_interval: task.recurrence_interval ?? null,
    created_at: createdAt.toISOString(),
  }
}

const MAX_CHAIN = 400

/**
 * What the always-on scheduler would have done while the app was closed: every missed quest goes
 * overdue at its due time, and a repeating one spawns its next occurrence, which can be missed too.
 */
export function overdueChanges(tasks: Map<number, StoredTask>, now: Date): StoredTask[] {
  const changed: StoredTask[] = []
  const iso = now.toISOString()
  for (const original of tasks.values()) {
    let task: StoredTask | null = original
    for (let i = 0; task && i < MAX_CHAIN; i++) {
      const missed = !!task.due_date && task.due_date < iso && (task.status === 'TODO' || task.status === 'IN_PROGRESS')
      if (!missed) {
        if (i > 0) changed.push(task)
        break
      }
      const due: Date = new Date(task.due_date!)
      changed.push({ ...task, status: 'OVERDUE', exp_penalty: task.exp_value, failed_at: task.due_date })
      const next: StoredTask | null = task.is_recurring ? buildNext(task, due, i === MAX_CHAIN - 2 ? now : undefined) : null
      task = next && !tasks.has(next.id) ? next : null
    }
  }
  return changed
}

export interface Progress {
  total_exp: number
  total_tasks_completed: number
  total_goals_completed: number
  early_bird_count: number
  night_owl_count: number
  instant_completions: number
  perfect_days: number
  current_streak: number
  longest_streak: number
  longest_inactive_days: number
  last_active_date: string | null
}

interface Outcome { at: string; kind: 'completed' | 'failed' | 'overdue' | 'cancelled'; exp: number; task: StoredTask }

export function outcomes(tasks: Iterable<StoredTask>): Outcome[] {
  const list: Outcome[] = []
  for (const task of tasks) {
    if (task.status === 'COMPLETED' && task.completed_at)
      list.push({ at: task.completed_at, kind: 'completed', exp: task.exp_earned ?? 0, task })
    else if ((task.status === 'OVERDUE' || task.status === 'FAILED') && task.failed_at)
      list.push({ at: task.failed_at, kind: task.status === 'FAILED' ? 'failed' : 'overdue', exp: -(task.exp_penalty ?? 0), task })
    else if (task.status === 'CANCELLED' && task.cancelled_at)
      list.push({ at: task.cancelled_at, kind: 'cancelled', exp: -(task.exp_penalty ?? 0), task })
  }
  return list.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.task.id - b.task.id))
}

export function computeProgress(tasks: Map<number, StoredTask>, goals: Iterable<StoredGoal>, now: Date): Progress {
  const p: Progress = {
    total_exp: 0, total_tasks_completed: 0, total_goals_completed: 0, early_bird_count: 0, night_owl_count: 0,
    instant_completions: 0, perfect_days: 0, current_streak: 0, longest_streak: 0, longest_inactive_days: 0,
    last_active_date: null,
  }
  for (const o of outcomes(tasks.values())) {
    p.total_exp = Math.max(0, p.total_exp + o.exp)
    if (o.kind !== 'completed') continue
    p.total_tasks_completed++
    const at = Date.parse(o.at)
    const tz = o.task.completed_tz ?? -new Date(at).getTimezoneOffset()
    const local = new Date(at + tz * 60_000).toISOString()
    const hour = Number(local.slice(11, 13))
    if (hour < 7) p.early_bird_count++
    if (hour >= 22) p.night_owl_count++
    const took = at - Date.parse(o.task.created_at)
    if (took >= 0 && took <= 1_800_000) p.instant_completions++
    const today = local.slice(0, 10)
    const gap = p.last_active_date ? dayNumber(today) - dayNumber(p.last_active_date) : null
    if (gap === null) p.current_streak = 1
    else if (gap === 1) p.current_streak++
    else if (gap > 1) {
      p.longest_inactive_days = Math.max(p.longest_inactive_days, gap)
      p.current_streak = 1
    }
    p.longest_streak = Math.max(p.longest_streak, p.current_streak)
    if (gap === null || gap > 0) p.last_active_date = today
  }
  // A streak that already missed a whole day is over.
  const today = dayKey(now)
  if (p.last_active_date && dayNumber(today) - dayNumber(p.last_active_date) > 1) p.current_streak = 0

  const days = new Map<string, boolean>()
  for (const t of tasks.values()) {
    if (!t.due_date) continue
    const key = dayKey(new Date(t.due_date))
    if (key < today) days.set(key, (days.get(key) ?? true) && t.status === 'COMPLETED')
  }
  for (const perfect of days.values()) if (perfect) p.perfect_days++
  for (const g of goals) if (g.is_done) p.total_goals_completed++
  return p
}

export function earnedBadges(p: Progress): string[] {
  return BADGE_RULES.filter(([, stat, needed]) => Number(p[stat]) >= needed).map(([id]) => id)
}

const metric = (current: number, previous: number): ComparisonMetric => {
  const change = previous ? ((current - previous) / Math.abs(previous)) * 100 : current ? 100 : 0
  const r2 = (n: number) => Math.round(n * 100) / 100
  return {
    current: r2(current), previous: r2(previous), change_percent: Math.round(change * 10) / 10,
    trend: change > 0 ? 'up' : change < 0 ? 'down' : 'neutral',
  }
}

export function computeStats(
  tasks: Map<number, StoredTask>, progress: Progress, accountCreated: Date, period: Period, now: Date,
): StatsData {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const account = new Date(accountCreated.getFullYear(), accountCreated.getMonth(), accountCreated.getDate())
  const accountAge = Math.max(0, dayNumber(dayKey(today)) - dayNumber(dayKey(account)))
  const monthly = period === 'all'
  const periodDays = monthly ? accountAge + 1 : parseInt(period)
  const start = monthly ? account : addDays(today, 1 - periodDays)
  const all = outcomes(tasks.values()).map((o) => ({ ...o, date: new Date(o.at) })).filter((o) => o.date <= now)

  const buckets = new Map<string, StatsData['timeline'][number]>()
  const bucketOf = (d: Date) => (monthly ? `${dayKey(d).slice(0, 7)}-01` : dayKey(d))
  for (let d = monthly ? new Date(start.getFullYear(), start.getMonth(), 1) : start; d <= today;
    d = monthly ? new Date(d.getFullYear(), d.getMonth() + 1, 1) : addDays(d, 1)) {
    buckets.set(bucketOf(d), { date: bucketOf(d), completed: 0, failed: 0, overdue: 0, cancelled: 0, net_exp: 0 })
  }
  const hours = Array.from({ length: 24 }, (_, hour) => ({ hour, count: 0 }))
  const total = { completed: 0, failed: 0, overdue: 0, cancelled: 0 }
  let net = 0
  for (const o of all) {
    if (o.date < start) continue
    const bucket = buckets.get(bucketOf(o.date))
    if (!bucket) continue
    bucket[o.kind]++
    bucket.net_exp += o.exp
    total[o.kind]++
    net += o.exp
    if (o.kind === 'completed') hours[o.date.getHours()].count++
  }
  const finished = total.completed + total.failed + total.overdue + total.cancelled
  const busiest = hours.reduce((best, h) => (h.count > best.count ? h : best), hours[0])

  const perDay = new Map<string, number>()
  for (const o of all) if (o.kind === 'completed') perDay.set(dayKey(o.date), (perDay.get(dayKey(o.date)) ?? 0) + 1)
  const heatmap: StatsData['activity_heatmap'] = []
  const heatStart = addDays(today, -Math.min(364, accountAge))
  for (let d = heatStart; d <= today; d = addDays(d, 1)) heatmap.push({ date: dayKey(d), count: perDay.get(dayKey(d)) ?? 0, intensity: 0 })
  const max = Math.max(0, ...heatmap.map((h) => h.count))
  for (const h of heatmap) if (h.count) h.intensity = Math.min(4, Math.max(1, Math.ceil((h.count * 4) / max)))

  const compare = (label: string, from: Date, prevFrom: Date): PeriodComparison => {
    const prevTo = new Date(Math.min(prevFrom.getTime() + (now.getTime() - from.getTime()), from.getTime() - 1))
    const sum = (a: Date, b: Date) => {
      const inside = all.filter((o) => o.date >= a && o.date <= b)
      const completed = inside.filter((o) => o.kind === 'completed').length
      return {
        completed, net: inside.reduce((n, o) => n + o.exp, 0),
        rate: inside.length ? (completed / inside.length) * 100 : 0,
        perDay: completed / (dayNumber(dayKey(b)) - dayNumber(dayKey(a)) + 1),
      }
    }
    const cur = sum(from, now), prev = sum(prevFrom, prevTo)
    return {
      period_label: label, tasks_completed: metric(cur.completed, prev.completed), net_exp: metric(cur.net, prev.net),
      completion_rate: metric(cur.rate, prev.rate), average_daily_tasks: metric(cur.perDay, prev.perDay),
    }
  }
  const count = (s: Status) => [...tasks.values()].filter((t) => t.status === s).length
  const y = now.getFullYear(), m = now.getMonth()
  return {
    account_created_at: dayKey(account),
    account_age_days: accountAge,
    timeline_granularity: monthly ? 'month' : 'day',
    timeline: [...buckets.values()],
    outcome_breakdown: total,
    pending_snapshot: { todo: count('TODO'), in_progress: count('IN_PROGRESS'), on_hold: count('ON_HOLD'), rescheduled: count('RESCHEDULED') },
    activity_heatmap: heatmap,
    time_of_day: hours,
    total_tasks_completed: total.completed,
    net_exp_change: net,
    completion_rate: finished ? Math.round((total.completed / finished) * 1000) / 10 : 0,
    average_tasks_per_day: Math.round((total.completed / periodDays) * 100) / 100,
    most_productive_hour: busiest.count ? busiest.hour : null,
    current_streak: progress.current_streak,
    longest_streak: progress.longest_streak,
    monthly_comparison: accountAge >= 60 ? compare('Monthly', new Date(y, m, 1), new Date(y, m - 1, 1)) : null,
    yearly_comparison: accountAge >= 365 ? compare('Yearly', new Date(y, 0, 1), new Date(y - 1, 0, 1)) : null,
  }
}
