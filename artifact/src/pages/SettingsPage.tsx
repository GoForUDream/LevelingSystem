import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Globe } from 'lucide-react'
import { toast } from 'sonner'
import BackupSection from '@/components/BackupSection'
import GraphicsSection from '@/components/GraphicsSection'
import NameSection from '@/components/NameSection'
import { PageTitle } from '@/components/Shell'
import { useAuth } from '@/contexts/AuthContext'
import i18n from '@/i18n'
import { apiFetch } from '@/lib/utils'

const LANGUAGES = [['vi', 'Tiếng Việt'], ['en', 'English']]

export default function SettingsPage() {
  const { t } = useTranslation()
  const { refreshUser } = useAuth()
  const [saving, setSaving] = useState(false)
  const current = i18n.language.slice(0, 2)
  const choose = async (code: string) => {
    if (code === current || saving) return
    setSaving(true)
    try {
      const response = await apiFetch('/api/auth/settings', { method: 'PATCH', body: JSON.stringify({ language: code }) })
      if (!response.ok) throw new Error('Not saved')
      await refreshUser()
      toast.success(i18n.t('settings.saved'))
    } catch { toast.error(t('settings.saveFailed')) } finally { setSaving(false) }
  }
  return (
    <div className="max-w-2xl">
      <PageTitle title={t('settings.title')} />
      <NameSection />
      <section className="sys open-panel p-6 mb-5" style={{ '--i': 1 } as React.CSSProperties}>
        <h2 className="section-title"><Globe size={18} /> {t('settings.language')}</h2>
        <div className="grid sm:grid-cols-2 gap-3 mt-4">
          {LANGUAGES.map(([code, name]) => (
            <button key={code} disabled={saving} aria-pressed={current === code} onClick={() => void choose(code)} className="choice">
              {name}{current === code && <Check size={18} />}
            </button>
          ))}
        </div>
      </section>
      <GraphicsSection />
      <BackupSection />
    </div>
  )
}
