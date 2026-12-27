import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { lookAt } from '@/constants/ranks'
import { hero, LEVEL_UP_MS, type HeroCue } from '@/lib/fx'
import { live as scene, setResting, useGraphics } from '@/three/mode'
import { surge } from '@/scene/energy'
import { CHANGE_AT, drawWarrior, heightOf, LENGTH, moveTo, stance, type Look, type Move, type Pose } from '@/scene/warrior'

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** A still of one form; `hidden` shows only its outline. */
export function WarriorPortrait({ level, hidden }: { level: number; hidden: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!, c = canvas.getContext('2d')!
    const w = 76, h = 92, dpr = Math.min(devicePixelRatio || 1, 2)
    canvas.width = w * dpr; canvas.height = h * dpr
    c.setTransform(dpr, 0, 0, dpr, 0, 0)
    c.save()
    const look = lookAt(level), zoom = 0.98 - look.form * 0.02
    c.translate(w * 0.52, h - 4)
    c.scale(zoom, zoom)
    drawWarrior(c, stance(), look, 1.2)
    c.restore()
    if (hidden) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = '#1c2c49'; c.fillRect(0, 0, w, h) }
  }, [level, hidden])
  return <canvas ref={ref} className="portrait" aria-hidden="true" />
}

interface Props { level: number; open: number; total: number; expLeft: number; name: string }
type Bit = { x: number; y: number; vx: number; vy: number; life: number; full: number; size: number; kind: 'spark' | 'dust' }

