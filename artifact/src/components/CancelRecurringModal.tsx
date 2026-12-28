import { SkipForward, Ban } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'

interface CancelRecurringModalProps {
  isOpen: boolean
  onClose: () => void
  onSkipOnce: () => void
  onCancelAll: () => void
  taskTitle: string
  expPenalty: number
  isLoading: boolean
}

export default function CancelRecurringModal({
  isOpen,
  onClose,
  onSkipOnce,
  onCancelAll,
  taskTitle,
  expPenalty,
  isLoading,
}: CancelRecurringModalProps) {
  const { t } = useTranslation()

  if (!isOpen) return null

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('cancelRecurring.title')}</DialogTitle>
          <DialogDescription>{t('cancelRecurring.description')}</DialogDescription>
        </DialogHeader>
        <div>
          <p className="text-base font-semibold text-sl-silver mb-4 wrap-anywhere">{taskTitle}</p>
          {/* Options */}
          <div className="space-y-3">
            {/* Skip Once Option */}
            <button
              onClick={onSkipOnce}
              disabled={isLoading}
              className="w-full p-4 border border-sl-blue/30 bg-white/5 hover:bg-sl-blue/10 hover:border-sl-blue/50 transition-all cursor-pointer group disabled:opacity-50"
            >
              <div className="flex items-start gap-3">
                <SkipForward size={20} className="text-sl-blue shrink-0 mt-0.5" />
                <div className="text-left">
                  <div className="text-base font-bold text-sl-silver group-hover:text-sl-blue transition-colors">
                    {t('cancelRecurring.skipOnce')}
                  </div>
                  <div className="text-sm text-sl-silver-muted mt-1">
                    {t('cancelRecurring.skipDesc')}
                  </div>
                  <div className="text-sm text-sl-red mt-2">
                    {t('cancelRecurring.penalty', { penalty: expPenalty })}
                  </div>
                </div>
              </div>
            </button>

            {/* Cancel All Option */}
            <button
              onClick={onCancelAll}
              disabled={isLoading}
              className="w-full p-4 border border-sl-red/30 bg-white/5 hover:bg-sl-red/10 hover:border-sl-red/50 transition-all cursor-pointer group disabled:opacity-50"
            >
              <div className="flex items-start gap-3">
                <Ban size={20} className="text-sl-red shrink-0 mt-0.5" />
                <div className="text-left">
                  <div className="text-base font-bold text-sl-silver group-hover:text-sl-red transition-colors">
                    {t('cancelRecurring.cancelAll')}
                  </div>
                  <div className="text-sm text-sl-silver-muted mt-1">
                    {t('cancelRecurring.cancelAllDesc')}
                  </div>
                  <div className="text-sm text-sl-red mt-2">
                    {t('cancelRecurring.penalty', { penalty: expPenalty })}
                  </div>
                </div>
              </div>
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
