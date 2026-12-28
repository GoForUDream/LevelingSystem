import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Lock } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { WarriorPortrait } from '@/components/Warrior'
import { GATES, RANK_LADDER, rankAt } from '@/constants/ranks'
import { live, useGraphics } from '@/three/mode'
import type { Showcase } from '@/three/showcase'

/** The chosen form on a turntable; drag to turn it. Hands back a still of every form for the list. */
function Turntable({ form, here, onStill }: { form: number; here: number; onStill: (form: number, url: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const stand = useRef<Showcase | null>(null)
  const wanted = useRef(form)
  const report = useRef(onStill)
  const [ready, setReady] = useState(false)
  useEffect(() => { report.current = onStill }, [onStill])
  useEffect(() => {
    let gone = false, timer = 0
    if (live.stage) live.stage.paused = true
    void Promise.all([import('@/three/showcase'), import('@/three/gear').then((g) => g.openArmoury())]).then(([{ Showcase }]) => {
      if (gone) return
      const show = new Showcase(ref.current!)
      const next = (i: number) => { // one still per tick keeps the page responsive
        if (gone) return
        if (i < RANK_LADDER.length) { report.current(i, show.still(i, i > here)); timer = window.setTimeout(() => next(i + 1), 0); return }
        stand.current = show
        show.show(wanted.current, wanted.current > here)
        show.start()
        setReady(true)
      }
      next(0)
    }).catch((error: unknown) => console.error('3D preview failed', error))
    return () => { gone = true; clearTimeout(timer); stand.current?.dispose(); stand.current = null; if (live.stage) live.stage.paused = false }
  }, [here])
  useEffect(() => { wanted.current = form; stand.current?.show(form, form > here) }, [form, here])
  return (
    <canvas ref={ref} className={`turntable ${ready ? 'on' : ''}`} aria-hidden="true"
      onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
      onPointerMove={(e) => { if (e.buttons) stand.current?.spin(-e.movementX * 0.012) }} />
  )
}

export default function RanksDialog({ open, onClose, level }: { open: boolean; onClose: () => void; level: number }) {
  const { t } = useTranslation()
  const solid = useGraphics() === '3d'
  const here = RANK_LADDER.indexOf(rankAt(level))
  const [picked, setPicked] = useState<number | null>(null)
  const [stills, setStills] = useState<Record<number, string>>({})
  const shown = picked ?? here
  const row = useRef<HTMLLIElement>(null)
  useEffect(() => { if (open) requestAnimationFrame(() => row.current?.scrollIntoView({ block: 'center' })) }, [open])
  const close = () => { setPicked(null); onClose() }
  return (
    <Dialog open={open} onOpenChange={(next) => !next && close()}>
      <DialogContent className={solid ? 'ranks-3d sm:max-w-3xl' : 'sm:max-w-lg'}>
        <DialogHeader>
          <DialogTitle>{t('header.ranks.title')}</DialogTitle>
          <DialogDescription>{t('header.ranks.subtitle')}</DialogDescription>
        </DialogHeader>
        <div className="ranks">
          {solid && (
            <div className="ranks-view" style={{ '--rank': RANK_LADDER[shown].color } as React.CSSProperties}>
              <Turntable form={shown} here={here} onStill={(i, url) => setStills((s) => ({ ...s, [i]: url }))} />
              <p><b>{t(`rankTitles.${RANK_LADDER[shown].title}`)}</b><span>{t('status.gate')} {GATES[RANK_LADDER[shown].gate]}</span>{shown > here && <span className="block">{t('header.ranks.unlock', { level: RANK_LADDER[shown].min })}</span>}</p>
            </div>
          )}
          <ol className="ranks-list space-y-1.5">
            {RANK_LADDER.map((r, i) => {
              const now = i === here, past = i < here
              const body = <>
                {solid ? (stills[i] ? <img src={stills[i]} alt="" className="portrait" /> : <span className="portrait" />) : <WarriorPortrait level={now ? level : past ? r.max : r.min} hidden={i > here} />}
                <span className="num rank-level">{r.max >= 100 ? '100' : `${r.min}-${r.max}`}</span>
                <span className="flex-1">
                  <b className="block">{t(`rankTitles.${r.title}`)}</b>
                  <span className="rank-theme text-sm text-sl-silver-muted">{t(`rankThemes.${r.theme}`)}</span>
                </span>
                {now ? <b className="text-sm" style={{ color: r.color }}>{t('header.ranks.current')}</b> : past ? <Check size={16} className="text-sl-silver-muted" /> : <Lock size={14} className="text-sl-silver-dark" />}
              </>
              const look = `rank-row ${now ? 'here' : past ? '' : 'ahead'} ${solid && i === shown ? 'picked' : ''}`
              return (
                <li key={r.title} style={{ '--rank': r.color } as React.CSSProperties} ref={now ? row : undefined}>
                  {solid ? <button className={look} aria-pressed={i === shown} onClick={() => setPicked(i)}>{body}</button> : <div className={look}>{body}</div>}
                </li>
              )
            })}
          </ol>
        </div>
      </DialogContent>
    </Dialog>
  )
}
