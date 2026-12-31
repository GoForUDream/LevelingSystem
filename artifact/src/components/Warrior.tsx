import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import units from '@/assets/warrior/legion.webp'
import portraits from '@/assets/warrior/portraits.webp'
import { EMBER, LEGION, SUIT_SIZE, type Suit } from '@/constants/legion'
import { lookAt } from '@/constants/ranks'
import { hero, LEVEL_UP_MS, type HeroCue } from '@/lib/fx'
import { live as scene, setResting, useGraphics } from '@/three/mode'
import { surge } from '@/scene/energy'

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const SHEETS = Object.entries(import.meta.glob<string>('@/assets/warrior/form-*.webp', { eager: true, import: 'default', query: '?url' }))
const sheetOf = (form: number) => SHEETS.find(([path]) => path.endsWith(`form-${form}.webp`))![1]

/** A still of one form; `hidden` shows only its outline. */
export function WarriorPortrait({ level, hidden }: { level: number; hidden: boolean }) {
  return <span className="portrait still" aria-hidden="true" style={{ backgroundImage: `url(${portraits})`, backgroundPositionX: `${(lookAt(level).form / 11) * 100}%`, filter: hidden ? 'brightness(0.12)' : undefined }} />
}

interface Props { level: number; open: number; total: number; expLeft: number; name: string }
type Bit = { x: number; y: number; vx: number; vy: number; life: number; full: number; size: number; kind: 'spark' | 'dust' }
type Move = 'idle' | 'rest' | 'attack' | 'call' | 'cheer' | 'hurt' | 'evolve'
/** Pictures on a sheet, left to right. */
const STAND = 0, RAISED = 1, STRUCK = 2, SEATED = 3, CHEER = 4, KNEEL = 5
const LENGTH: Partial<Record<Move, number>> = { attack: 1.25, call: 2.6, cheer: 2.2, hurt: 1.9, evolve: 3.4 }, CHANGE_AT = 1.5, HIT_AT = 0.52
/** The call: they sink, come up nearer, stand, sink and return. */
const PLUNGE = 0.45, SINK = 0.7, RISE = 1.0, LEAVE = 2.1, BACK = 2.4
const SUITS: Suit[] = ['pike', 'warden', 'reaper']
const smooth = (a: number, b: number, t: number) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k) }
/** Each picture is 2.7 m wide; his soles are a little above its lower edge. */
const SPAN = 2.7, RATIO = 460 / 400, SOLE = 0.026

