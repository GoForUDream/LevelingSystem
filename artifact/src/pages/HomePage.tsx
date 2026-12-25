import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronDown, Plus } from 'lucide-react'
import BadgeUnlockModal from '@/components/BadgeUnlockModal'
import CancelRecurringModal from '@/components/CancelRecurringModal'
import TaskModal from '@/components/CreateTaskModal'
import { ClosedQuest, QuestCard, type Task } from '@/components/QuestCard'
import StatusPanel from '@/components/StatusPanel'
import WeekStrip from '@/components/WeekStrip'
import { getBadgeDisplayInfo } from '@/constants/achievements'
import { useAuth } from '@/contexts/AuthContext'
import { useGlide, useQuests } from '@/hooks/useQuests'
import { localDateKey } from '@/lib/days'
import { apiFetch } from '@/lib/utils'

const isClosed = (q: Task) => ['COMPLETED', 'OVERDUE', 'CANCELLED', 'FAILED'].includes(q.status)
const SHOWN_CLOSED = 4

export default function HomePage() {
  const { t, i18n } = useTranslation()
  const { revision } = useAuth()
  const [selected, setSelected] = useState(() => new Date())
  const [badges, setBadges] = useState<string[]>([])
  const [modal, setModal] = useState<{ edit: Task | null } | null>(null)
  const [cancelling, setCancelling] = useState<Task | null>(null)
  const [showAll, setShowAll] = useState(false)
  const [goals, setGoals] = useState<Map<number, string>>(new Map())
  const { byDay, busyId, refresh, complete, cancel } = useQuests(selected, (ids) => setBadges((q) => [...q, ...ids]))

  useEffect(() => {
    void apiFetch('/api/goals').then((r) => r.json()).then((list: { id: number; title: string }[]) => setGoals(new Map(list.map((g) => [g.id, g.title]))))
  }, [revision])

  const key = localDateKey(selected), today = localDateKey(new Date())
  const quests = useMemo(() => byDay.get(key) ?? [], [byDay, key])
  const open = quests.filter((q) => !isClosed(q))
  const closed = quests.filter(isClosed).sort((a, b) => Number(b.status === 'OVERDUE') - Number(a.status === 'OVERDUE'))
  const list = useGlide(quests)
  const todays = byDay.get(today) ?? []
  const expToday = todays.reduce((n, q) => n + (q.exp_earned ?? 0) - (q.exp_penalty ?? 0), 0)
  const past = key < today, future = key > today

  const heading = key === today ? t('quests.today')
    : selected.toLocaleDateString(i18n.language.startsWith('vi') ? 'vi-VN' : 'en-US', { weekday: 'long', day: 'numeric', month: 'long' })
  const empty = past ? t('quests.emptyPast') : quests.length ? t('quests.allDone') : future ? t('quests.emptyFuture') : t('quests.emptyToday')

  return (
    <div className="home">
      <StatusPanel done={todays.filter((q) => q.status === 'COMPLETED').length} total={todays.length} open={todays.filter((q) => !isClosed(q)).length} expToday={expToday} />
      <div className="min-w-0">
        <WeekStrip selected={selected} onSelect={(day) => { setSelected(day); setShowAll(false) }} byDay={byDay} />
        <section key={key} className="board open-panel" style={{ '--i': 2 } as React.CSSProperties}>
          <div className="board-head">
            <h1>{heading}</h1>
            {!past && <button className="primary-btn" onClick={() => setModal({ edit: null })}><Plus size={18} strokeWidth={2.6} /> <span className="max-[760px]:hidden">{t('quests.add')}</span><span className="min-[761px]:hidden">{t('quests.addShort')}</span></button>}
          </div>
          <div ref={list} className="space-y-3">
            {open.map((q, i) => (
              <QuestCard key={q.id} task={q} index={i} goal={q.goal_id ? goals.get(q.goal_id) : undefined} future={future} busy={busyId === q.id}
                onComplete={(task) => void complete(task)} onEdit={(task) => setModal({ edit: task })}
                onCancel={(task) => (task.is_recurring ? setCancelling(task) : void cancel(task, false))} />
            ))}
            {!open.length && <p className={`board-empty sys ${quests.length && !past ? 'is-clear' : ''}`}>{empty}</p>}
          </div>
          {closed.length > 0 && (
            <div className="mt-6 space-y-1.5">
              {(showAll ? closed : closed.slice(0, SHOWN_CLOSED)).map((q, i) => <ClosedQuest key={q.id} task={q} index={i} />)}
              {closed.length > SHOWN_CLOSED && (
                <button className="chip-btn mt-2" onClick={() => setShowAll(!showAll)}>
                  {showAll ? t('quests.less') : t('quests.more', { count: closed.length - SHOWN_CLOSED })}
                  <ChevronDown size={15} className={showAll ? 'rotate-180' : ''} />
                </button>
              )}
            </div>
          )}
        </section>
      </div>

      <TaskModal isOpen={!!modal} editTask={modal?.edit} onClose={() => setModal(null)} selectedDate={selected} onTaskSaved={() => void refresh()} />
      <BadgeUnlockModal isOpen={badges.length > 0} badge={badges.length ? getBadgeDisplayInfo(badges[0]) : null} onClose={() => setBadges((q) => q.slice(1))} />
      <CancelRecurringModal isOpen={!!cancelling} taskTitle={cancelling?.title ?? ''} expPenalty={Math.floor((cancelling?.exp_value ?? 0) / 5)}
        isLoading={!!cancelling && busyId === cancelling.id} onClose={() => setCancelling(null)}
        onSkipOnce={() => { const q = cancelling!; void cancel(q, true).then((ok) => ok && setCancelling(null)) }}
        onCancelAll={() => { const q = cancelling!; void cancel(q, false).then((ok) => ok && setCancelling(null)) }} />
    </div>
  )
}
