import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Flag, Pencil, Plus, Trash2 } from 'lucide-react'
import CreateGoalModal from '@/components/CreateGoalModal'
import { PageTitle } from '@/components/Shell'
import { RANK_COLORS } from '@/lib/fx'
import { useGoalsController } from '@/hooks/useGoalsController'
import { getGoalDeadline } from '@/lib/goalDate'
import { apiFetch } from '@/lib/utils'
import type { GoalSummary } from '@/types/goal'

const COLOR: Record<string, string> = { S: RANK_COLORS.CRITICAL, A: RANK_COLORS.HIGH, B: RANK_COLORS.MEDIUM, C: RANK_COLORS.LOW, D: RANK_COLORS.TRIVIAL }
interface Milestone { title: string; total_count: number; completed_count: number }

function GoalCard({ goal, index, onToggle, onEdit, onDelete }: { goal: GoalSummary; index: number; onToggle: () => void; onEdit: () => void; onDelete: () => void }) {
  const { t } = useTranslation()
  const [steps, setSteps] = useState<Milestone[]>([])
  const [asking, setAsking] = useState(false)
  useEffect(() => {
    void apiFetch(`/api/goals/${goal.id}/milestones/page`).then((r) => r.json()).then((page) => setSteps(page.items))
  }, [goal])
  const deadline = getGoalDeadline(goal.end_date)
  const percent = goal.total_task_count ? Math.round((goal.completed_task_count / goal.total_task_count) * 100) : goal.is_done ? 100 : 0

  return (
    <article className={`goal sys open-panel ${goal.is_done ? 'is-done' : ''}`} style={{ '--q': COLOR[goal.rank], '--i': Math.min(index, 8) } as React.CSSProperties}>
      <div className="flex items-start gap-4">
        <span className="quest-rank num">{goal.rank}</span>
        <div className="flex-1 min-w-0">
          <h2 className="text-lg font-bold leading-snug wrap-anywhere">{goal.title}</h2>
          {goal.is_done ? <p className="goal-date text-emerald-300"><Check size={14} /> {t('goals.done')}</p> : deadline && (
            <p className={`goal-date ${deadline.key === 'overdue' ? 'text-sl-red' : ''}`}><Flag size={14} /> {t(`goals.${deadline.key}`, { days: deadline.diff })}</p>
          )}
        </div>
        <b className="num text-3xl" style={{ color: 'var(--q)' }}>{percent}%</b>
      </div>
      <div className="goal-bar"><i style={{ width: `${percent}%` }} /></div>
      {goal.description && <p className="text-sl-silver-muted wrap-anywhere">{goal.description}</p>}
      {steps.length ? (
        <ul className="goal-steps">
          {steps.map((s) => (
            <li key={s.title} className={s.completed_count === s.total_count ? 'ok' : ''}><span>{s.title}</span><b className="num">{s.completed_count}/{s.total_count}</b></li>
          ))}
        </ul>
      ) : <p className="text-sm text-sl-silver-dark">{t('goals.noTasks')}</p>}
      <div className="flex items-center gap-2 mt-auto pt-2">
        <button className="chip-btn flex-1" onClick={onToggle}>{t(goal.is_done ? 'goals.markIncomplete' : 'goals.markComplete')}</button>
        <button className="icon-btn" onClick={onEdit} aria-label={t('common.edit')}><Pencil size={16} /></button>
        {asking ? <button className="chip-btn danger" autoFocus onBlur={() => setAsking(false)} onClick={onDelete}>{t('goals.confirmDelete')}</button>
          : <button className="icon-btn danger" onClick={() => setAsking(true)} aria-label={t('common.delete')}><Trash2 size={16} /></button>}
      </div>
    </article>
  )
}

export default function GoalsPage() {
  const { t } = useTranslation()
  const { goals, isLoading, fetchGoals, toggleGoal, deleteGoal } = useGoalsController()
  const [modal, setModal] = useState<{ edit: GoalSummary | null } | null>(null)
  return (
    <>
      <PageTitle title={t('goals.title')} note={t('goals.note')}>
        <button className="primary-btn" onClick={() => setModal({ edit: null })}><Plus size={18} strokeWidth={2.6} /> {t('goals.newGoal')}</button>
      </PageTitle>
      {!isLoading && !goals.length && <p className="board-empty sys open-panel">{t('goals.empty')}</p>}
      <div className="goal-grid">
        {goals.map((g, i) => <GoalCard key={g.id} goal={g} index={i} onToggle={() => void toggleGoal(g.id)} onEdit={() => setModal({ edit: g })} onDelete={() => void deleteGoal(g.id)} />)}
      </div>
      <CreateGoalModal isOpen={!!modal} editGoal={modal?.edit} onClose={() => setModal(null)} onGoalSaved={() => void fetchGoals()} />
    </>
  )
}
