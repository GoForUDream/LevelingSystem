import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { X } from 'lucide-react'
import { hero, type Penalty } from '@/lib/fx'

/** Says once, in red, what missed quests have just cost. */
export default function PenaltyAlert({ ready }: { ready: boolean }) {
  const { t } = useTranslation()
  const [penalty, setPenalty] = useState<Penalty | null>(null)
  useEffect(() => {
    const show = (e: Event) => setPenalty((e as CustomEvent<Penalty>).detail)
    window.addEventListener('penalty', show)
    return () => window.removeEventListener('penalty', show)
  }, [])
  useEffect(() => {
    if (!penalty || !ready) return
    setTimeout(() => hero({ move: 'hurt' }), 700)
    const timer = setTimeout(() => setPenalty(null), 9000)
    return () => clearTimeout(timer)
  }, [penalty, ready])

  if (!penalty || !ready) return null
  return (
    <div role="alert" className="penalty sys">
      <div className="penalty-noise" aria-hidden="true" />
      <div className="relative">
        <p className="penalty-title" data-text={t('penalty.title')}>{t('penalty.title')}</p>
        <p className="mt-1 text-sl-silver">{t('penalty.text', { count: penalty.count })}</p>
      </div>
      <p className="relative num text-3xl text-sl-red whitespace-nowrap">-{penalty.exp.toLocaleString()} EXP</p>
      <button onClick={() => setPenalty(null)} aria-label={t('common.close')} className="icon-btn relative"><X size={18} /></button>
    </div>
  )
}
