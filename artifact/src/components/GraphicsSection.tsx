import { useTranslation } from 'react-i18next'
import { Box, Check } from 'lucide-react'
import { canUse3D, setGraphics, useGraphics } from '@/three/mode'

/** 3D or the light 2D picture. Kept on this device only: a phone and a computer may differ. */
export default function GraphicsSection() {
  const { t } = useTranslation()
  const current = useGraphics()
  return (
    <section className="sys open-panel p-6 mb-5" style={{ '--i': 2 } as React.CSSProperties}>
      <h2 className="section-title"><Box size={18} /> {t('graphics.title')}</h2>
      <p className="mt-1.5 text-sl-silver-muted">{t(canUse3D ? 'graphics.desc' : 'graphics.unavailable')}</p>
      <div className="grid sm:grid-cols-2 gap-3 mt-4">
        {(['3d', '2d'] as const).map((mode) => (
          <button key={mode} disabled={mode === '3d' && !canUse3D} aria-pressed={current === mode} onClick={() => setGraphics(mode)} className="choice">
            {t(`graphics.${mode}`)}{current === mode && <Check size={18} />}
          </button>
        ))}
      </div>
    </section>
  )
}