/** The light, flat version of the warrior. */
function FlatWarrior({ level, open, total }: Pick<Props, 'level' | 'open' | 'total'>) {
  const ref = useRef<HTMLCanvasElement>(null)
  const live = useRef({ level, open, total })
  const cue = useRef<(c: HeroCue) => void>(() => {})

  useEffect(() => {
    live.current = { level, open, total }
    if (calm()) cue.current({ move: 'cheer' })
  }, [level, open, total])

  useEffect(() => {
    const canvas = ref.current!, c = canvas.getContext('2d')!
    const figure = document.createElement('canvas'), fc = figure.getContext('2d')!
    let look = lookAt(live.current.level), holding = false // the level-up window plays before the body changes
    let move: Move = 'idle', since = 0, power = 0.5, next: Look | null = null
    let now: Pose = stance(), x = 0, facing = -1, goal: number | null = null, wait = 3
    let w = 0, h = 0, unit = 1, red = 0, shock = 0, frame = 0, last = 0, seen = true
    let bits: Bit[] = [], trail: [number, number][] = []

    const layout = () => {
      const box = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2)
      w = canvas.clientWidth || box.width; h = canvas.clientHeight || box.height
      for (const el of [canvas, figure]) { el.width = w * dpr; el.height = h * dpr }
      c.setTransform(dpr, 0, 0, dpr, 0, 0)
      fc.setTransform(dpr, 0, 0, dpr, 0, 0)
      unit = (h / 1.5 - 34) / 178 // the canvas is taller than its box, so leaps are not cut off
    }
    const start = (m: Move, strength = 0.5) => { move = m; since = 0; power = strength; trail = [] }
    /** Steel sparks fly and fall; dust rolls out low and hangs. */
    const throwUp = (kind: Bit['kind'], n: number, bx: number, by: number, speed: number) => {
      for (let i = 0; i < n; i++) {
        const a = kind === 'spark' ? -Math.PI * (0.1 + Math.random() * 0.8) : Math.random() < 0.5 ? -0.15 : Math.PI + 0.15
        const v = speed * (0.3 + Math.random() * 0.9), life = kind === 'spark' ? 0.25 + Math.random() * 0.5 : 0.7 + Math.random() * 0.9
        bits.push({ x: bx + (Math.random() - 0.5) * 14 * unit, y: by, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (kind === 'dust' ? Math.random() * 26 : 0), life, full: life, size: (kind === 'spark' ? 1 + Math.random() : 5 + Math.random() * 9) * unit, kind })
      }
    }
    const place = () => w / 2 + x * Math.max(0, w / 2 - 50 * unit)

    const draw = (time: number) => {
      const ground = h - 24, room = Math.max(0, w / 2 - 50 * unit)
      c.clearRect(0, 0, w, h)
      // The ledge, lit from the rift above
      const half = Math.min(w * 0.47, 150 * unit)
      const rock = c.createLinearGradient(0, ground, 0, h)
      rock.addColorStop(0, '#1a2740'); rock.addColorStop(1, '#05080f')
      c.fillStyle = rock
      c.beginPath()
      ;[[-1, 3], [-0.86, -2], [-0.5, 0], [-0.2, -2], [0.15, 0], [0.55, -3], [0.9, 0], [1, 5], [0.78, 13], [0.5, 15], [0.28, 24], [-0.1, 19], [-0.4, 24], [-0.72, 13]].forEach(([px, py], i) => {
        const at: [number, number] = [w / 2 + px * half, ground + py]
        if (i) c.lineTo(...at); else c.moveTo(...at)
      })
      c.fill()
      const pool = c.createRadialGradient(w / 2, ground, 0, w / 2, ground, half)
      pool.addColorStop(0, look.color); pool.addColorStop(1, 'transparent')
      c.save(); c.globalAlpha = 0.45; c.scale(1, 0.12); c.translate(0, ground / 0.12 - ground); c.fillStyle = pool; c.fillRect(0, ground - half, w, half * 2); c.restore()

      const cx = w / 2 + x * room, s = unit
      c.fillStyle = 'rgba(2,4,9,.6)'
      c.beginPath(); c.ellipse(cx + facing * now.shift * -s, ground + 1, 20 * s * (1 - Math.min(0.5, now.lift / 60)), 3.4 * s, 0, 0, 6.3); c.fill()
      fc.save()
      fc.clearRect(0, 0, w, h)
      fc.translate(cx - facing * now.shift * s, ground)
      fc.scale(facing * s, s)
      const tip = drawWarrior(fc, now, look, time)
      fc.restore()
      if (move === 'attack' && since > 0.4 && since < 0.8) trail.push([cx - facing * now.shift * s + tip[0] * facing * s, ground + tip[1] * s])
      else if (trail.length) trail.splice(0, 2)
      if (trail.length > 9) trail.shift()
      fc.save()
      fc.globalCompositeOperation = 'source-atop'
      const lit = fc.createLinearGradient(0, ground - 105 * s, 0, ground) // the rift's light falls from above
      lit.addColorStop(0, look.color); lit.addColorStop(0.55, 'transparent')
      fc.globalAlpha = 0.26
      fc.fillStyle = lit
      fc.fillRect(0, 0, w, h)
      if (red > 0.02) { fc.globalAlpha = red * 0.6; fc.fillStyle = '#e02a44'; fc.fillRect(0, 0, w, h) }
      fc.restore()
      if (trail.length > 2) { // the sweep of the blade: one pale steel crescent
        c.save()
        c.globalAlpha = 0.55
        c.fillStyle = '#dfe9f5'
        c.beginPath()
        trail.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)))
        const [ax, ay] = [cx - facing * now.shift * s, ground - 62 * s]
        for (let i = trail.length - 1; i >= 0; i--) { const q = 1 - 0.3 * (i / trail.length); c.lineTo(ax + (trail[i][0] - ax) * q, ay + (trail[i][1] - ay) * q) }
        c.fill()
        c.restore()
      }
      c.drawImage(figure, 0, 0, w, h)
      if (shock > 0) {
        c.globalAlpha = shock * 0.7
        c.strokeStyle = '#cdbfa6'
        c.lineWidth = 1 + 3 * shock
        c.beginPath(); c.ellipse(cx, ground + 2, (1.05 - shock) * 125 * s, (1.05 - shock) * 13 * s, 0, 0, 6.3); c.stroke()
      }
      for (const k of bits) {
        const left = k.life / k.full
        if (k.kind === 'spark') {
          c.globalAlpha = Math.min(1, left * 2)
          c.strokeStyle = left > 0.6 ? '#fff3cf' : '#ffb04a'
          c.lineWidth = k.size
          c.beginPath(); c.moveTo(k.x, k.y); c.lineTo(k.x - k.vx * 0.035, k.y - k.vy * 0.035); c.stroke()
        } else {
          c.globalAlpha = left * 0.42
          c.fillStyle = '#8d8778'
          c.beginPath(); c.arc(k.x, k.y, k.size * (1.7 - left), 0, 6.3); c.fill()
        }
      }
      c.globalAlpha = 1
    }

    const step = (dt: number, time: number) => {
      since += dt
      if (!holding && !next && live.current.level !== look.level) look = lookAt(live.current.level)
      const length = LENGTH[move]
      if (length && since >= length) {
        now.blade -= Math.round(now.blade / 6.2832) * 6.2832
        start('idle')
        wait = 2.5
      }
      const resting = live.current.open === 0
      if (move === 'idle' && resting && since > 1.2) start('rest')
      if (move === 'rest' && !resting) start('idle')
      if (move === 'idle') {
        wait -= dt
        if (wait < 0) { goal = Math.random() * 1.6 - 0.8; facing = goal > x ? 1 : -1; start('walk') }
      }
      if (move === 'walk') {
        x += facing * dt * 0.24
        if (goal === null || (goal - x) * facing <= 0) { goal = null; wait = 4 + Math.random() * 6; start('idle') }
      }
      const target = moveTo(move, move === 'idle' || move === 'rest' ? time : since, look.form, power)
      const ease = 1 - Math.exp(-dt * (move === 'attack' ? 34 : move === 'cheer' || move === 'walk' ? 16 : 8))
      for (const k of Object.keys(now) as (keyof Pose)[]) now[k] += (target[k] - now[k]) * ease

      const at = (moment: number) => since > moment && since - dt <= moment
      if (move === 'attack' && at(0.65)) {
        const hit = place() + facing * 72 * unit
        throwUp('spark', 10 + Math.round(power * 22), hit, h - 27, 170 + power * 160)
        throwUp('dust', 6 + Math.round(power * 12), hit, h - 26, 60 + power * 70)
        if (power > 0.5) shock = 1
      }
      if (move === 'evolve') {
        if (since < CHANGE_AT && Math.random() < 0.35 + since * 0.4) throwUp('dust', 2, place(), h - 26, 30 + since * 60)
        if (next && since >= CHANGE_AT - 0.12) { // new armour comes out of the dust cloud
          look = next
          next = null
          shock = 1
          surge(1)
          throwUp('dust', 46, place(), h - 30, 190)
          for (let i = 0; i < 26; i++) throwUp('dust', 1, place() + (Math.random() - 0.5) * 34 * unit, h - 26 - Math.random() * 95 * unit, 40)
          throwUp('spark', 40, place(), h - 50 * unit, 320)
        }
      }
      red = move === 'hurt' ? 0.5 + 0.5 * Math.sin(since * 22) * Math.max(0, 1 - since) : Math.max(0, red - dt * 3)
      shock = Math.max(0, shock - dt * 1.7)
      for (const k of bits) {
        k.x += k.vx * dt
        k.y = Math.min(h - 22, k.y + k.vy * dt)
        if (k.kind === 'spark') k.vy += 620 * dt
        else { k.vx *= 1 - 2.4 * dt; k.vy *= 1 - 1.6 * dt }
        k.life -= dt
      }
      bits = bits.filter((k) => k.life > 0)
    }

    const still = () => { look = lookAt(live.current.level); now = moveTo(live.current.open ? 'idle' : 'rest', 1, look.form); draw(1.2) }
    cue.current = (q) => {
      if (calm()) { still(); return }
      if (q.level) { holding = false; next = lookAt(q.level); start('evolve'); return }
      if (move !== 'evolve') start(q.move ?? 'attack', q.power)
    }
    layout()
    const onHero = (e: Event) => cue.current((e as CustomEvent<HeroCue>).detail)
    let timer = 0
    const onLevel = (e: Event) => {
      holding = true
      timer = window.setTimeout(() => cue.current({ level: (e as CustomEvent<{ level: number }>).detail.level }), LEVEL_UP_MS + 150)
    }
    // The body must not change while the level-up window is still on its way.
    const onSoon = () => { holding = true }
    addEventListener('hero', onHero)
    addEventListener('level-soon', onSoon)
    addEventListener('level-up', onLevel)
    const sizes = new ResizeObserver(() => { layout(); if (calm()) still() })
    sizes.observe(canvas)
    const watch = new IntersectionObserver(([entry]) => { seen = entry.isIntersecting })
    watch.observe(canvas)
    const loop = (stamp: number) => {
      frame = requestAnimationFrame(loop)
      const gap = stamp - last
      if (gap < 15) return
      last = stamp
      if (!seen || document.hidden) return
      step(Math.min(0.05, gap / 1000), stamp / 1000)
      draw(stamp / 1000)
    }
    if (calm()) still()
    else frame = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(timer)
      removeEventListener('hero', onHero)
      removeEventListener('level-soon', onSoon)
      removeEventListener('level-up', onLevel)
      sizes.disconnect()
      watch.disconnect()
    }
  }, [])

  return <canvas ref={ref} aria-hidden="true" />
}

