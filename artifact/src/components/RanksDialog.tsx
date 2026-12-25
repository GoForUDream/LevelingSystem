import { useTranslation } from 'react-i18next'
import { Check, Lock } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { WarriorPortrait } from '@/components/Warrior'
import { RANK_LADDER, rankAt } from '@/constants/ranks'

export default function RanksDialog({ open, onClose, level }: { open: boolean; onClose: () => void; level: number }) {
  const { t } = useTranslation()
  const current = rankAt(level)
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('header.ranks.title')}</DialogTitle>
          <DialogDescription>{t('header.ranks.subtitle')}</DialogDescription>
        </DialogHeader>
        <ol className="space-y-1.5">
          {RANK_LADDER.map((r) => {
            const here = r === current, past = level > r.max
            return (
              <li key={r.title} className={`rank-row ${here ? 'here' : past ? '' : 'ahead'}`} style={{ '--rank': r.color } as React.CSSProperties}
                ref={here ? (el) => el?.scrollIntoView({ block: 'center' }) : undefined}>
                <WarriorPortrait level={here ? level : past ? r.max : r.min} hidden={!here && !past} />
                <span className="num rank-level">{r.max >= 100 ? '100' : `${r.min}-${r.max}`}</span>
                <span className="flex-1">
                  <b className="block">{t(`rankTitles.${r.title}`)}</b>
                  <span className="rank-theme text-sm text-sl-silver-muted">{t(`rankThemes.${r.theme}`)}</span>
                </span>
                {here ? <b className="text-sm" style={{ color: r.color }}>{t('header.ranks.current')}</b> : past ? <Check size={16} className="text-sl-silver-muted" /> : <Lock size={14} className="text-sl-silver-dark" />}
              </li>
            )
          })}
        </ol>
      </DialogContent>
    </Dialog>
  )
}
