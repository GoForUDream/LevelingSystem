import { useTranslation } from 'react-i18next'
import { AlertTriangle, Check, Pencil, Repeat, Target, X } from 'lucide-react'
import { RANK_THEME } from '@/constants/rankTheme'
import { RANK_COLORS } from '@/lib/fx'
import type { TaskImportance } from '@/types/task'

export interface Task {
  id: number
  title: string
  description: string | null
  status: string
  importance: string
  exp_value: number
  exp_earned: number | null
  exp_penalty?: number | null
  due_date: string | null
  is_recurring: boolean
  recurrence_type: string | null
  recurrence_days: string | null
  recurrence_interval: number | null
  goal_id: number | null
  created_at?: string
  completed_at?: string | null
  failed_at?: string | null
  cancelled_at?: string | null
}

interface Props {
  task: Task
  goal?: string
  index: number
  future: boolean
  busy: boolean
  onComplete: (task: Task) => void
  onCancel: (task: Task) => void
  onEdit: (task: Task) => void
}

/** True just after the event, so entrance effects play once and not on every redraw. */
const justNow = (at?: string | null) => !!at && Date.now() - Date.parse(at) < 2000

export function QuestCard({ task, goal, index, future, busy, onComplete, onCancel, onEdit }: Props) {
  const { t } = useTranslation()
  return (
    <article data-task-id={task.id} style={{ '--q': RANK_COLORS[task.importance], '--i': Math.min(index, 8) } as React.CSSProperties}
      className={`quest sys ${task.importance === 'CRITICAL' ? 'quest-s' : ''} ${justNow(task.created_at) ? 'quest-new' : ''}`}>
      <span className="quest-rank num" aria-label={t('tasks.rankLabel', { rank: RANK_THEME[task.importance as TaskImportance].label })}>{RANK_THEME[task.importance as TaskImportance].label}</span>
      <div className="quest-body">
        <h3>{task.title}</h3>
        {task.description && <p>{task.description}</p>}
        <div className="quest-meta">
          <b className="num">+{task.exp_value} EXP</b>
          {task.is_recurring && <span><Repeat size={13} /> {t(`tasks.recurrence.${(task.recurrence_type ?? 'CUSTOM').toLowerCase()}`)}</span>}
          {goal && <span><Target size={13} /> {goal}</span>}
        </div>
      </div>
      <div className="quest-side">
        <button className="icon-btn" onClick={() => onEdit(task)} aria-label={t('common.edit')} title={t('common.edit')}><Pencil size={16} /></button>
        {!future && <button className="icon-btn danger" onClick={() => onCancel(task)} disabled={busy} aria-label={t('common.cancel')} title={t('common.cancel')}><X size={18} /></button>}
      </div>
      {!future && (
        <button className="quest-done-btn" onClick={() => onComplete(task)} disabled={busy} aria-label={t('tasks.complete')} title={t('tasks.complete')}>
          {busy ? <span className="spinner" /> : <Check size={26} strokeWidth={2.6} />}
        </button>
      )}
    </article>
  )
}

export function ClosedQuest({ task, index }: { task: Task; index: number }) {
  const { t } = useTranslation()
  const done = task.status === 'COMPLETED', overdue = task.status === 'OVERDUE'
  const fresh = justNow(task.completed_at ?? task.cancelled_at)
  return (
    <article className={`closed ${done ? 'is-done' : overdue ? 'is-overdue' : 'is-cancelled'} ${fresh ? 'is-fresh' : ''}`} style={{ '--i': Math.min(index, 8) } as React.CSSProperties}>
      {done ? <Check size={18} strokeWidth={3} /> : overdue ? <AlertTriangle size={18} /> : <X size={18} />}
      <span className="closed-title" data-text={task.title}>{task.title}</span>
      {!done && <small>{t(overdue ? 'goals.overdue' : 'quests.cancelled')}</small>}
      <b className="num">{done ? `+${task.exp_earned ?? task.exp_value}` : `-${task.exp_penalty ?? 0}`}</b>
    </article>
  )
}
