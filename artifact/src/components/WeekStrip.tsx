import { useTranslation } from 'react-i18next'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import type { Task } from '@/components/QuestCard'
import { addDays, localDateKey, weekOf } from '@/lib/days'

interface Props { selected: Date; onSelect: (day: Date) => void; byDay: Map<string, Task[]> }

export default function WeekStrip({ selected, onSelect, byDay }: Props) {
  const { t, i18n } = useTranslation()
  const locale = i18n.language.startsWith('vi') ? 'vi-VN' : 'en-US'
  const today = localDateKey(new Date()), current = localDateKey(selected)
  return (
    <section className="week open-panel" style={{ '--i': 1 } as React.CSSProperties}>
      <div className="flex items-center gap-1 mb-2.5">
        <label className="week-month">
          <CalendarDays size={17} />
          <span>{selected.toLocaleDateString(locale, { month: 'long', year: 'numeric' })}</span>
          <input type="date" value={current} aria-label={t('week.pick')} onClick={(e) => { try { e.currentTarget.showPicker() } catch { /* the field itself still works */ } }}
            onChange={(e) => { const [y, m, d] = e.target.value.split('-').map(Number); if (y > 2000) onSelect(new Date(y, m - 1, d)) }} />
        </label>
        <span className="flex-1" />
        {current !== today && <button className="chip-btn" onClick={() => onSelect(new Date())}>{t('header.today')}</button>}
        <button className="icon-btn" aria-label={t('week.prev')} onClick={() => onSelect(addDays(selected, -7))}><ChevronLeft size={20} /></button>
        <button className="icon-btn" aria-label={t('week.next')} onClick={() => onSelect(addDays(selected, 7))}><ChevronRight size={20} /></button>
      </div>
      <div className="week-days">
        {weekOf(selected).map((day) => {
          const key = localDateKey(day), tasks = byDay.get(key) ?? []
          const done = tasks.filter((q) => q.status === 'COMPLETED').length
          const missed = tasks.some((q) => q.status === 'OVERDUE')
          return (
            <button key={key} onClick={() => onSelect(day)} aria-pressed={key === current}
              className={`day ${key === today ? 'is-today' : ''} ${key < today ? 'is-past' : ''} ${missed ? 'is-missed' : ''}`}>
              <span>{day.toLocaleDateString(locale, { weekday: 'short' })}</span>
              <b className="num">{day.getDate()}</b>
              <i>{tasks.length > 0 && <u style={{ width: `${(done / tasks.length) * 100}%` }} />}</i>
              <small>{tasks.length ? `${done}/${tasks.length}` : '\u00a0'}</small>
            </button>
          )
        })}
      </div>
    </section>
  )
}
