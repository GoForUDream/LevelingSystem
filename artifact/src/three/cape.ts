import * as THREE from 'three'

/** Black cloth, torn to strips at the bottom, with a worn gold line on the last forms. */
function rag(gold: boolean) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const c = canvas.getContext('2d')!
  const shade = c.createLinearGradient(0, 0, 0, 256)
  shade.addColorStop(0, '#2a1512'); shade.addColorStop(1, '#0c0807')
  c.fillStyle = shade
  c.beginPath(); c.moveTo(0, 0); c.lineTo(256, 0); c.lineTo(256, 200)
  for (let i = 0; i <= 22; i++) c.lineTo(256 - (i / 22) * 256, i % 2 ? 236 + Math.sin(i * 5.1) * 18 : 176 + Math.sin(i * 3.7) * 34)
  c.fill()
  if (gold) { c.globalCompositeOperation = 'source-atop'; c.strokeStyle = '#7d5c2b'; c.lineWidth = 7; c.strokeRect(9, -40, 238, 330) }
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

const W = 9, H = 13

/** Real cloth: a grid of points tied together, pulled by gravity and pushed out of the body. Lives in world space. */
export class Cape {
  readonly mesh: THREE.Mesh
  private p = new Float32Array(W * H * 3)
  private q = new Float32Array(W * H * 3)
  private rest: [number, number, number][] = []
  private fresh = true

  private width: number
  private back: number
  constructor(width: number, length: number, back: number, gold: boolean) {
    this.back = back
    this.width = width
    const g = new THREE.PlaneGeometry(1, 1, W - 1, H - 1)
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage))
    const m = new THREE.MeshStandardMaterial({ map: rag(gold), alphaTest: 0.5, roughness: 0.95, side: THREE.DoubleSide })
    this.mesh = new THREE.Mesh(g, m)
    this.mesh.castShadow = this.mesh.receiveShadow = true
    this.mesh.frustumCulled = false
    const at = (x: number, y: number) => y * W + x, dy = length / (H - 1)
    const span = (y: number) => (width * (1 + (y / (H - 1)) * 0.75)) / (W - 1)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (x < W - 1) this.rest.push([at(x, y), at(x + 1, y), span(y)])
      if (y < H - 1) this.rest.push([at(x, y), at(x, y + 1), dy])
      if (x < W - 1 && y < H - 1) { const d = Math.hypot(dy, span(y)); this.rest.push([at(x, y), at(x + 1, y + 1), d], [at(x + 1, y), at(x, y + 1), d]) }
      if (y < H - 2) this.rest.push([at(x, y), at(x, y + 2), dy * 2])
    }
  }

  /** `chest` holds the clasp; `solids` are [bone, y offset, radius] spheres the cloth cannot enter. */
  update(dt: number, chest: THREE.Object3D, solids: [THREE.Object3D, number, number][], scale: number, wind: number, time: number, floor: number) {
    const { p, q } = this, v = new THREE.Vector3(), back = new THREE.Vector3(0, 0, -1).applyQuaternion(chest.getWorldQuaternion(new THREE.Quaternion()))
    const top: THREE.Vector3[] = []
    for (let x = 0; x < W; x++) {
      const u = x / (W - 1) - 0.5
      top.push(chest.localToWorld(new THREE.Vector3(u * this.width * 1.02, 0.36 - Math.abs(u) * 0.05, -this.back + u * u * 0.3)))
    }
    if (this.fresh) {
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 3; v.copy(top[x]); v.y -= y * 0.06; v.addScaledVector(back, 0.04 + y * 0.012); p.set([v.x, v.y, v.z], i); q.set([v.x, v.y, v.z], i) }
      this.fresh = false
    }
    const centers = solids.map(([o, y, r]) => ({ c: o.localToWorld(new THREE.Vector3(0, y, 0)), r: r * scale }))
    const steps = Math.min(4, Math.max(1, Math.round(dt * 100))), h = Math.min(0.012, dt / steps)
    for (let s = 0; s < steps; s++) {
      for (let i = W; i < W * H; i++) {
        const k = i * 3, gust = Math.sin(time * 1.9 + p[k] * 4 + p[k + 1] * 2.2) * 0.6 + Math.sin(time * 4.3 + p[k + 1] * 5) * 0.35
        for (let a = 0; a < 3; a++) {
          const vel = (p[k + a] - q[k + a]) * 0.982
          q[k + a] = p[k + a]
          p[k + a] += vel + (a === 1 ? -9.8 : a === 0 ? wind * (0.6 + gust) : back.z * 0.9 + gust * 0.5) * h * h
        }
      }
      for (let n = 0; n < 5; n++) {
        for (let x = 0; x < W; x++) p.set([top[x].x, top[x].y, top[x].z], x * 3)
        for (const [i, j, length] of this.rest) {
          const a = i * 3, b = j * 3, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2]
          const d = Math.hypot(dx, dy, dz) || 1e-6, f = ((d - length * scale) / d) * (i < W ? 1 : 0.5) * (j < W ? 0 : 1)
          if (i >= W) { p[a] += dx * f; p[a + 1] += dy * f; p[a + 2] += dz * f }
          p[b] -= dx * f; p[b + 1] -= dy * f; p[b + 2] -= dz * f
        }
      }
      for (let i = W; i < W * H; i++) {
        const k = i * 3
        for (const { c, r } of centers) {
          const dx = p[k] - c.x, dy = p[k + 1] - c.y, dz = p[k + 2] - c.z, d = Math.hypot(dx, dy, dz)
          if (d < r) { const f = r / (d || 1e-6); p[k] = c.x + dx * f; p[k + 1] = c.y + dy * f; p[k + 2] = c.z + dz * f }
        }
        if (p[k + 1] < floor + 0.015) { p[k + 1] = floor + 0.015; q[k] = p[k]; q[k + 2] = p[k + 2] }
      }
    }
    this.mesh.geometry.attributes.position.needsUpdate = true
    this.mesh.geometry.computeVertexNormals()
  }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.removeFromParent() }
}
