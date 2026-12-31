import * as THREE from 'three'
import { spirit } from './surface'

type Kind = 'spark' | 'dust'
const MAX = 420

/** Sparks, dust, flying rubble and the ring of a heavy blow. */
export class Debris {
  readonly group = new THREE.Group()
  private p = Array.from({ length: MAX }, () => ({ at: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, full: 1, size: 1, kind: 'dust' as Kind }))
  private next = 0
  private at = new Float32Array(MAX * 3)
  private look = new Float32Array(MAX * 4) // size, alpha, heat, dust?
  private points: THREE.Points
  private rocks: THREE.InstancedMesh
  private stones = Array.from({ length: 26 }, () => ({ at: new THREE.Vector3(0, -9, 0), v: new THREE.Vector3(), spin: new THREE.Vector3(), turn: new THREE.Euler(), size: 0, life: 0 }))
  private ring: THREE.Mesh
  private ringLife = 0

  constructor() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(this.at, 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('look', new THREE.BufferAttribute(this.look, 4).setUsage(THREE.DynamicDrawUsage))
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'attribute vec4 look;varying vec4 l;uniform float px;void main(){l=look;vec4 v=modelViewMatrix*vec4(position,1.);gl_PointSize=look.x*px/-v.z;gl_Position=projectionMatrix*v;}',
      fragmentShader: `varying vec4 l;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;
 if(l.w>.5){float a=l.y*pow(1.-d,1.4);gl_FragColor=vec4(vec3(.1,.1,.115)*a,a);}
 else{vec3 c=mix(vec3(1.,.38,.08),vec3(1.,.93,.75),l.z)*(1.6+l.z*2.);gl_FragColor=vec4(c*l.y*pow(1.-d,1.6),0.);}}`,
      uniforms: { px: { value: 900 } },
    }))
    this.points.frustumCulled = false
    this.rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: '#333d51', roughness: 0.95, flatShading: true }), this.stones.length)
    this.rocks.castShadow = true
    this.rocks.frustumCulled = false
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 56), new THREE.MeshBasicMaterial({ color: '#cdbfa6', transparent: true, opacity: 0, depthWrite: false }))
    this.ring.rotation.x = -Math.PI / 2
    this.group.add(this.points, this.rocks, this.ring)
  }
  setScale(px: number) { (this.points.material as THREE.ShaderMaterial).uniforms.px.value = px }

  throw(kind: Kind, n: number, at: THREE.Vector3, speed: number, spread = 0.1) {
    for (let i = 0; i < n; i++) {
      const p = this.p[this.next = (this.next + 1) % MAX], a = Math.random() * 6.283, up = kind === 'spark' ? 0.3 + Math.random() : Math.random() * 0.25, v = speed * (0.25 + Math.random())
      p.kind = kind
      p.at.copy(at).add(new THREE.Vector3((Math.random() - 0.5) * spread, Math.random() * spread * 0.4, (Math.random() - 0.5) * spread))
      p.v.set(Math.cos(a) * v, up * v, Math.sin(a) * v)
      p.full = p.life = kind === 'spark' ? 0.25 + Math.random() * 0.6 : 0.9 + Math.random() * 1.4
      p.size = kind === 'spark' ? 0.02 + Math.random() * 0.035 : 0.28 + Math.random() * 0.5
    }
  }
  slam(at: THREE.Vector3, power: number) {
    this.ring.position.set(at.x, 0.03, at.z)
    this.ringLife = 1
    for (const s of this.stones) {
      if (Math.random() > 0.35 + power * 0.65) continue
      const a = Math.random() * 6.283, v = 0.6 + Math.random() * 2.2 * (0.5 + power)
      s.at.set(at.x + Math.cos(a) * 0.12, 0.05, at.z + Math.sin(a) * 0.12)
      s.v.set(Math.cos(a) * v, 1.4 + Math.random() * 2.6 * (0.5 + power), Math.sin(a) * v)
      s.spin.set(Math.random() * 12, Math.random() * 12, 0)
      s.size = 0.015 + Math.random() * 0.045
      s.life = 2.2
    }
  }
  update(dt: number) {
    this.p.forEach((p, i) => {
      if (p.life > 0) {
        p.life -= dt
        if (p.kind === 'spark') { p.v.y -= 9 * dt; if (p.at.y < 0.02 && p.v.y < 0) p.v.y *= -0.4 } else p.v.multiplyScalar(Math.exp(-dt * 2.6)).setY(p.v.y * 0.98 + 0.05 * dt)
        p.at.addScaledVector(p.v, dt)
      }
      const left = Math.max(0, p.life / p.full), dust = p.kind === 'dust'
      this.at.set([p.at.x, p.at.y, p.at.z], i * 3)
      this.look.set([p.life > 0 ? p.size * (dust ? 1.9 - left : 1) : 0, dust ? left * 0.34 : Math.min(1, left * 2), left, dust ? 1 : 0], i * 4)
    })
    this.points.geometry.attributes.position.needsUpdate = this.points.geometry.attributes.look.needsUpdate = true
    const o = new THREE.Object3D()
    this.stones.forEach((s, i) => {
      if (s.life > 0) {
        s.life -= dt
        s.v.y -= 9.8 * dt
        s.at.addScaledVector(s.v, dt)
        if (s.at.y < s.size && Math.hypot(s.at.x, s.at.z) < 2.6) { s.at.y = s.size; s.v.set(s.v.x * 0.5, -s.v.y * 0.35, s.v.z * 0.5); s.spin.multiplyScalar(0.5) }
        s.turn.x += s.spin.x * dt; s.turn.y += s.spin.y * dt
      }
      o.position.copy(s.at); o.rotation.copy(s.turn); o.scale.setScalar(s.life > 0 ? s.size * Math.min(1, s.life * 2) : 0.0001)
      o.updateMatrix()
      this.rocks.setMatrixAt(i, o.matrix)
    })
    this.rocks.instanceMatrix.needsUpdate = true
    this.ringLife = Math.max(0, this.ringLife - dt * 1.9)
    this.ring.scale.setScalar(0.1 + (1 - this.ringLife) * 2.3);
    (this.ring.material as THREE.MeshBasicMaterial).opacity = this.ringLife * 0.5
  }
}