/** The warrior under the crystal. He fights, rests, takes hits and grows stronger along with the player. */
export default function Warrior({ level, open, total, expLeft, name }: Props) {
  const { t } = useTranslation()
  const solid = useGraphics() === '3d'
  const before = useRef({ open, total })
  const drag = useRef({ x: 0, far: 0 })
  const [line, setLine] = useState<string | null>(null)

  useEffect(() => {
    const was = before.current
    before.current = { open, total }
    setResting(open === 0)
    if (was.open > 0 && open === 0 && total >= was.total && total > 0) setTimeout(() => hero({ move: 'cheer' }), 1500)
  }, [open, total])
  useEffect(() => {
    if (!line) return
    const timer = setTimeout(() => setLine(null), 4200)
    return () => clearTimeout(timer)
  }, [line])

  const talk = () => {
    if (drag.current.far > 8) return // that was a turn, not a tap
    hero({ move: open ? 'attack' : 'cheer', power: Math.random() })
    const lines = open ? [t('hero.open', { count: open, name }), t('hero.exp', { count: expLeft, name })] : [t(total ? 'hero.done' : 'hero.none', { name }), t('hero.exp', { count: expLeft, name })]
    setLine(lines[Math.floor(Math.random() * lines.length)])
  }
  const tall = solid ? 0.84 : heightOf(lookAt(level)) / 178
  return (
    <div className="hero">
      {!solid && <FlatWarrior level={level} open={open} total={total} />}
      <button className="hero-tap" onClick={talk} aria-label={t('hero.label')}
        onPointerDown={(e) => { drag.current = { x: e.clientX, far: 0 }; if (solid) e.currentTarget.setPointerCapture(e.pointerId) }}
        onPointerMove={(e) => {
          if (!solid || !e.buttons) return
          const by = e.clientX - drag.current.x
          drag.current = { x: e.clientX, far: drag.current.far + Math.abs(by) }
          scene.stage?.turn(by * 0.012)
        }} />
      {line && <p className="hero-line sys" role="status" style={{ '--tall': tall } as React.CSSProperties}>{line}</p>}
    </div>
  )
}
