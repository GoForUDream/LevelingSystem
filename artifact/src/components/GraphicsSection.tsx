import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Box, Check } from 'lucide-react'
import { canUse3D, live, setGraphics, setQuality, useGraphics, useQuality } from '@/three/mode'
import type { Report } from '@/three/stage'

/** "ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 Laptop GPU (0x25A2) Direct3D11 vs_5_0 ...)" -> "NVIDIA GeForce RTX 3050 Laptop GPU" */
const cardName = (raw: string) => (/^ANGLE \([^,]+, (.+)/.exec(raw)?.[1] ?? raw).replace(/^ANGLE Metal Renderer: /, '').replace(/\s*(\(0x|Direct3D|OpenGL|Vulkan|, ).*$/, '').replace(/\((R|TM)\)/g, '').trim()
const builtIn = (name: string) => /Intel(?!.*Arc A)|Radeon( Vega \d+)? Graphics|Radeon \d{3}M/i.test(name)

/** What the scene is doing right now, so a stutter can be judged by numbers. */
function Meter() {
  const { t } = useTranslation()
  const [report, setReport] = useState<Report | null>(null)
  useEffect(() => {
    const timer = setInterval(() => setReport(live.stage?.report() ?? null), 1000)
    return () => clearInterval(timer)
  }, [])
  if (!report?.fps) return null
  const card = cardName(report.gpu)
  return (
    <div className="mt-4 text-sl-silver-muted">
      <p><b className="num text-white">{report.fps} fps</b> · {t('graphics.screen', { hz: report.hz })} · {t('graphics.sharp', { percent: Math.round((report.sharp / (devicePixelRatio || 1)) * 100) })}</p>
      {card && <p>{t('graphics.card', { card })}</p>}
      {builtIn(card) && <p className="mt-1.5">{t('graphics.builtIn')}</p>}
    </div>
  )
}

/** 3D or the light 2D picture, and how fine. Kept on this device only: a phone and a computer may differ. */
export default function GraphicsSection() {
  const { t } = useTranslation()
  const current = useGraphics(), quality = useQuality()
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
      {current === '3d' && <>
        <p className="mt-5">{t('graphics.quality')}</p>
        <div className="grid grid-cols-3 gap-3 mt-2">
          {(['high', 'medium', 'low'] as const).map((q) => (
            <button key={q} aria-pressed={quality === q} onClick={() => setQuality(q)} className="choice">{t(`graphics.${q}`)}{quality === q && <Check size={18} />}</button>
          ))}
        </div>
        <Meter />
      </>}
    </section>
  )
}
