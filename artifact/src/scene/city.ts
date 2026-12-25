// The ruined city: procedurally drawn silhouettes, lit from the rift's side.
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface Layer { seed: number; width: [number, number]; height: [number, number]; gap: number; top: string; bottom: string; rim: number; windows: number; lean: number }

export const LAYERS: Layer[] = [
  { seed: 11, width: [26, 70], height: [0.2, 0.44], gap: 0.1, top: '#111d36', bottom: '#0c1730', rim: 0.35, windows: 0.05, lean: 0 },
  { seed: 29, width: [54, 130], height: [0.14, 0.38], gap: 0.45, top: '#0a1224', bottom: '#070d1b', rim: 0.7, windows: 0.035, lean: 0.05 },
  { seed: 7, width: [90, 210], height: [0.05, 0.2], gap: 0.5, top: '#05080f', bottom: '#030509', rim: 0.9, windows: 0, lean: 0.09 },
]

export function drawLayer(canvas: HTMLCanvasElement, layer: Layer, w: number, h: number, riftX: number, color: string) {
  const dpr = Math.min(devicePixelRatio || 1, 1.5)
  canvas.width = w * dpr
  canvas.height = h * dpr
  const c = canvas.getContext('2d')!
  c.scale(dpr, dpr)
  const r = random(layer.seed)
  const between = ([a, b]: [number, number]) => a + (b - a) * r()
  const scale = Math.max(0.55, Math.min(1.2, w / 1300))

  for (let x = -40; x < w + 40;) {
    const bw = between(layer.width) * scale
    // Lower ruins under the rift, so it hangs over an open street.
    const near = Math.min(1, Math.abs(x + bw / 2 - riftX) / (w * 0.16))
    const bh = between(layer.height) * h * (0.35 + 0.65 * near)
    const left = x, right = x + bw, top = h - bh
    const shift = (r() - 0.5) * 2 * layer.lean * bh
    // Broken crown: a few jagged steps, sometimes with a whole corner bitten off
    const bite = r() < 0.4 ? r() : -1
    const steps = 4 + Math.floor(r() * 5)
    const crown: [number, number][] = []
    for (let i = 0; i <= steps; i++) {
      const at = i / steps
      let drop = r() * bh * 0.09
      if (bite >= 0 && Math.abs(at - (bite > 0.5 ? 1 : 0)) < 0.45) drop += bh * (0.12 + r() * 0.16)
      const px = left + shift + bw * at
      if (i && r() < 0.6) crown.push([px, crown[crown.length - 1][1]])
      crown.push([px, top + drop])
    }
    const fill = c.createLinearGradient(0, top, 0, h)
    fill.addColorStop(0, layer.top)
    fill.addColorStop(1, layer.bottom)
    c.fillStyle = fill
    c.beginPath()
    c.moveTo(left, h)
    crown.forEach(([px, py]) => c.lineTo(px, py))
    c.lineTo(right, h)
    c.fill()

    const light = layer.rim * Math.max(0, 1 - Math.abs(x + bw / 2 - riftX) / (w * 0.62))
    if (light > 0.03) {
      const facingRight = x + bw / 2 < riftX
      const corner = facingRight ? crown[crown.length - 1] : crown[0]
      const rim = c.createLinearGradient(0, top, 0, h)
      rim.addColorStop(0, color)
      rim.addColorStop(0.75, 'transparent')
      c.strokeStyle = rim
      c.lineWidth = 1.3
      c.globalAlpha = light
      c.beginPath()
      c.moveTo(facingRight ? right : left, h)
      c.lineTo(...corner)
      c.stroke()
      c.globalAlpha = light * 0.55
      c.beginPath()
      crown.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)))
      c.stroke()
      c.globalAlpha = 1
    }
    if (layer.windows) {
      for (let wy = top + bh * 0.34; wy < h; wy += 9) for (let wx = left + 7; wx < right - 7; wx += 8) {
        const lit = r()
        if (lit > layer.windows * 4) continue
        c.globalAlpha = lit < layer.windows * 0.35 ? 0.5 : 0.09
        c.fillStyle = lit < layer.windows * 0.35 ? '#ffd9a0' : color
        c.fillRect(wx, wy, 2.4, 3.6)
      }
      c.globalAlpha = 1
    }
    if (r() < 0.3) { // bent antenna or rebar
      const [ax, ay] = crown[Math.floor(r() * crown.length)]
      c.strokeStyle = layer.top
      c.lineWidth = 1.5
      c.beginPath()
      c.moveTo(ax, ay + 4)
      c.quadraticCurveTo(ax + (r() - 0.5) * 8, ay - 22 * scale, ax + (r() - 0.5) * 34, ay - (26 + r() * 30) * scale)
      c.stroke()
    }
    x += bw * (1 + (r() - 0.35) * layer.gap)
  }
}
