import { useEffect, useRef } from 'react'
import { rift } from './energy'
import { createRift } from './rift'
import { drawLayer, LAYERS } from './city'

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
const FRAME = 1000 / 34

/** The living backdrop. Purely decorative; still when the person prefers reduced motion. */
export default function Scene({ color, deep }: { color: string; deep: string }) {
  const root = useRef<HTMLDivElement>(null)
  const target = useRef({ a: rgb(color), b: rgb(deep), color })
  const redraw = useRef<() => void>(() => {})

  useEffect(() => {
    target.current = { a: rgb(color), b: rgb(deep), color }
    redraw.current()
  }, [color, deep])

  useEffect(() => {
    const el = root.current!
    const [sky, ...rest] = [...el.querySelectorAll('canvas')]
    const city = rest.slice(0, 3), air = rest[3]
    const draw = createRift(sky)
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const fine = matchMedia('(pointer: fine)').matches
    const c = air.getContext('2d')!
    let w = 0, h = 0, at: [number, number] = [0.5, 0.6], quality = 1, slow = 0
    const now = { a: [...target.current.a], b: [...target.current.b] }
    const mouse = { x: 0, y: 0, tx: 0, ty: 0 }
    type Ember = { x: number; y: number; z: number; v: number; s: number }
    let embers: Ember[] = []
    const shards = Array.from({ length: 15 }, (_, i) => ({
      angle: (i / 15) * 6.28 + Math.random(), far: 0.75 + Math.random() * 0.9, size: 5 + Math.random() * 15, spin: Math.random() * 6, speed: 0.05 + Math.random() * 0.09,
      shape: Array.from({ length: 5 }, (_, k) => [(k / 5) * 6.28 + Math.random() * 0.7, 0.45 + Math.random() * 0.6]),
    }))

    const sizeSky = () => {
      const scale = (w < 768 ? 0.4 : 0.55) * quality
      sky.width = Math.max(1, Math.round(w * scale))
      sky.height = Math.max(1, Math.round(h * scale))
    }
    const layout = () => {
      if (innerWidth === w && Math.abs(innerHeight - h) < 90) return // ignore a phone's sliding toolbar
      w = innerWidth; h = innerHeight
      at = w >= 1240 ? [(w + 1040) / 2 / w, 0.66] : [w < 760 ? 0.77 : 0.8, 0.76] // over the figure's ledge
      sizeSky()
      const dpr = Math.min(devicePixelRatio || 1, 1.5)
      air.width = w * dpr; air.height = h * dpr
      c.setTransform(dpr, 0, 0, dpr, 0, 0)
      embers = Array.from({ length: w < 768 ? 22 : 64 }, () => ({ x: Math.random() * w, y: Math.random() * h, z: 0.3 + Math.random() * 0.9, v: 8 + Math.random() * 22, s: Math.random() * 6.28 }))
      redraw.current()
    }
    redraw.current = () => { if (w) city.forEach((canvas, i) => drawLayer(canvas, LAYERS[i], w * 1.06, h, at[0] * w * 1.06, target.current.color)) }

    const paint = (time: number, dt: number) => {
      const mix = 1 - Math.exp(-dt * 1.4)
      for (const k of ['a', 'b'] as const) now[k] = now[k].map((v, i) => v + (target.current[k][i] - v) * mix)
      rift.energy *= Math.exp(-dt * 1.1)
      mouse.x += (mouse.tx - mouse.x) * Math.min(1, dt * 3)
      mouse.y += (mouse.ty - mouse.y) * Math.min(1, dt * 3)
      draw?.({ time, energy: rift.energy, mouse: [mouse.x, -mouse.y], at, a: now.a, b: now.b })
      city.forEach((canvas, i) => { canvas.style.transform = `translate3d(${-w * 0.03 - mouse.x * [5, 13, 27][i]}px, ${-mouse.y * [2, 4, 8][i]}px, 0)` })

      c.clearRect(0, 0, w, h)
      const tint = `rgb(${now.a.map((v) => Math.round(v * 255)).join(',')})`
      const px = at[0] * w - mouse.x * 9, py = (1 - at[1]) * h - mouse.y * 5
      const rx = Math.min(w, h * 1.6) * 0.105, ry = h * 0.22
      for (const s of shards) {
        const angle = s.angle + time * s.speed * (1 + rift.energy)
        const depth = Math.sin(angle)
        const x = px + Math.cos(angle) * rx * 1.5 * s.far
        const y = py + depth * ry * 0.32 * s.far + Math.sin(time * 0.6 + s.spin) * 7 + (s.far - 1.1) * ry
        const size = s.size * (0.75 + depth * 0.3) * (w < 768 ? 0.6 : 1)
        c.beginPath()
        s.shape.forEach(([t, r], i) => {
          const a = t + s.spin + time * s.speed * 2
          const vx = x + Math.cos(a) * r * size, vy = y + Math.sin(a) * r * size * 1.35
          if (i) c.lineTo(vx, vy); else c.moveTo(vx, vy)
        })
        c.closePath()
        c.fillStyle = depth > 0 ? '#050912' : '#0d1830'
        c.fill()
        c.strokeStyle = tint
        c.globalAlpha = 0.55 + depth * 0.25
        c.lineWidth = 1
        c.stroke()
        c.globalAlpha = 1
      }
      c.globalCompositeOperation = 'lighter'
      c.fillStyle = tint
      for (const e of embers) {
        e.y -= e.v * e.z * dt * (1 + rift.energy * 2)
        if (e.y < -10) { e.y = h + 10; e.x = Math.random() * w }
        const x = e.x + Math.sin(time * 0.7 + e.s) * 16 - mouse.x * 30 * e.z
        c.globalAlpha = (0.25 + 0.45 * Math.abs(Math.sin(time * 1.3 + e.s))) * Math.min(1, e.z)
        c.beginPath()
        c.arc(x, e.y, 1.5 * e.z, 0, 6.29)
        c.fill()
      }
      c.globalAlpha = 1
      c.globalCompositeOperation = 'source-over'
    }

    layout()
    addEventListener('resize', layout)
    if (calm) {
      now.a = target.current.a
      now.b = target.current.b
      paint(12, 0.001)
      const again = () => paint(12, 9)
      addEventListener('resize', again)
      return () => { removeEventListener('resize', layout); removeEventListener('resize', again) }
    }
    const move = (e: PointerEvent) => { mouse.tx = (e.clientX / w) * 2 - 1; mouse.ty = (e.clientY / h) * 2 - 1 }
    if (fine) addEventListener('pointermove', move, { passive: true })
    let last = performance.now(), frame = 0
    const loop = (t: number) => {
      frame = requestAnimationFrame(loop)
      const gap = t - last
      if (gap < FRAME - 2) return
      last = t
      paint(t / 1000, Math.min(0.1, gap / 1000))
      // Too slow for this device: draw the soft layer smaller (nobody can tell; it is all haze).
      slow = gap > 48 && gap < 500 ? slow + 1 : Math.max(0, slow - 0.5)
      if (slow > 14 && quality > 0.35) { quality *= 0.7; slow = 0; sizeSky() }
    }
    const visible = () => { cancelAnimationFrame(frame); if (!document.hidden) { last = performance.now(); frame = requestAnimationFrame(loop) } }
    visible()
    document.addEventListener('visibilitychange', visible)
    return () => {
      cancelAnimationFrame(frame)
      removeEventListener('resize', layout)
      removeEventListener('pointermove', move)
      document.removeEventListener('visibilitychange', visible)
    }
  }, [])

  return (
    <div ref={root} className="scene" aria-hidden="true">
      <canvas className="scene-sky" /><canvas /><canvas /><canvas /><canvas className="scene-air" />
      <div className="scene-shade" />
    </div>
  )
}
