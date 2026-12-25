import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { rankAt } from '@/constants/ranks'
import { LEVEL_UP_MS, type LevelUp } from '@/lib/fx'

/** The old number's pieces: a jittered grid, each piece thrown outwards. */
const PIECES = Array.from({ length: 16 }, (_, i) => {
  const col = i % 4, row = Math.floor(i / 4)
  return {
    clip: `inset(${row * 25}% ${(3 - col) * 25}% ${(3 - row) * 25}% ${col * 25}%)`,
    x: (col - 1.5) * 95 + ((i * 37) % 40) - 20, y: (row - 1.5) * 80 + ((i * 53) % 50) - 25, turn: ((i * 71) % 160) - 80,
  }
})

export default function LevelUpOverlay() {
  const { t } = useTranslation()
  const [info, setInfo] = useState<LevelUp | null>(null)
  const color = useMemo(() => (info ? rankAt(info.level) : null), [info])

  useEffect(() => {
    const show = (e: Event) => setInfo((e as CustomEvent<LevelUp>).detail)
    window.addEventListener('level-up', show)
    return () => window.removeEventListener('level-up', show)
  }, [])
  useEffect(() => {
    if (!info) return
    const close = () => setInfo(null)
    const timer = setTimeout(close, LEVEL_UP_MS)
    window.addEventListener('keydown', close)
    return () => { clearTimeout(timer); window.removeEventListener('keydown', close) }
  }, [info])

  if (!info || !color) return null
  return (
    <div role="status" onClick={() => setInfo(null)} className="levelup" style={{ '--rank': color.color, '--deep': color.deep } as React.CSSProperties}>
      <div className="levelup-pillar" />
      <div className="levelup-wave" />
      <div className="levelup-wave late" />
      <div className="levelup-body">
        <p className="levelup-title">{t('levelUp.title')}</p>
        <div className="levelup-number">
          {PIECES.map((p, i) => (
            <span key={i} aria-hidden="true" className="levelup-piece" style={{ clipPath: p.clip, '--x': `${p.x}px`, '--y': `${p.y}px`, '--turn': `${p.turn}deg` } as React.CSSProperties}>{info.from}</span>
          ))}
          <span className="levelup-new">{info.level}</span>
        </div>
        <p className="levelup-rank">{info.new_rank ? t('levelUp.newRank') : t(`rankTitles.${info.rank_title}`)}</p>
        {info.new_rank && <p className="levelup-newrank">{t(`rankTitles.${info.rank_title}`)}</p>}
      </div>
    </div>
  )
}
