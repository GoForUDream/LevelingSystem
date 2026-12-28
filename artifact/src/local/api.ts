// Answers the same requests the FastAPI backend did, from the local store.
import type { Period } from '@/types/stats'
import {
  buildNext, computeProgress, computeStats, earnedBadges, IMPORTANCE_EXP, levelFromExp, levelProgress, overdueChanges,
  type StoredGoal, type StoredTask,
} from './engine'
import {
  docForNewTask, exclusive, getDocs, isDocId, readGoals, readProfile, readTasks, replaceAll, save, type Docs, type Json,
} from './store'

class HttpError extends Error {
  readonly status: number
  constructor(status: number, message: string) { super(message); this.status = status }
}

export const NAME_MAX = 24
const openedAt = new Date()
function accountCreated(tasks: Map<number, StoredTask>, goals: StoredGoal[]): Date {
  let first = openedAt.toISOString()
  for (const x of [...tasks.values(), ...goals]) if (x.created_at < first) first = x.created_at
  return new Date(first)
}

let lastId = 0
function newId(): number {
  lastId = Math.max(lastId + 1, Date.now() * 1000 + Math.floor(Math.random() * 1000))
  return lastId
}

const isOpen = (t: StoredTask) => !['COMPLETED', 'CANCELLED', 'FAILED', 'OVERDUE'].includes(t.status)
const goalTasks = (tasks: Map<number, StoredTask>, id: number) =>
  [...tasks.values()].filter((t) => t.goal_id === id && t.status !== 'OVERDUE' && t.status !== 'CANCELLED')

function taskOut(t: StoredTask, liveGoals: Set<number>) {
  return {
    description: null, exp_earned: null, exp_penalty: null, is_recurring: false, recurrence_type: null,
    recurrence_interval: null, due_date: null, ...t,
    goal_id: t.goal_id && liveGoals.has(t.goal_id) ? t.goal_id : null,
    recurrence_days: t.recurrence_days ? JSON.stringify(t.recurrence_days) : null,
  }
}

/** Save changed tasks, latest week first, so a repeating quest's successor exists before its parent closes. */
async function saveTasks(changed: StoredTask[]) {
  const { tasks, home } = readTasks()
  const patches = new Map<string, Json>()
  for (const t of changed) {
    const before = tasks.get(t.id) as unknown as Json | undefined
    const fields: Json = {}
    for (const [k, v] of Object.entries(t)) {
      if (before ? JSON.stringify(before[k] ?? null) !== JSON.stringify(v ?? null) : v !== null && v !== undefined) fields[k] = v ?? null
    }
    if (!Object.keys(fields).length) continue
    const id = home.get(t.id) ?? docForNewTask(t.due_date ?? t.created_at)
    const patch = (patches.get(id) ?? { tasks: {} }) as { tasks: Json }
    patch.tasks[t.id] = fields
    patches.set(id, patch)
  }
  const week = (id: string) => parseInt(id.slice(1))
  await save([...patches].sort(([a], [b]) => week(b) - week(a)))
}

/** Record badges that have just been earned; returns their ids. */
async function unlockBadges(): Promise<string[]> {
  const { tasks } = readTasks()
  const have = readProfile().badges ?? {}
  const fresh = earnedBadges(computeProgress(tasks, readGoals(), new Date())).filter((id) => !have[id])
  if (fresh.length) {
    const at = new Date().toISOString()
    await save([['profile', { badges: Object.fromEntries(fresh.map((id) => [id, at])) }]])
  }
  return fresh
}

async function settle(): Promise<boolean> {
  const changed = overdueChanges(readTasks().tasks, new Date())
  if (changed.length) {
    await saveTasks(changed)
    const missed = changed.filter((t) => t.status === 'OVERDUE')
    if (missed.length) dispatchEvent(new CustomEvent('penalty', { detail: { count: missed.length, exp: missed.reduce((n, t) => n + t.exp_value, 0) } }))
  }
  return (await unlockBadges()).length > 0 || changed.length > 0
}

/** Mark missed quests, create their successors and record perfect days. True if anything changed. */
export const catchUp = () => exclusive(settle)

function text(value: unknown, max: number, required: boolean): string | null {
  const s = typeof value === 'string' ? value.trim() : ''
  if (!s && required) throw new HttpError(422, 'Title is required')
  if (s.length > max) throw new HttpError(422, `Text is longer than ${max} characters`)
  return s || null
}

function recurrence(b: Json): Partial<StoredTask> {
  if (!b.is_recurring) return { is_recurring: false, recurrence_type: null, recurrence_days: null, recurrence_interval: null }
  const type = String(b.recurrence_type)
  const days = Array.isArray(b.recurrence_days) ? (b.recurrence_days as number[]) : null
  if (!['DAILY', 'WEEKLY', 'MONTHLY', 'CUSTOM'].includes(type)) throw new HttpError(422, 'Unknown recurrence')
  if ((type === 'WEEKLY' || type === 'MONTHLY') && !days?.length) throw new HttpError(422, 'Pick at least one day')
  const interval = Number(b.recurrence_interval)
  if (type === 'CUSTOM' && !(Number.isInteger(interval) && interval >= 1 && interval <= 365)) throw new HttpError(422, 'Interval must be 1 to 365 days')
  return {
    is_recurring: true, recurrence_type: type,
    recurrence_days: type === 'WEEKLY' || type === 'MONTHLY' ? days : null,
    recurrence_interval: type === 'CUSTOM' ? interval : null,
  }
}

