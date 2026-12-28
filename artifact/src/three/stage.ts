// Runs the 3D scene: the world, the warrior's behaviour, the camera and the picture quality.
import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { LEVEL_UP_MS, type HeroCue, type LevelUp } from '@/lib/fx'
import { rift } from '@/scene/energy'
import { Debris, Trail } from './debris'
import { Figure } from './figure'
import { CHANGE_AT3, LENGTH3, pose3, stand, type Move3, type P3, type Pose3 } from './poses'
import { fire } from './surface'
import { studio } from './textures'
import { createWorld } from './world'

export interface Frame { cx: number; feet: number; tall: number }
export interface HeroState { form: number; color: string; deep: string; gate: number; resting: boolean }
/** Camera angle per page: [turn, height angle, zoom, look up]. The city turns as you move through the app. */
const VIEWS: Record<string, [number, number, number, number]> = {
  '/': [0, 0.06, 1, 0], '/goals': [0.55, -0.1, 0.9, 0.5], '/achievements': [-0.75, 0.05, 1.35, 0.1], '/stats': [0.95, 0.42, 0.75, 0], '/settings': [-0.4, 0.16, 1.7, 0.1],
}
const FOV = 34

export class Stage {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 400)
  private world: ReturnType<typeof createWorld>
  private figure: Figure
  private debris = new Debris()
  private trail = new Trail()
  private key = new THREE.SpotLight('#dfe6f2', 36, 14, 0.42, 0.7, 1.6)
  private rim = new THREE.SpotLight('#5cc8ff', 85, 20, 0.5, 0.8, 1.6)
  private fill = new THREE.HemisphereLight('#5d6675', '#050608', 0.4)
  private composer: EffectComposer | null = null
  private bloom: UnrealBloomPass | null = null

  private w = 0
  private h = 0
  private frame: Frame = { cx: 0, feet: 0, tall: 300 }
  private wide = true
  private view = [...VIEWS['/']]
  private goalView = VIEWS['/']
  private mouse = { x: 0, y: 0, tx: 0, ty: 0 }
  private spin = 0
  private spinTo = 0
  private intro = 1
  private entered = false
  private close = 0
  private shake = 0
  private open = 0
  private slow = 0

  private state: HeroState
  private want: number
  private holding = false
  private move: Move3 = 'idle'
  private since = 0
  private power = 0.5
  private grand = false
  private changed = true
  private pose: Pose3 = stand(0)
  private x = 0
  private face = 0
  private goal: number | null = null
  private wait = 5
  private flying: { o: THREE.Object3D; from: THREE.Vector3; delay: number; done: boolean }[] = []

  private raf = 0
  private last = 0
  private time = 0
  private heavy = 0
  private stuck = 0
  private ratio: number
  private alive = true
  /** While true nothing is drawn: another 3D view is on top. */
  paused = false
  onCinema: (on: boolean) => void = () => {}
  onFail: () => void = () => {}

  constructor(canvas: HTMLCanvasElement, state: HeroState) {
    const small = innerWidth < 900
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: small, powerPreference: 'high-performance' })
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.12
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.ratio = Math.min(devicePixelRatio || 1, small ? 1.6 : 1.5)
    this.state = state
    this.want = state.form
    this.world = createWorld(small)
    this.world.setGate(state.gate, state.color, state.deep)
    this.world.u.uColor.value.set(state.color)
    this.world.u.uDeep.value.set(state.deep)
    this.scene.environment = studio(this.renderer, '#bcd4ff').texture
    this.scene.environmentIntensity = 0.34
    const cloth = new THREE.Group()
    this.figure = new Figure(cloth)
    this.figure.setForm(state.form)
    this.pose = pose3(state.resting ? 'rest' : 'idle', 0, state.form)
    if (state.resting) this.move = 'rest'
    this.key.position.set(-2.6, 3.4, 4.2)
    this.key.castShadow = true
    this.key.shadow.mapSize.setScalar(small ? 1024 : 2048)
    this.key.shadow.bias = -0.0004
    this.key.shadow.normalBias = 0.012
    this.key.shadow.camera.near = 1.5
    if (small) this.key.intensity = 58 // he is tiny there: keep him readable
    this.rim.position.set(1.4, 4.6, -4)
    for (const l of [this.key, this.rim]) { l.target.position.set(0, 0.8, 0); this.scene.add(l, l.target) }
    this.scene.add(this.world.group, cloth, this.figure.root, this.debris.group, this.trail.mesh, this.fill)
    if (!small) this.buildComposer()

    addEventListener('hero', this.onHero)
    addEventListener('level-soon', this.onSoon)
    addEventListener('level-up', this.onLevel)
    addEventListener('pointermove', this.onPointer, { passive: true })
    document.addEventListener('visibilitychange', this.wake)
    canvas.addEventListener('webglcontextlost', this.onLost)
  }

  private buildComposer() {
    const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })
    this.composer = new EffectComposer(this.renderer, target)
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.5, 0.5, 1)
    this.composer.addPass(new RenderPass(this.scene, this.camera))
    this.composer.addPass(this.bloom)
    this.composer.addPass(new OutputPass())
  }

  // ---- called by the app ----
  setSize(w: number, h: number, frame: Frame, wide: boolean) {
    const moved = w !== this.w || h !== this.h
    this.frame = frame
    this.wide = wide
    if (!moved) return
    this.w = w; this.h = h
    this.resize()
  }
  private resize() {
    this.renderer.setPixelRatio(this.ratio)
    this.renderer.setSize(this.w, this.h, false)
    this.composer?.setPixelRatio(this.ratio)
    this.composer?.setSize(this.w, this.h)
    this.camera.aspect = this.w / this.h
  }
  setPage(path: string) { this.goalView = VIEWS[path] ?? VIEWS['/'] }
  setHero(change: Partial<HeroState>) {
    this.state = { ...this.state, ...change }
    this.want = this.state.form
  }
  /** The start-up window has closed: fly in. */
  enter() { this.entered = true }
  /** Give the page back early; the change itself plays on. */
  endCinema() { if (this.grand) { this.grand = false; this.onCinema(false) } }
  turn(by: number) { this.spinTo += by }
  start() { this.wake() }
  poke(move: Move3, power = 0.5) { if (this.move !== 'evolve') this.begin(move, power) }

  private onHero = (e: Event) => { const c = (e as CustomEvent<HeroCue>).detail; this.poke(c.move ?? 'attack', c.power) }
  private onSoon = () => { this.holding = true }
  private onLevel = (e: Event) => {
    const { new_rank } = (e as CustomEvent<LevelUp>).detail
    this.holding = true
    setTimeout(() => {
      if (!this.alive) return
      this.holding = false
      this.grand = new_rank
      if (new_rank) { this.changed = false; this.spinTo = Math.round(this.spinTo / 6.2832) * 6.2832; this.onCinema(true); this.begin('evolve', 1) } else { this.begin('cheer', 1); rift.energy += 1 }
    }, LEVEL_UP_MS + 100)
  }
  private onPointer = (e: PointerEvent) => { if (e.pointerType === 'mouse') { this.mouse.tx = (e.clientX / innerWidth) * 2 - 1; this.mouse.ty = (e.clientY / innerHeight) * 2 - 1 } }
  private onLost = (e: Event) => { e.preventDefault(); if (this.alive) this.onFail() }
  private wake = () => {
    cancelAnimationFrame(this.raf)
    if (document.hidden || !this.alive) return
    this.last = performance.now()
    this.raf = requestAnimationFrame(this.loop)
  }

  // ---- behaviour ----
  /** New armour, and the gate that goes with it. */
  private become() {
    this.world.setGate(this.state.gate, this.state.color, this.state.deep)
    return this.figure.setForm(this.want)
  }
  private begin(move: Move3, power = 0.5) { this.move = move; this.since = 0; this.power = power }

  private act(dt: number) {
    this.since += dt
    const { figure } = this, at = (moment: number) => this.since > moment && this.since - dt <= moment
    if (!this.holding && this.changed && this.want !== figure.form) this.become()
    const length = LENGTH3[this.move]
    if (length && this.since >= length) {
      if (this.move === 'evolve') { this.onCinema(false); this.grand = false }
      this.begin('idle')
      this.wait = 4
    }
    const rest = this.state.resting
    if (this.move === 'idle' && rest && this.since > 1.5) this.begin('rest')
    if (this.move === 'rest' && !rest) this.begin('idle')
    const room = this.wide ? 0.75 : 0.35
    if (this.move === 'idle' && (this.wait -= dt) < 0) {
      this.goal = (Math.random() * 2 - 1) * room
      if (Math.abs(this.goal - this.x) < 0.25) this.goal = this.x > 0 ? -room * 0.6 : room * 0.6
      this.begin('walk')
    }
    let look = this.wide ? -0.42 : -0.3
    if (this.move === 'walk' && this.goal !== null) {
      const way = Math.sign(this.goal - this.x)
      look = way * 1.25
      if (Math.abs(this.face - look) < 0.5) this.x += way * dt * 0.62
      if ((this.goal - this.x) * way <= 0) { this.goal = null; this.wait = 6 + Math.random() * 8; this.begin('idle') }
    }
    if (this.move === 'evolve' || this.move === 'cheer') look = -0.12
    this.face += (look - this.face) * (1 - Math.exp(-dt * 5))

    const target = pose3(this.move, this.move === 'idle' || this.move === 'rest' ? this.time : this.since, figure.form, this.power)
    const ease = 1 - Math.exp(-dt * (this.move === 'attack' ? 30 : this.move === 'walk' ? 13 : this.move === 'cheer' ? 9 : 6))
    for (const k of Object.keys(target) as (keyof Pose3)[]) this.pose[k] = this.pose[k].map((v, i) => v + (target[k][i] - v) * ease) as P3
    figure.apply(this.pose)
    figure.root.position.set(this.x, 0, 0)
    figure.root.rotation.y = this.face + this.spin

    if (this.move === 'attack' && at(0.72)) {
      const tip = figure.edge()[1].setY(0.03)
      this.debris.throw('spark', Math.round(16 + this.power * 50), tip, 2.2 + this.power * 2.4)
      this.debris.throw('dust', Math.round(8 + this.power * 18), tip, 0.9 + this.power, 0.3)
      this.debris.slam(tip, this.power)
      this.shake = 0.3 + this.power * 0.9
      this.slow = 0.07 // the blow lands: time catches for an instant
    }
    if (this.move === 'evolve') {
      const feet = new THREE.Vector3(this.x, 0.05, 0)
      if (this.since < CHANGE_AT3 && Math.random() < 0.25 + this.since * 0.4) this.debris.throw('dust', 2, feet, 0.5 + this.since * 0.6, 0.9)
      if (at(0.4)) rift.energy += 1.2
      if (!this.changed && this.since > CHANGE_AT3 - 0.15) {
        this.changed = true
        const { added } = this.become()
        this.flying = added.map((o, i) => ({ o, from: new THREE.Vector3((Math.random() - 0.5) * 4, 0.6 + Math.random() * 2.2, 0.8 + Math.random() * 2), delay: 0.05 + (i / Math.max(1, added.length)) * 1.15, done: false }))
        this.debris.throw('dust', 60, feet, 2.2, 0.6)
        this.debris.slam(feet, 1)
        this.shake = 1
        rift.energy += 1.6
      }
    }
    for (const f of this.flying) { // plates fly in and lock on, one after another
      f.delay -= dt
      const k = Math.min(1, Math.max(0, 1 + f.delay / -0.45 - 1)), e = 1 - (1 - k) ** 3
      f.o.position.copy(f.from).multiplyScalar(1 - e)
      f.o.rotation.set((1 - e) * 4, (1 - e) * 5, 0)
      f.o.scale.setScalar(k > 0 ? 0.4 + 0.6 * e : 0.0001)
      if (k >= 1 && !f.done) {
        f.done = true
        f.o.position.set(0, 0, 0); f.o.rotation.set(0, 0, 0); f.o.scale.setScalar(1)
        this.debris.throw('spark', 9, f.o.getWorldPosition(new THREE.Vector3()), 1.7, 0.2)
        this.shake = Math.max(this.shake, 0.22)
      }
    }
    if (this.flying.length && this.flying.every((f) => f.done)) this.flying = []
    figure.tick(dt, this.time, 0.7 + rift.energy * 1.4)
    this.trail.update(this.move === 'attack' && this.since > 0.46 && this.since < 0.84 ? figure.edge() : null)
    this.debris.update(dt)
  }

  private shoot(dt: number) {
    const k = 1 - Math.exp(-dt * 2.2), { mouse } = this
    this.view = this.view.map((v, i) => v + (this.goalView[i] - v) * k)
    mouse.x += (mouse.tx - mouse.x) * k; mouse.y += (mouse.ty - mouse.y) * k
    this.spin += (this.spinTo - this.spin) * (1 - Math.exp(-dt * 9))
    if (this.entered) this.intro += (0 - this.intro) * (1 - Math.exp(-dt * 1.35))
    const cinema = this.move === 'evolve' && this.grand
    this.close += ((cinema ? 1 : 0) - this.close) * (1 - Math.exp(-dt * 2.6))
    this.shake *= Math.exp(-dt * 5)

    const [turn, high, zoom, up] = this.view, c = this.close
    // How far back the camera stands so that the warrior is exactly as tall as the layout asks.
    const tall = this.frame.tall * zoom * (1 - c) + this.h * (this.wide ? 0.66 : 0.42) * c
    // On tall screens that would be far off, inside the city; there the lens zooms in or out instead.
    const reach = (1.85 * this.h) / tall, back = Math.min(11, reach / (2 * Math.tan((FOV * Math.PI) / 360))) + this.intro * 16
    this.camera.fov = (360 / Math.PI) * Math.atan(reach / (2 * Math.min(11, reach / (2 * Math.tan((FOV * Math.PI) / 360)))))
    this.debris.setScale((this.h * this.ratio) / (2 * Math.tan((this.camera.fov * Math.PI) / 360)))
    const orbit = turn + mouse.x * (this.wide ? 0.07 : 0) + this.intro * (1.5 + Math.sin(this.time * 0.1) * 0.12) + c * Math.sin(Math.min(1, this.since / 4) * 3.1 - 1.5) * 0.75
    const tilt = high + mouse.y * -0.03 + this.intro * 0.62 + c * 0.02
    const eye = new THREE.Vector3(Math.sin(orbit) * Math.cos(tilt), Math.sin(tilt), Math.cos(orbit) * Math.cos(tilt)).multiplyScalar(back)
    const middle = new THREE.Vector3(0, 0.93, 0)
    this.camera.position.copy(middle).add(eye)
    this.camera.position.y = Math.max(0.35, this.camera.position.y)
    const j = this.shake * 0.035, s = this.time * 47
    this.camera.position.x += Math.sin(s) * j; this.camera.position.y += Math.sin(s * 1.37) * j
    this.camera.lookAt(middle.x, middle.y + up * (1 - c), middle.z)
    // Slide the picture so that he stands where the layout wants him.
    const cx = this.frame.cx + (this.w / 2 - this.frame.cx) * c, cy = (this.frame.feet - this.frame.tall / 2) * (1 - c) + this.h * 0.52 * c
    this.camera.setViewOffset(this.w, this.h, this.w / 2 - cx, this.h / 2 - cy, this.w, this.h)

    // The gate tears open as you arrive. Before an evolution it is choked shut, then bursts open one tier stronger.
    const choke = this.move === 'evolve' && !this.changed ? Math.max(0.03, 1 - this.since / (CHANGE_AT3 - 0.3)) : 1
    const wantOpen = this.entered ? choke : 0.06
    this.open += (wantOpen - this.open) * (1 - Math.exp(-dt * (choke < 1 ? 9 : this.move === 'evolve' ? 6 : 1.6)))
    this.world.update(dt, this.time, Math.min(0.8, rift.energy * 0.6), new THREE.Vector3(this.wide ? 0.1 : 0.15, 0, -4.1), this.wide ? 0.83 : 0.6, this.open, this.camera)
    this.rim.color.copy(this.world.u.uColor.value)
    this.rim.intensity = 85 * (0.25 + this.open * 0.75) * (1 + Math.min(1, rift.energy) * 0.35)
    this.fill.color.set('#5d6675').lerp(this.world.u.uColor.value, 0.25)
    if (this.bloom) this.bloom.strength = 0.3 + Math.min(1, rift.energy) * 0.12
  }

  private loop = (now: number) => {
    this.raf = requestAnimationFrame(this.loop)
    const gap = now - this.last
    if (gap < 14) return
    this.last = now
    if (!this.w || this.paused || (!this.wide && !this.grand && scrollY > this.h * 0.9)) return
    const real = Math.min(0.05, gap / 1000)
    this.slow = Math.max(0, this.slow - real)
    const dt = this.slow > 0 ? real * 0.08 : real
    this.time += dt
    fire.value = this.time
    rift.energy *= Math.exp(-dt * 1.1)
    this.act(dt)
    this.shoot(real)
    if (this.composer) this.composer.render(); else this.renderer.render(this.scene, this.camera)

    // Hopeless on this device: hand over to the 2D picture (the first frames only prepare the shaders).
    this.stuck = gap > 180 && gap < 5000 && this.time > 0.3 ? this.stuck + 1 : Math.max(0, this.stuck - 0.5)
    if (this.stuck > 8) { this.onFail(); return }
    // Keep it smooth: if frames run late, draw fewer pixels, then drop the glow pass.
    this.heavy = gap > 38 && gap < 400 ? this.heavy + 1 : Math.max(0, this.heavy - 0.6)
    if (this.heavy > (this.ratio > 0.8 ? 14 : 24)) {
      this.heavy = 0
      if (this.ratio > 0.8) { this.ratio = Math.max(0.75, this.ratio * 0.78); this.resize() } else if (this.composer) { this.composer.dispose(); this.composer = this.bloom = null } else if (gap > 55) this.onFail() // nothing left to give up
    }
  }

  /** For tests: put the scene in a given moment without waiting for it. */
  settle(seconds: number) { cancelAnimationFrame(this.raf); this.intro = 0; this.open = 1; this.entered = true; this.view = [...this.goalView]; this.heavy = -1e9; for (let i = 0; i < seconds * 40; i++) { this.time += 0.025; this.act(0.025) } }

  dispose() {
    this.alive = false
    cancelAnimationFrame(this.raf)
    removeEventListener('hero', this.onHero)
    removeEventListener('level-soon', this.onSoon)
    removeEventListener('level-up', this.onLevel)
    removeEventListener('pointermove', this.onPointer)
    document.removeEventListener('visibilitychange', this.wake)
    this.composer?.dispose()
    this.figure.dispose()
    this.renderer.dispose()
  }
  /** For tests: draw one frame now. */
  still() { this.shoot(0.0001); if (this.composer) this.composer.render(); else this.renderer.render(this.scene, this.camera) }
}
