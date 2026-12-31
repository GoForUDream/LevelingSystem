// Scripted effects, drawn above the page and removed when they finish.
import { surge } from '@/scene/energy'

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export const RANK_COLORS: Record<string, string> = {
  TRIVIAL: '#9fb3cf', LOW: '#4cc3ff', MEDIUM: '#b18cff', HIGH: '#ff9d4d', CRITICAL: '#ff5470',
}

type Mote = { x: number; y: number; vx: number; vy: number; size: number; turn: number; born: number; color: string }

/** Fragments burst out, hang, then get pulled into the EXP bar. */
function absorb(motes: Mote[], to: DOMRect | undefined, arrived: () => void) {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', zIndex: '91', pointerEvents: 'none' })
  canvas.width = innerWidth
  canvas.height = innerHeight
  document.body.append(canvas)
  const c = canvas.getContext('2d')!
  const start = performance.now()
  let last = start, landed = false
  const step = (now: number) => {
    const dt = Math.min(0.04, (now - last) / 1000)
    last = now
    c.clearRect(0, 0, canvas.width, canvas.height)
    c.globalCompositeOperation = 'lighter'
    let alive = 0
    for (const m of motes) {
      const age = (now - start) / 1000 - m.born
      if (age < 0) { alive++; continue }
      const px = m.x, py = m.y
      if (to && age > 0.32) {
        const tx = to.left + to.width * 0.5, ty = to.top + to.height / 2
        const dx = tx - m.x, dy = ty - m.y, far = Math.hypot(dx, dy)
        if (far < 26 || age > 1.9) { if (!landed) { landed = true; arrived() } continue }
        const pull = 5200 * Math.min(1, (age - 0.32) * 2)
        m.vx = (m.vx + (dx / far) * pull * dt) * 0.93
        m.vy = (m.vy + (dy / far) * pull * dt) * 0.93
      } else {
        if (age > 1.1) continue
        m.vx *= 0.95
        m.vy *= 0.95
      }
      alive++
      m.x += m.vx * dt
      m.y += m.vy * dt
      c.strokeStyle = c.fillStyle = m.color
      c.globalAlpha = 0.45
      c.lineWidth = m.size * 0.6
      c.beginPath()
      c.moveTo(px - m.vx * 0.02, py - m.vy * 0.02)
      c.lineTo(m.x, m.y)
      c.stroke()
      c.globalAlpha = 1
      c.save()
      c.translate(m.x, m.y)
      c.rotate(m.turn + age * 6)
      c.beginPath()
      c.moveTo(0, -m.size)
      c.lineTo(m.size * 0.6, m.size * 0.5)
      c.lineTo(-m.size * 0.7, m.size * 0.4)
      c.fill()
      c.restore()
    }
    if (alive) requestAnimationFrame(step)
    else { if (!landed) arrived(); canvas.remove() }
  }
  requestAnimationFrame(step)
}

function chargeBar() {
  document.querySelector('[data-exp-bar]')?.animate(
    [{ filter: 'brightness(1)' }, { filter: 'brightness(2.6) drop-shadow(0 0 14px #4cc3ff)' }, { filter: 'brightness(1)' }], { duration: 700 })
}

/** Quests of these ranks are worth calling the army for. */
const HARD = new Set(['HIGH', 'CRITICAL'])

