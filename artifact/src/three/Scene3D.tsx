import { useEffect, useRef } from 'react'
import { lookAt, rankAt } from '@/constants/ranks'
import { currentQuality, giveUp, live } from './mode'
import { refreshRate } from './pace'
import type { Frame } from './stage'

/** Where the warrior stands on the page: in the free space on a wide screen, inside the status panel otherwise. */
function measure(): { frame: Frame; wide: boolean } {
  const w = document.documentElement.clientWidth, h = innerHeight
  if (w >= 1240) return { wide: true, frame: { cx: (w + 1040) / 2, feet: h - 52, tall: Math.min(h * 0.4, 430) } }
  const box = document.querySelector('.hero')?.getBoundingClientRect()
  if (!box?.width) return { wide: false, frame: { cx: w * 0.76, feet: 264, tall: 160 } }
  return { wide: false, frame: { cx: box.left + box.width / 2, feet: box.bottom + scrollY - 12, tall: box.height * 0.78 } }
}

/** Clocks the screen while nothing is being drawn yet. */
const clockScreen = () => new Promise<number>((done) => {
  const gaps: number[] = []
  let last = 0
  const tick = (now: number) => { if (last) gaps.push(now - last); last = now; if (gaps.length < 24) requestAnimationFrame(tick); else done(refreshRate(gaps)) }
  requestAnimationFrame(tick)
  setTimeout(() => done(refreshRate(gaps)), 900)
})

export default function Scene3D({ level, page, booted }: { level: number; page: string; booted: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const now = useRef({ level, page, booted })

  useEffect(() => {
    let gone = false, height = 0
    const canvas = ref.current!
    const fit = () => {
      const stage = live.stage
      if (!stage) return
      const { frame, wide } = measure(), w = document.documentElement.clientWidth
      if (wide || Math.abs(innerHeight - height) > 90 || !height) height = innerHeight // ignore a phone's sliding toolbar
      stage.setSize(w, height, frame, wide)
    }
    const skip = () => live.stage?.endCinema()
    void Promise.all([import('./stage'), import('./gear').then((g) => g.openArmoury()), clockScreen()]).then(async ([{ Stage }, , hz]) => {
      if (gone) return
      const rank = rankAt(now.current.level)
      const stage = new Stage(canvas, { form: lookAt(now.current.level).form, color: rank.color, deep: rank.deep, gate: rank.gate, resting: live.resting }, currentQuality(), hz)
      stage.onCinema = (on) => document.documentElement.classList.toggle('cinema', on)
      stage.onFail = giveUp
      live.stage = stage
      stage.setPage(now.current.page)
      if (now.current.booted) stage.enter()
      fit()
      if (import.meta.env.DEV) stage.paused = 'hold3d' in window
      await stage.start()
      canvas.classList.add('on')
      if (import.meta.env.DEV) Object.assign(window, { stage })
    }).catch((error: unknown) => { console.error('3D scene failed', error); if (!gone) giveUp() })
    addEventListener('resize', fit)
    addEventListener('pointerdown', skip)
    addEventListener('keydown', skip)
    // The status panel moves the warrior when it grows, or when the page changes.
    const sizes = new ResizeObserver(fit)
    sizes.observe(document.body)
    const timer = setInterval(fit, 700)
    return () => {
      gone = true
      clearInterval(timer)
      sizes.disconnect()
      removeEventListener('resize', fit)
      removeEventListener('pointerdown', skip)
      removeEventListener('keydown', skip)
      document.documentElement.classList.remove('cinema')
      live.stage?.dispose()
      live.stage = null
    }
  }, [])

  useEffect(() => {
    now.current = { level, page, booted }
    const { stage } = live, rank = rankAt(level)
    stage?.setHero({ form: lookAt(level).form, color: rank.color, deep: rank.deep, gate: rank.gate })
    stage?.setPage(page)
    if (booted) stage?.enter()
  }, [level, page, booted])

  return (
    <div className="scene scene-3d" aria-hidden="true">
      <canvas ref={ref} />
      <div className="scene-shade" />
    </div>
  )
}
