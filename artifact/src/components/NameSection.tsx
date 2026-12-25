import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { UserRound } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/contexts/AuthContext'
import { apiFetch } from '@/lib/utils'
import { NAME_MAX } from '@/local/api'

export default function NameSection() {
  const { t } = useTranslation()
  const { user, refreshUser } = useAuth()
  const [draft, setDraft] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const name = draft ?? user?.name ?? ''
  const changed = !!name.trim() && name.trim() !== user?.name

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!changed || saving) return
    setSaving(true)
    try {
      const response = await apiFetch('/api/auth/settings', { method: 'PATCH', body: JSON.stringify({ name }) })
      if (!response.ok) throw new Error('Not saved')
      await refreshUser()
      setDraft(null)
      toast.success(t('name.saved'))
    } catch { toast.error(t('settings.saveFailed')) } finally { setSaving(false) }
  }
  return (
    <section className="sys open-panel p-6 mb-5">
      <h2 className="section-title"><UserRound size={18} /> {t('name.title')}</h2>
      <form onSubmit={(e) => void save(e)} className="flex flex-wrap gap-3 mt-4">
        <input id="player-name" className="field" value={name} maxLength={NAME_MAX} aria-label={t('name.title')} autoComplete="off" enterKeyHint="done" onChange={(e) => setDraft(e.target.value)} />
        <button className="primary-btn" disabled={!changed || saving}>{t('common.save')}</button>
      </form>
    </section>
  )
}