/** The light version: the same warrior as pictures, with movement, sparks and dust drawn over them. */
function FlatWarrior({ level, open, total }: Pick<Props, 'level' | 'open' | 'total'>) {
  const ref = useRef<HTMLCanvasElement>(null)
  const live = useRef({ level, open, total })
  const redraw = useRef(() => {})

  useEffect(() => {
    live.current = { level, open, total }
    if (calm()) redraw.current()
  }, [level, open, total])

  useEffect(() => {
    const canvas = ref.current!, c = canvas.getContext('2d')!, tint = document.createElement('canvas'), tc = tint.getContext('2d')!
    let look = lookAt(live.current.level), holding = false // the level-up window plays before the body changes
    let move: Move = 'idle', since = 0, power = 0.5, next: ReturnType<typeof lookAt> | null = null
    let w = 0, h = 0, unit = 1, red = 0, shock = 0, raf = 0, last = 0, seen = true, shown = STAND, before = STAND, blend = 1
    let bits: Bit[] = []
    const sheets = new Map<number, HTMLImageElement>()
    const sheet = (form: number) => {
      let img = sheets.get(form)
      if (!img) { img = new Image(); img.onload = () => { if (calm()) redraw.current() }; img.src = sheetOf(form); sheets.set(form, img) }
      return img
    }
    sheet(look.form)
    const army = new Image(), dyed = document.createElement('canvas')
    let dye = false
    army.onload = () => { if (calm()) redraw.current() }
    army.src = units
    /** The soldiers are drawn in white; dimmed embers give them their colour, so that he stands out. */
    const soldiers = () => {
      if (!dye && army.complete && army.naturalWidth) {
        dye = true
        dyed.width = army.naturalWidth; dyed.height = army.naturalHeight
        const d = dyed.getContext('2d')!
        d.drawImage(army, 0, 0); d.globalCompositeOperation = 'multiply'; d.fillStyle = '#8f6a42'; d.fillRect(0, 0, dyed.width, dyed.height)
        d.globalCompositeOperation = 'destination-in'; d.drawImage(army, 0, 0)
      }
      return dye ? dyed : null
    }

    const layout = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2)
      w = canvas.clientWidth; h = canvas.clientHeight
      for (const el of [canvas, tint]) { el.width = w * dpr; el.height = h * dpr }
      c.setTransform(dpr, 0, 0, dpr, 0, 0)
      tc.setTransform(dpr, 0, 0, dpr, 0, 0)
      unit = (h / 1.5 - 34) / 2.1 // pixels per metre; the canvas is taller than its box, so leaps are not cut off
    }
    const start = (m: Move, strength = 0.5) => { move = m; since = 0; power = strength }
    /** Steel sparks fly and fall; dust rolls out low and hangs. */
    const throwUp = (kind: Bit['kind'], n: number, bx: number, by: number, speed: number) => {
      for (let i = 0; i < n; i++) {
        const a = kind === 'spark' ? -Math.PI * (0.1 + Math.random() * 0.8) : Math.random() < 0.5 ? -0.15 : Math.PI + 0.15
        const v = speed * (0.3 + Math.random() * 0.9), life = kind === 'spark' ? 0.25 + Math.random() * 0.5 : 0.7 + Math.random() * 0.9
        bits.push({ x: bx + (Math.random() - 0.5) * 0.25 * unit, y: by, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (kind === 'dust' ? Math.random() * 26 : 0), life, full: life, size: (kind === 'spark' ? 1 + Math.random() : 0.06 * unit * (1 + Math.random() * 1.6)), kind })
      }
    }
    const picture = () => {
      if (move === 'attack') return since < 0.12 || since > 1.05 ? STAND : since < HIT_AT ? RAISED : STRUCK
      if (move === 'evolve') return since < CHANGE_AT ? KNEEL : CHEER
      return move === 'rest' ? SEATED : move === 'call' ? (since < 0.2 ? STAND : since < 1.5 ? KNEEL : STAND) : move === 'cheer' ? CHEER : move === 'hurt' ? KNEEL : STAND
    }

    const draw = (time: number) => {
      const ground = h - 24
      c.clearRect(0, 0, w, h)
      // The ledge, lit from the gate behind
      const half = Math.min(w * 0.47, 1.75 * unit), rock = c.createLinearGradient(0, ground, 0, h)
      rock.addColorStop(0, '#1b1d24'); rock.addColorStop(1, '#050608')
      c.fillStyle = rock
      c.beginPath()
      ;[[-1, 3], [-0.86, -2], [-0.5, 0], [-0.2, -2], [0.15, 0], [0.55, -3], [0.9, 0], [1, 5], [0.78, 13], [0.5, 15], [0.28, 24], [-0.1, 19], [-0.4, 24], [-0.72, 13]].forEach(([px, py], i) => {
        const at: [number, number] = [w / 2 + px * half, ground + py]
        if (i) c.lineTo(...at); else c.moveTo(...at)
      })
      c.fill()
      const pool = c.createRadialGradient(w / 2, ground, 0, w / 2, ground, half)
      pool.addColorStop(0, look.color); pool.addColorStop(1, 'transparent')
      c.save(); c.globalAlpha = 0.4; c.scale(1, 0.12); c.translate(0, ground / 0.12 - ground); c.fillStyle = pool; c.fillRect(0, ground - half, w, half * 2); c.restore()

      const dark = soldiers()
      if (dark) for (const [least, suit, px, pz] of [...LEGION].reverse()) { // farthest first
        if (look.form < least) continue
        const gone = move === 'call' && suit !== 'reaper', near = gone && since > SINK && since < BACK
        const down = !gone ? 0 : since < SINK ? smooth(0.35, SINK, since) : since < LEAVE ? 1 - smooth(SINK, RISE, since) : since < BACK ? smooth(LEAVE, BACK, since) : 1 - smooth(BACK, 2.6, since)
        const deep = near ? 0 : -pz, k = (1 / (1 + deep * 0.16)) * SUIT_SIZE[suit] * unit, size = 3 * k, sx = w / 2 + (px * (near ? 0.92 : 0.78)) * unit, sy = ground - deep * 0.075 * unit + 3, raise = move === 'cheer' ? Math.abs(Math.sin(time * 5 + px)) * 0.05 * unit : 0
        c.save(); c.beginPath(); c.rect(0, 0, w, sy + 0.02 * unit); c.clip()
        c.globalAlpha = near ? 1 : 0.9 - deep * 0.1
        c.drawImage(dark, (SUITS.indexOf(suit) * dark.width) / 3, 0, dark.width / 3, dark.height, sx - size / 2, sy - size * 0.985 + down * size - raise, size, size)
        c.restore()
      }
      if (move === 'call' && since > PLUNGE) { // the pool he opens
        const k = smooth(PLUNGE, 1, since) * (1 - smooth(2.1, 2.6, since))
        c.fillStyle = '#020203'; c.strokeStyle = EMBER; c.lineWidth = 2; c.globalAlpha = 0.95
        c.beginPath(); c.ellipse(w / 2, ground + 3, Math.max(1, half * 0.95 * k), Math.max(1, 9 * k), 0, 0, 6.3); c.fill(); c.stroke()
        c.globalAlpha = 1
      }

      const img = sheet(look.form), air = move === 'attack' && since > 0.12 && since < HIT_AT ? Math.sin(((since - 0.12) / (HIT_AT - 0.12)) * Math.PI) * (0.12 + power * 0.35) : 0
      const tremble = move === 'evolve' && since < CHANGE_AT ? Math.sin(time * 90) * since * 0.012 : move === 'hurt' ? Math.sin(time * 40) * Math.max(0, 0.02 - since * 0.02) : 0
      const breath = move === 'attack' ? 0 : Math.sin(time * 1.8) * 0.006, fw = SPAN * unit, fh = fw * RATIO, cx = w / 2 + 0.12 * unit
      c.fillStyle = 'rgba(0,0,0,.6)'
      c.beginPath(); c.ellipse(cx, ground + 1, 0.42 * unit * (1 - air), 0.05 * unit, 0, 0, 6.3); c.fill()
      if (img.complete && img.naturalWidth) {
        tc.clearRect(0, 0, w, h)
        const put = (n: number, alpha: number) => { tc.globalAlpha = alpha; const tall = fh * (1 + breath); tc.drawImage(img, (n * img.naturalWidth) / 6, 0, img.naturalWidth / 6, img.naturalHeight, cx - fw / 2 + tremble * unit, ground - tall * (1 - SOLE) - air * unit, fw, tall) }
        if (blend < 1) put(before, 1 - blend)
        put(shown, blend)
        tc.globalAlpha = 1
        if (red > 0.02) { tc.save(); tc.globalCompositeOperation = 'source-atop'; tc.globalAlpha = red * 0.5; tc.fillStyle = '#e02a44'; tc.fillRect(0, 0, w, h); tc.restore() }
        c.drawImage(tint, 0, 0, w, h)
      }
      if (move === 'attack') for (const [turn, color, late] of [[-1, EMBER, 0], [1, '#efe9db', 0.16]] as const) { // two crossing cuts
        const k = (since - HIT_AT + 0.08 - late) / 0.34
        if (k <= 0 || k >= 1) continue
        const r = 1.02 * unit, reach = Math.min(1, k * 4) * 2.3, thick = 0.13 * unit * (1 - k * 0.5)
        c.save(); c.translate(cx, ground - 1.05 * unit); c.scale(turn, 1); c.rotate(-0.5); c.globalAlpha = (1 - k) * 0.95
        c.beginPath(); c.arc(0, 0, r, -2.0, -2.0 + reach); c.arc(-thick * 0.8, thick * 0.8, r - thick * 0.45, -2.0 + reach, -2.0, true); c.closePath()
        c.fillStyle = turn < 0 ? '#030305' : color; c.fill(); c.strokeStyle = color; c.lineWidth = 2; c.stroke(); c.restore()
      }
      if (shock > 0) {
        c.globalAlpha = shock * 0.7
        c.strokeStyle = '#cdbfa6'
        c.lineWidth = 1 + 3 * shock
        c.beginPath(); c.ellipse(cx, ground + 2, (1.05 - shock) * 1.5 * unit, (1.05 - shock) * 0.16 * unit, 0, 0, 6.3); c.stroke()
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
          c.fillStyle = '#4a4b54'
          c.beginPath(); c.arc(k.x, k.y, k.size * (1.7 - left), 0, 6.3); c.fill()
        }
      }
      c.globalAlpha = 1
    }

    const step = (dt: number) => {
      since += dt
      if (!holding && !next && live.current.level !== look.level) look = lookAt(live.current.level)
      if (LENGTH[move] && since >= LENGTH[move]!) start('idle')
      const resting = live.current.open === 0
      if (move === 'idle' && resting && since > 1.2) start('rest')
      if (move === 'rest' && !resting) start('idle')
      const want = picture()
      if (want !== shown) { before = shown; shown = want; blend = 0 }
      blend = Math.min(1, blend + dt * (move === 'attack' ? 14 : 5))
      const at = (moment: number) => since > moment && since - dt <= moment
      if (move === 'attack' && at(HIT_AT + 0.02)) {
        const hit = w / 2 - 0.85 * unit
        throwUp('spark', 10 + Math.round(power * 22), hit, h - 27, 170 + power * 160)
        throwUp('dust', 6 + Math.round(power * 12), hit, h - 26, 60 + power * 70)
        if (power > 0.5) shock = 1
      }
      if (move === 'call' && at(PLUNGE)) { shock = 1; surge(0.6); throwUp('dust', 22, w / 2, h - 26, 120) }
      if (move === 'evolve') {
        if (since < CHANGE_AT && Math.random() < 0.35 + since * 0.4) throwUp('dust', 2, w / 2, h - 26, 30 + since * 60)
        if (next && since >= CHANGE_AT - 0.12) { // new armour comes out of the dust cloud
          look = next
          next = null
          shock = 1
          surge(1)
          throwUp('dust', 46, w / 2, h - 30, 190)
          for (let i = 0; i < 26; i++) throwUp('dust', 1, w / 2 + (Math.random() - 0.5) * 0.7 * unit, h - 26 - Math.random() * 1.8 * unit, 40)
          throwUp('spark', 40, w / 2, h - unit, 320)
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

    redraw.current = () => { look = lookAt(live.current.level); shown = live.current.open ? STAND : SEATED; blend = 1; draw(1.2) }
    layout()
    const onHero = (e: Event) => {
      if (calm()) return
      const q = (e as CustomEvent<HeroCue>).detail
      if (move !== 'evolve') start(q.move ?? 'attack', q.power)
    }
    let timer = 0
    const onLevel = (e: Event) => {
      if (calm()) return
      holding = true
      const to = lookAt((e as CustomEvent<{ level: number }>).detail.level)
      sheet(to.form)
      timer = window.setTimeout(() => { holding = false; next = to; start(to.form === look.form ? 'cheer' : 'evolve'); if (to.form === look.form) { look = to; next = null } }, LEVEL_UP_MS + 150)
    }
    // The body must not change while the level-up window is still on its way.
    const onSoon = () => { holding = true }
    addEventListener('hero', onHero)
    addEventListener('level-soon', onSoon)
    addEventListener('level-up', onLevel)
    const sizes = new ResizeObserver(() => { layout(); if (calm()) redraw.current() })
    sizes.observe(canvas)
    const watch = new IntersectionObserver(([entry]) => { seen = entry.isIntersecting })
    watch.observe(canvas)
    const loop = (stamp: number) => {
      raf = requestAnimationFrame(loop)
      const gap = stamp - last
      if (gap < 15) return
      last = stamp
      if (!seen || document.hidden) return
      step(Math.min(0.05, gap / 1000))
      draw(stamp / 1000)
    }
    if (calm()) redraw.current()
    else raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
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

/** The warrior before the gate. He fights, rests, takes hits and grows stronger along with the player. */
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
  const tall = 0.84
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