/** One stroke cuts the quest in two; its pieces become EXP. */
export function questCleared(card: HTMLElement, exp: number, importance: string) {
  surge(0.9)
  hero({ move: HARD.has(importance) ? 'call' : 'attack', power: Math.min(1, exp / 160) })
  if (calm()) return
  const box = card.getBoundingClientRect()
  const color = RANK_COLORS[importance] ?? '#4cc3ff'
  const stage = document.createElement('div')
  stage.setAttribute('aria-hidden', 'true')
  Object.assign(stage.style, { position: 'fixed', left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`, zIndex: '90', pointerEvents: 'none' })
  document.body.append(stage)

  const halves: [string, number, number, number][] = [
    ['polygon(0 0, 100% 0, 100% 22%, 0 78%)', -16, -20, -2.2],
    ['polygon(0 78%, 100% 22%, 100% 100%, 0 100%)', 18, 26, 2.6],
  ]
  for (const [clip, x, y, turn] of halves) {
    const half = card.cloneNode(true) as HTMLElement
    half.removeAttribute('data-task-id')
    Object.assign(half.style, { position: 'absolute', inset: '0', margin: '0', clipPath: clip, animation: 'none' })
    stage.append(half)
    half.animate([
      { transform: 'none', filter: 'brightness(1)', opacity: 1 },
      { transform: 'none', filter: 'brightness(1)', opacity: 1, offset: 0.14 },
      { transform: `translate(${x * 0.5}px, ${y * 0.4}px) rotate(${turn * 0.4}deg)`, filter: 'brightness(2.4)', opacity: 1, offset: 0.3 },
      { transform: `translate(${x}px, ${y}px) rotate(${turn}deg)`, filter: 'brightness(1.4)', opacity: 0 },
    ], { duration: 820, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards' })
  }

  const slash = document.createElement('div')
  const angle = Math.atan2(-box.height * 0.56, box.width) * (180 / Math.PI)
  const length = box.width * 1.5
  Object.assign(slash.style, {
    position: 'absolute', left: `${(box.width - length) / 2}px`, top: `${box.height / 2 - 3}px`, width: `${length}px`, height: '6px',
    background: `linear-gradient(90deg, transparent, #fff 30%, #fff 70%, transparent)`, boxShadow: `0 0 22px 5px ${color}, 0 0 60px 8px ${color}`,
    clipPath: 'polygon(-10% 50%, 50% -900%, 110% 50%, 50% 1000%)', transformOrigin: 'center',
  })
  stage.append(slash)
  slash.animate([
    { transform: `rotate(${angle}deg) translateX(-55%) scaleX(.05)`, opacity: 1 },
    { transform: `rotate(${angle}deg) translateX(0) scaleX(1)`, opacity: 1, offset: 0.35 },
    { transform: `rotate(${angle}deg) scale(1, .1)`, opacity: 0 },
  ], { duration: 420, easing: 'cubic-bezier(.1,.8,.2,1)', fill: 'forwards' })

  const label = document.createElement('div')
  label.textContent = `+${exp} EXP`
  Object.assign(label.style, {
    position: 'absolute', left: '50%', top: '50%', font: "800 34px Oxanium, 'Chakra Petch', sans-serif", color: '#fff', whiteSpace: 'nowrap',
    textShadow: `0 0 10px ${color}, 0 0 34px ${color}`,
  })
  stage.append(label)
  label.animate([
    { transform: 'translate(-50%, -50%) scale(1.9)', opacity: 0 },
    { transform: 'translate(-50%, -50%) scale(1)', opacity: 1, offset: 0.2 },
    { transform: 'translate(-50%, -62%) scale(1)', opacity: 1, offset: 0.65 },
    { transform: 'translate(-50%, -130%) scale(.9)', opacity: 0 },
  ], { duration: 1200, delay: 160, easing: 'ease-out', fill: 'both' }).onfinish = () => stage.remove()

  const count = innerWidth < 768 ? 26 : 26 + Math.min(44, Math.round(exp / 4))
  const motes = Array.from({ length: count }, (): Mote => {
    const along = Math.random()
    return {
      x: box.left + box.width * along, y: box.top + box.height * (0.78 - 0.56 * along),
      vx: (Math.random() - 0.5) * 620, vy: (Math.random() - 0.62) * 560, size: 2 + Math.random() * 5, turn: Math.random() * 6,
      born: 0.12 + along * 0.1 + Math.random() * 0.08, color: Math.random() < 0.25 ? '#ffffff' : color,
    }
  })
  absorb(motes, document.querySelector('[data-exp-bar]')?.getBoundingClientRect(), chargeBar)
}

/** A quest given up: it tears sideways like a bad signal. */
export function questLost(card: Element | null) {
  hero({ move: 'hurt' })
  if (calm()) return
  card?.animate([
    { transform: 'none', filter: 'none' },
    { transform: 'translateX(-10px) skewX(-6deg)', filter: 'hue-rotate(120deg) brightness(1.7)' },
    { transform: 'translateX(12px) skewX(8deg)', filter: 'saturate(3)' },
    { transform: 'translateX(-5px) scaleY(.7)', filter: 'brightness(2)' },
    { transform: 'scaleY(0.02)', filter: 'brightness(4)', opacity: 0.6 },
  ], { duration: 360, easing: 'steps(6)' })
}

export interface LevelUp { from: number; level: number; rank_title: string; new_rank: boolean }
export const LEVEL_UP_MS = 4200
export const levelUp = (detail: LevelUp) => {
  surge(2)
  window.dispatchEvent(new CustomEvent<LevelUp>('level-up', { detail }))
}
/** Tells the figure under the rift what just happened. */
export interface HeroCue { move?: 'attack' | 'call' | 'cheer' | 'hurt'; power?: number; level?: number }
export const hero = (detail: HeroCue) => window.dispatchEvent(new CustomEvent<HeroCue>('hero', { detail }))

export interface Penalty { count: number; exp: number }