const CUTS = 48

/** The pale sweep a blade leaves behind, smoothed between frames. */
export class Trail {
  readonly mesh: THREE.Mesh
  private edges: [THREE.Vector3, THREE.Vector3][] = []
  private at = new Float32Array(CUTS * 6)
  /** `pale` for the white blade; the black one leaves embers. */
  constructor(pale: boolean) {
    const g = new THREE.BufferGeometry(), index: number[] = [], fade = new Float32Array(CUTS * 4)
    for (let i = 0; i < CUTS - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
    for (let i = 0; i < CUTS; i++) fade.set([1 - i / (CUTS - 1), 0, 1 - i / (CUTS - 1), 1], i * 4)
    g.setIndex(index)
    g.setAttribute('position', new THREE.BufferAttribute(this.at, 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('fade', new THREE.BufferAttribute(fade, 2))
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uColor: pale ? { value: new THREE.Color(0.95, 0.93, 0.86) } : spirit },
      vertexShader: 'attribute vec2 fade;varying vec2 f;void main(){f=fade;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 f;uniform vec3 uColor;void main(){gl_FragColor=vec4(uColor*pow(clamp(f.x,0.,1.),1.8)*pow(clamp(f.y,0.,1.),1.7)*(.75+.6*smoothstep(.88,1.,f.y)),1.);}',
    }))
    this.mesh.frustumCulled = false
  }
  update(edge: [THREE.Vector3, THREE.Vector3] | null) {
    if (edge) this.edges.unshift(edge)
    else this.edges.splice(Math.max(0, this.edges.length - 2))
    this.edges.length = Math.min(9, this.edges.length)
    this.mesh.visible = this.edges.length > 2
    if (!this.mesh.visible) return
    const [near, far] = [0, 1].map((k) => new THREE.CatmullRomCurve3(this.edges.map((e) => e[k as 0 | 1])))
    for (let i = 0; i < CUTS; i++) { const t = i / (CUTS - 1); this.at.set([...near.getPoint(t).toArray(), ...far.getPoint(t).toArray()], i * 6) }
    this.mesh.geometry.attributes.position.needsUpdate = true
  }
}
