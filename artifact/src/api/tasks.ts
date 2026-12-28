import type { Task } from '@/components/QuestCard'
import type { LevelUp } from '@/lib/fx'
import { apiFetch } from '@/lib/utils'

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await apiFetch(url, init)
  const data = await response.json()
  if (!response.ok) throw new Error(data.detail)
  return data
}

export async function fetchTasks(from: Date, to: Date): Promise<Task[]> {
  const query = new URLSearchParams({ start_date: from.toISOString(), end_date: to.toISOString() })
  return (await request<{ items: Task[] }>(`/api/tasks/range/page?${query}`)).items
}
export const completeTaskRequest = (id: number) =>
  request<{ new_badges?: string[]; level_up?: LevelUp | null }>(`/api/tasks/${id}/complete`, { method: 'POST' })
export const cancelTaskRequest = (id: number, skipOnly: boolean) =>
  request<unknown>(`/api/tasks/${id}/cancel?skip_only=${skipOnly}`, { method: 'POST' })
