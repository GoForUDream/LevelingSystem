import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { cancelTaskRequest, completeTaskRequest, fetchTasks } from '@/api/tasks'
import type { Task } from '@/components/QuestCard'
import { useAuth } from '@/contexts/AuthContext'
import { addDays, localDateKey, weekOf } from '@/lib/days'
import { LEVEL_UP_MS, levelUp, questCleared, questLost } from '@/lib/fx'
import { invalidateProgressQueries } from '@/lib/queryClient'

const ORDER = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'TRIVIAL']
const cardOf = (id: number) => document.querySelector<HTMLElement>(`[data-task-id="${id}"]`)

/** The quests of the selected week (and always of today), plus what can be done to them. */
export function useQuests(selected: Date, onBadges: (ids: string[]) => void) {
  const { revision, refreshUser } = useAuth()
  const { t } = useTranslation()
  const [tasks, setTasks] = useState<Task[]>([])
  const [busyId, setBusyId] = useState<number | null>(null)
  const weekKey = localDateKey(weekOf(selected)[0])

  const refresh = useCallback(async () => {
    const monday = new Date(`${weekKey}T00:00:00`), today = addDays(new Date(), 0)
    const from = monday < today ? monday : today
    const to = addDays(monday, 7) > addDays(today, 1) ? addDays(monday, 7) : addDays(today, 1)
    setTasks(await fetchTasks(from, new Date(to.getTime() - 1)))
  }, [weekKey])
  useEffect(() => { void refresh() }, [refresh, revision])

  const byDay = useMemo(() => {
    const days = new Map<string, Task[]>()
    for (const task of tasks) {
      const key = localDateKey(new Date(task.due_date!))
      days.set(key, [...(days.get(key) ?? []), task])
    }
    for (const list of days.values()) {
      list.sort((a, b) => ORDER.indexOf(a.importance) - ORDER.indexOf(b.importance) || (a.created_at ?? '').localeCompare(b.created_at ?? '') || a.id - b.id)
    }
    return days
  }, [tasks])

  const failed = (key: string, error: unknown) =>
    toast.error(t(key), { description: error instanceof Error && error.message ? error.message : t('common.tryAgain') })

  // The next card slides under the pointer, so a double click must not finish it too.
  const lastDone = useRef(0)
  const complete = async (task: Task) => {
    if (busyId || Date.now() - lastDone.current < 600) return
    setBusyId(task.id)
    try {
      const { level_up, new_badges } = await completeTaskRequest(task.id)
      lastDone.current = Date.now()
      if (level_up) window.dispatchEvent(new Event('level-soon'))
      const card = cardOf(task.id)
      if (card) questCleared(card, task.exp_value, task.importance)
      await Promise.all([refresh(), refreshUser(), invalidateProgressQueries()])
      if (level_up) setTimeout(() => levelUp(level_up), 1300)
      if (new_badges?.length) setTimeout(() => onBadges(new_badges), level_up ? LEVEL_UP_MS + 1500 : 1300)
    } catch (error) {
      failed('tasks.completeFailed', error)
    } finally { setBusyId(null) }
  }

  const cancel = async (task: Task, skipOnly: boolean) => {
    setBusyId(task.id)
    try {
      await cancelTaskRequest(task.id, skipOnly)
      questLost(cardOf(task.id))
      await new Promise((r) => setTimeout(r, 300))
      await Promise.all([refresh(), refreshUser(), invalidateProgressQueries()])
      const penalty = Math.floor(task.exp_value / 5)
      toast(t(skipOnly ? 'tasks.questSkipped' : 'tasks.questCancelled'), { description: t(skipOnly ? 'tasks.questSkippedDesc' : 'tasks.questCancelledDesc', { penalty }) })
      return true
    } catch (error) {
      failed('tasks.cancelFailed', error)
      return false
    } finally { setBusyId(null) }
  }

  return { byDay, busyId, refresh, complete, cancel }
}

/** Cards that move to a new place glide there instead of jumping. */
export function useGlide(deps: unknown) {
  const list = useRef<HTMLDivElement>(null)
  const places = useRef(new Map<string, number>())
  useEffect(() => {
    const before = places.current, after = new Map<string, number>()
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    list.current?.querySelectorAll<HTMLElement>('[data-task-id]').forEach((el) => {
      const id = el.dataset.taskId!, top = el.offsetTop
      after.set(id, top)
      const moved = (before.get(id) ?? top) - top
      if (moved && !still) el.animate([{ transform: `translateY(${moved}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' })
    })
    places.current = after
  }, [deps])
  return list
}
