import * as THREE from 'three'

function canvasTexture(size: number, paint: (c: CanvasRenderingContext2D, size: number) => void, repeat = 1) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  paint(canvas.getContext('2d')!, size)
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.repeat.setScalar(repeat)
  texture.anisotropy = 4
  return texture
}

/** Soft blotches plus fine grain: the base of every rough surface here. */
function grain(c: CanvasRenderingContext2D, size: number, blotches: number, strength: number, fine: number) {
  c.fillStyle = '#808080'
  c.fillRect(0, 0, size, size)
  for (let i = 0; i < blotches; i++) {
    const x = Math.random() * size, y = Math.random() * size, r = size * (0.02 + Math.random() * 0.1), v = Math.random() < 0.5 ? 0 : 255
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
      const g = c.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r)
      g.addColorStop(0, `rgba(${v},${v},${v},${strength})`)
      g.addColorStop(1, `rgba(${v},${v},${v},0)`)
      c.fillStyle = g
      c.fillRect(x + ox - r, y + oy - r, r * 2, r * 2)
    }
  }
  const data = c.getImageData(0, 0, size, size)
  for (let i = 0; i < data.data.length; i += 4) {
    const n = (Math.random() - 0.5) * fine
    data.data[i] += n; data.data[i + 1] += n; data.data[i + 2] += n
  }
  c.putImageData(data, 0, 0)
}

const lines = (c: CanvasRenderingContext2D, size: number, n: number, alpha: number, long: number) => {
  for (let i = 0; i < n; i++) {
    const x = Math.random() * size, y = Math.random() * size, a = Math.random() * 6.28, l = Math.random() * size * long, v = Math.random() < 0.6 ? 0 : 255
    c.strokeStyle = `rgba(${v},${v},${v},${Math.random() * alpha})`
    c.lineWidth = 0.5 + Math.random()
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke()
  }
}

export const hammered = () => canvasTexture(256, (c, s) => { grain(c, s, 160, 0.28, 10); lines(c, s, 90, 0.4, 0.2) }, 2)
export const leatherGrain = () => canvasTexture(256, (c, s) => { grain(c, s, 260, 0.35, 46); lines(c, s, 120, 0.35, 0.08) }, 2)
export const weave = () => canvasTexture(128, (c, s) => {
  grain(c, s, 30, 0.12, 20)
  for (let i = 0; i < s; i += 4) { c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(i, 0, 1.4, s); c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(0, i, s, 1.4) }
}, 5)
export const planks = () => canvasTexture(256, (c, s) => {
  grain(c, s, 60, 0.18, 24)
  for (let i = 0; i < 90; i++) { c.strokeStyle = `rgba(0,0,0,${Math.random() * 0.3})`; const x = Math.random() * s; c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + 8, s / 3, x - 8, s / 1.5, x + 3, s); c.stroke() }
  for (let x = 0; x < s; x += s / 5) { c.fillStyle = 'rgba(0,0,0,.8)'; c.fillRect(x, 0, 3, s) }
})
/** Cracked paving: `bump` in grey, `color` tinted dark. */
export const paving = (color: boolean) => {
  let seed = 7
  const r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
  return canvasTexture(1024, (c, s) => {
    c.fillStyle = color ? '#3b4252' : '#9a9a9a'
    c.fillRect(0, 0, s, s)
    const n = 7, tile = s / n
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const v = 0.82 + r() * 0.36, off = (y % 2) * tile * 0.5
      for (const wrap of [0, -s]) {
        c.fillStyle = color ? `rgb(${66 * v},${73 * v},${90 * v})` : `rgb(${150 * v},${150 * v},${150 * v})`
        c.fillRect(x * tile + off + 3 + wrap, y * tile + 3, tile - 6, tile - 6)
      }
    }
    for (let i = 0; i < 420; i++) { const x = r() * s, y = r() * s, q = 6 + r() * 60, g = c.createRadialGradient(x, y, 0, x, y, q); const v = r() < 0.6 ? 0 : 200; g.addColorStop(0, `rgba(${v},${v},${v},.12)`); g.addColorStop(1, `rgba(${v},${v},${v},0)`); c.fillStyle = g; c.fillRect(x - q, y - q, q * 2, q * 2) }
    for (let i = 0; i < 26; i++) { // cracks
      let x = r() * s, y = r() * s, a = r() * 6.28
      c.strokeStyle = color ? 'rgba(5,8,14,.85)' : '#111'
      c.lineWidth = 1.5 + r() * 3
      c.beginPath(); c.moveTo(x, y)
      for (let k = 0; k < 9; k++) { a += (r() - 0.5) * 1.3; x += Math.cos(a) * 24; y += Math.sin(a) * 24; c.lineTo(x, y) }
      c.stroke()
    }
  })
}
export const softDot = () => canvasTexture(64, (c, s) => {
  const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
  g.addColorStop(0, '#fff'); g.addColorStop(0.35, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)')
  c.fillStyle = g
  c.fillRect(0, 0, s, s)
})

/** What polished steel reflects: a cool key light, a coloured rim and a dark floor. */
export function studio(renderer: THREE.WebGLRenderer, tint: string) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#0c1424')
  const panel = (color: THREE.ColorRepresentation, power: number, w: number, h: number, at: [number, number, number]) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }))
    mesh.position.set(...at)
    mesh.lookAt(0, 0, 0)
    scene.add(mesh)
  }
  panel('#dfe9ff', 7, 5, 6, [-6, 5, 6])
  panel('#ffe2c0', 2.4, 3, 5, [7, 1, 5])
  panel(new THREE.Color(tint).lerp(new THREE.Color('#dfe8ff'), 0.55), 7, 9, 5, [0, 6, -7])
  panel(new THREE.Color(tint).lerp(new THREE.Color('#dfe8ff'), 0.3), 3, 3, 8, [8, 0, -3])
  panel('#c9d6ee', 1.6, 3, 9, [-1, 0, 9])
  panel('#26334d', 1, 14, 14, [0, -6, 0])
  const pmrem = new THREE.PMREMGenerator(renderer)
  const target = pmrem.fromScene(scene, 0.035)
  pmrem.dispose()
  scene.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose() } })
  return target
}