function read(path: string, q: URLSearchParams): unknown {
  const { tasks } = readTasks()
  const allGoals = readGoals()
  const goals = allGoals.filter((g) => !g.deleted)
  const live = new Set(goals.map((g) => g.id))
  const progress = computeProgress(tasks, allGoals, new Date())

  if (path === '/api/auth/me') {
    return {
      id: 1, email: null, name: readProfile().name || 'Player', avatar_url: null, language: readProfile().language ?? null,
      total_exp: progress.total_exp, level: levelFromExp(progress.total_exp), level_progress: levelProgress(progress.total_exp),
      created_at: accountCreated(tasks, allGoals).toISOString(),
    }
  }
  if (path === '/api/tasks/range/page') {
    const from = q.get('start_date')!, to = q.get('end_date')!
    const items = [...tasks.values()].filter((t) => t.due_date && t.due_date >= from && t.due_date <= to)
    return { items: items.map((t) => taskOut(t, live)), next_cursor: null, has_more: false }
  }
  const newestFirst = goals.sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
  if (path === '/api/goals') return newestFirst
  if (path === '/api/goals/page') {
    const items = newestFirst.map((g) => {
      const linked = goalTasks(tasks, g.id)
      const done = linked.filter((t) => t.status === 'COMPLETED').length
      return { ...g, description: g.description ?? null, total_task_count: linked.length, completed_task_count: done, incomplete_task_count: linked.length - done }
    })
    return { items, next_cursor: null, has_more: false }
  }
  const milestones = path.match(/^\/api\/goals\/(\d+)\/milestones\/page$/)
  if (milestones) {
    const byTitle = new Map<string, { title: string; total_count: number; completed_count: number }>()
    for (const t of goalTasks(tasks, Number(milestones[1])).sort((a, b) => (a.created_at < b.created_at ? -1 : 1))) {
      const m = byTitle.get(t.title) ?? { title: t.title, total_count: 0, completed_count: 0 }
      m.total_count++
      if (t.status === 'COMPLETED') m.completed_count++
      byTitle.set(t.title, m)
    }
    return { items: [...byTitle.values()], next_cursor: null, has_more: false }
  }
  if (path === '/api/achievements') {
    const unlocked = Object.entries(readProfile().badges ?? {}).map(([badge_id, unlocked_at]) => ({ badge_id, unlocked_at }))
    return { stats: progress, unlocked }
  }
  if (path === '/api/stats') {
    return computeStats(tasks, progress, accountCreated(tasks, allGoals), (q.get('period') ?? '30d') as Period, new Date())
  }
  throw new HttpError(404, 'Not found')
}

