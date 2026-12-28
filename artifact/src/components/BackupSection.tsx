import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Download, HardDrive, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { DangerButton, SecondaryButton } from '@/components/ui/buttons'
import { exportBackup, parseBackup, restoreBackup } from '@/local/api'
import { claude } from '@/local/store'

interface Downloads { save(file: { filename: string; data: string | Blob }): Promise<unknown> }

export default function BackupSection() {
  const { t, i18n } = useTranslation()
  const picker = useRef<HTMLInputElement>(null)
  const [downloads, setDownloads] = useState<Downloads | null>(null)
  const [backup, setBackup] = useState<ReturnType<typeof parseBackup> | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    void claude?.use('downloads').then((d) => setDownloads(() => d as Downloads | null))
  }, [])

  const download = async () => {
    const day = new Date().toLocaleDateString('en-CA')
    try {
      await downloads!.save({ filename: `leveling-system-${day}.json`, data: new Blob([exportBackup()], { type: 'application/json' }) })
    } catch (e) {
      if (!/declin|cancel|denied/i.test((e as { code?: string }).code ?? '')) toast.error(t('backup.saveFailed'))
    }
  }
  const choose = async (file?: File) => {
    if (!file) return
    try { setBackup(parseBackup(await file.text())) } catch { toast.error(t('backup.badFile')) }
  }
  const restore = async () => {
    setBusy(true)
    try {
      await restoreBackup(backup!.docs)
      toast.success(t('backup.restored'))
      setBackup(null)
    } catch (e) {
      console.error(e)
      toast.error(t('backup.restoreFailed'))
    } finally { setBusy(false) }
  }

  return (
    <section className="sys open-panel p-6" style={{ '--i': 2 } as React.CSSProperties}>
      <h2 className="section-title"><HardDrive size={18} /> {t('backup.title')}</h2>
      <p className="text-sl-silver-muted mt-1.5 mb-4">{t('backup.desc')}</p>
      <div className="flex flex-wrap gap-3">
        {downloads && (
          <SecondaryButton onClick={() => void download()} className="flex-1 flex items-center justify-center gap-2 py-3">
            <Download size={14} /> {t('backup.save')}
          </SecondaryButton>
        )}
        <SecondaryButton onClick={() => picker.current?.click()} className="flex-1 flex items-center justify-center gap-2 py-3">
          <Upload size={14} /> {t('backup.restore')}
        </SecondaryButton>
      </div>
      <input ref={picker} type="file" accept=".json,application/json" className="hidden" aria-label={t('backup.restore')}
        onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = '' }} />
      {backup && (
        <div className="mt-4 p-4 border border-sl-red/40 bg-sl-red/5">
          <p className="text-sm text-sl-silver mb-4">
            {t('backup.confirm', { count: backup.taskCount, date: new Date(backup.exportedAt).toLocaleDateString(i18n.language) })}
          </p>
          <div className="flex gap-3">
            <SecondaryButton onClick={() => setBackup(null)} disabled={busy} className="flex-1">{t('common.cancel')}</SecondaryButton>
            <DangerButton onClick={() => void restore()} disabled={busy} className="flex-1">{t('backup.replace')}</DangerButton>
          </div>
        </div>
      )}
    </section>
  )
}