async function write(method: string, path: string, q: URLSearchParams, b: Json): Promise<unknown> {
  if (path === '/api/auth/settings') {
    const change: Json = {}
    if (b.language) change.language = b.language === 'vi' ? 'vi' : 'en'
    if (b.name !== undefined) change.name = text(b.name, NAME_MAX, true)
    await save([['profile', change]])
    return {}
  }
  await settle()
  const now = new Date()
  const { tasks } = readTasks()
  const goals = new Map(readGoals().filter((g) => !g.deleted).map((g) => [g.id, g]))

  if (path === '/api/tasks' && method === 'POST') {
    const importance = String(b.importance)
    if (!(importance in IMPORTANCE_EXP)) throw new HttpError(422, 'Unknown rank')
    const task: StoredTask = {
      id: newId(), title: text(b.title, 255, true)!, description: text(b.description, 4000, false), status: 'TODO',
      importance, exp_value: IMPORTANCE_EXP[importance], due_date: String(b.due_date),
      goal_id: goals.has(Number(b.goal_id)) ? Number(b.goal_id) : null, created_at: now.toISOString(), ...recurrence(b),
    }
    await saveTasks([task])
    return task
  }
  const taskPath = path.match(/^\/api\/tasks\/(\d+)(?:\/(complete|cancel))?$/)
  if (taskPath) {
    const task = tasks.get(Number(taskPath[1]))
    if (!task) throw new HttpError(404, 'Task not found')
    const action = taskPath[2]
    if (!action && method === 'PATCH') {
      if (!isOpen(task)) throw new HttpError(400, 'Finished tasks cannot be edited')
      const importance = String(b.importance)
      if (!(importance in IMPORTANCE_EXP)) throw new HttpError(422, 'Unknown rank')
      const next = {
        ...task, title: text(b.title, 255, true)!, description: text(b.description, 4000, false), importance,
        exp_value: IMPORTANCE_EXP[importance], goal_id: goals.has(Number(b.goal_id)) ? Number(b.goal_id) : null, ...recurrence(b),
      }
      await saveTasks([next])
      return next
    }
    if (action === 'complete') {
      if (task.status === 'COMPLETED') return { new_badges: [] }
      if (!isOpen(task)) throw new HttpError(400, `Cannot complete a ${task.status.toLowerCase()} task`)
      const before = levelProgress(computeProgress(tasks, [], now).total_exp)
      const next = task.is_recurring ? buildNext(task, now) : null
      await saveTasks([
        { ...task, status: 'COMPLETED', completed_at: now.toISOString(), completed_tz: -now.getTimezoneOffset(), exp_earned: task.exp_value },
        ...(next && !tasks.has(next.id) ? [next] : []),
      ])
      const after = levelProgress(computeProgress(readTasks().tasks, [], now).total_exp)
      return { new_badges: await unlockBadges(), level_up: after.level > before.level
        ? { from: before.level, level: after.level, rank_title: after.rank_title, new_rank: after.rank_title !== before.rank_title } : null }
    }
    if (action === 'cancel') {
      if (task.status === 'CANCELLED') return {}
      if (!isOpen(task)) throw new HttpError(400, `Cannot cancel a ${task.status.toLowerCase()} task`)
      const next = q.get('skip_only') === 'true' && task.is_recurring ? buildNext(task, now) : null
      await saveTasks([
        { ...task, status: 'CANCELLED', cancelled_at: now.toISOString(), exp_penalty: Math.floor(task.exp_value / 5) },
        ...(next && !tasks.has(next.id) ? [next] : []),
      ])
      return {}
    }
  }

  const saveGoal = (id: number, fields: Json) => save([['goals', { goals: { [id]: { ...fields, updated_at: now.toISOString() } } }]])
  const goalFields = (): Json => {
    const start = String(b.start_date), end = String(b.end_date)
    if (!(Date.parse(end) >= Date.parse(start))) throw new HttpError(422, 'The end date is before the start date')
    if (!'SABCD'.includes(String(b.rank))) throw new HttpError(422, 'Unknown rank')
    return { title: text(b.title, 255, true), description: text(b.description, 4000, false), rank: b.rank, start_date: start, end_date: end }
  }
  if (path === '/api/goals' && method === 'POST') {
    const id = newId()
    await saveGoal(id, { id, ...goalFields(), is_done: false, created_at: now.toISOString() })
    return { id }
  }
  const goalPath = path.match(/^\/api\/goals\/(\d+)(\/toggle)?$/)
  if (goalPath) {
    const goal = goals.get(Number(goalPath[1]))
    if (!goal) throw new HttpError(404, 'Goal not found')
    if (goalPath[2]) {
      if (!goal.is_done && goalTasks(tasks, goal.id).some((t) => t.status !== 'COMPLETED')) throw new HttpError(400, 'Complete all goal tasks first')
      await saveGoal(goal.id, { is_done: !goal.is_done })
      return { new_badges: await unlockBadges() }
    }
    if (method === 'PATCH') { await saveGoal(goal.id, goalFields()); return {} }
    if (method === 'DELETE') { await saveGoal(goal.id, { deleted: true }); return {} }
  }
  throw new HttpError(404, 'Not found')
}

export async function localFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const url = new URL(input, 'http://local')
  const method = init.method ?? 'GET'
  try {
    const result = method === 'GET'
      ? read(url.pathname, url.searchParams)
      : await exclusive(() => write(method, url.pathname, url.searchParams, init.body ? JSON.parse(String(init.body)) : {}))
    return Response.json(result)
  } catch (e) {
    if (!(e instanceof HttpError)) console.error(e)
    const code = (e as { code?: string }).code
    const detail = code === 'quota_exceeded' ? 'Storage is full' : e instanceof HttpError ? e.message : ''
    return Response.json({ detail }, { status: e instanceof HttpError ? e.status : 503 })
  }
}

// ---- backup ----

export function exportBackup(): string {
  return JSON.stringify({ app: 'leveling-system', version: 1, exported_at: new Date().toISOString(), data: Object.fromEntries(getDocs()) })
}

/** Throws if the file is not one of this app's backups. */
export function parseBackup(raw: string): { docs: Docs; taskCount: number; exportedAt: string } {
  const file = JSON.parse(raw)
  if (file?.app !== 'leveling-system' || file.version !== 1 || typeof file.data !== 'object') throw new Error('Not a backup')
  const docs: Docs = new Map(Object.entries(file.data as Record<string, Json>))
  for (const id of docs.keys()) if (!isDocId(id)) throw new Error('Unknown document')
  const { tasks } = readTasks(docs)
  for (const t of tasks.values()) {
    const ok = Number.isSafeInteger(t.id) && typeof t.title === 'string' && t.importance in IMPORTANCE_EXP && Number.isFinite(t.exp_value)
      && !Number.isNaN(Date.parse(t.created_at)) && (!t.due_date || !Number.isNaN(Date.parse(t.due_date)))
    if (!ok) throw new Error('Damaged task')
  }
  return { docs, taskCount: tasks.size, exportedAt: String(file.exported_at) }
}

export const restoreBackup = (docs: Docs) => exclusive(async () => { await replaceAll(docs); await settle() })
