// Runs the 3D scene: the world, the warrior's behaviour, the camera and the picture quality.
import * as THREE from 'three'
import { LEVEL_UP_MS, type HeroCue, type LevelUp } from '@/lib/fx'
import { rift } from '@/scene/energy'
import { Cape } from './cape'
import { Dark } from './dark'
import { Debris, Trail } from './debris'
import { Figure } from './figure'
import { Legion } from './legion'
import type { Quality } from './mode'
import { beat, Governor, refreshRate, SCALES } from './pace'
import { lightBuffer, Picture } from './picture'
import { CHANGE_AT3, CUTS3, dash, LENGTH3, PLUNGE3, pose3, stand, type Move3, type P3, type Pose3 } from './poses'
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
/** Upper limits; the governor picks the sharpness below them. */
const QUALITY: Record<Quality, { sharp: number; shadow: number; glow: boolean }> = {
  high: { sharp: 1.5, shadow: 1536, glow: true }, medium: { sharp: 1, shadow: 1024, glow: true }, low: { sharp: 0.75, shadow: 768, glow: false },
}
const TOUCH = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchmove'] as const
export interface Report { fps: number; hz: number; sharp: number; gpu: string }
interface Clock { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number }

export class Stage {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 400)
  private world: ReturnType<typeof createWorld>
  private figure: Figure
  private debris = new Debris()
  private dark = new Dark()
  private legion = new Legion(innerWidth < 900)
  private trails = { R: new Trail(false), L: new Trail(true) }
  private key = new THREE.SpotLight('#dfe6f2', 74, 14, 0.42, 0.7, 1.6)
  private rim = new THREE.SpotLight('#5cc8ff', 85, 20, 0.5, 0.8, 1.6)
  private edge = new THREE.SpotLight('#5cc8ff', 60, 9, 0.4, 0.8, 1.6)
  private fill = new THREE.HemisphereLight('#5d6675', '#050608', 0.4)
  /** Finishing passes; phones draw straight to the screen, which suits their chips better. */
  private picture: Picture | null = null
  private backdrop = lightBuffer(true)
  private seenFrom = new THREE.Matrix4()
  private stale = 0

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
  private pose: Pose3 = stand()
  private x = 0
  private face = 0
  private goal: number | null = null
  private wait = 5
  private flying: { o: THREE.Object3D; from: THREE.Vector3; delay: number; done: boolean }[] = []

  private raf = 0
  private last = 0
  private time = 0
  private ratio = 1
  private quality: Quality
  private governor = new Governor()
  private gaps: number[] = []
  private hz: number
  private tick = 0
  private lastTick = 0
  private lastTouch = 0
  private page = '/'
  private stamps: number[] = []
  private clock: Clock | null = null
  private query: WebGLQuery | null = null
  private gpuMs: number | null = null
  private alive = true
  /** While true nothing is drawn: another 3D view is on top. */
  paused = false
  onCinema: (on: boolean) => void = () => {}
  onFail: () => void = () => {}

  constructor(canvas: HTMLCanvasElement, state: HeroState, quality: Quality, hz: number) {
    const small = innerWidth < 900
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: small, powerPreference: 'high-performance' })
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.12
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.shadowMap.autoUpdate = false
    this.quality = quality
    this.hz = hz || 60
    this.clock = this.renderer.getContext().getExtension('EXT_disjoint_timer_query_webgl2') as Clock | null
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
    this.legion.setForm(state.form)
    this.legion.onStrike = (at) => {
      this.debris.throw('dust', 26, at, 1.6, 0.8)
      this.debris.slam(at, 0.4 + this.power * 0.6)
      this.shake = 0.5 + this.power * 0.6
      this.slow = 0.07
    }
    this.pose = pose3(state.resting ? 'rest' : 'idle', 0)
    if (state.resting) this.move = 'rest'
    this.key.position.set(-2.6, 3.4, 4.2)
    this.key.castShadow = true
    this.key.shadow.mapSize.setScalar(QUALITY[quality].shadow)
    this.key.shadow.bias = -0.0004
    this.key.shadow.normalBias = 0.012
    this.key.shadow.camera.near = 1.5
    if (small) this.key.intensity = 92 // he is tiny there: keep him readable
    this.rim.position.set(1.4, 4.6, -4)
    this.edge.position.set(-2.4, 2.8, -1.2) // draws his outline against his own army
    for (const l of [this.key, this.rim, this.edge]) { l.target.position.set(0, 0.8, 0); this.scene.add(l, l.target) }
    this.scene.add(this.world.group, cloth, this.figure.root, this.debris.group, this.dark.group, this.legion.group, this.trails.R.mesh, this.trails.L.mesh, this.fill)
    this.scene.background = this.backdrop.texture
    if (!small) { this.picture = new Picture(); this.picture.glow = QUALITY[quality].glow }
    this.ratio = this.sharpest(1) // start plain, sharpen once there is proven room

    addEventListener('hero', this.onHero)
    addEventListener('level-soon', this.onSoon)
    addEventListener('level-up', this.onLevel)
    addEventListener('pointermove', this.onPointer, { passive: true })
    for (const e of TOUCH) addEventListener(e, this.onTouch, { passive: true })
    document.addEventListener('visibilitychange', this.wake)
    canvas.addEventListener('webglcontextlost', this.onLost)
  }

  /** The sharpest step allowed by the screen and the chosen quality, up to `limit`. */
  private sharpest(limit = 9) {
    const top = Math.min(devicePixelRatio || 1, QUALITY[this.quality].sharp, limit)
    return [...SCALES].reverse().find((s) => s <= top + 0.001) ?? SCALES[0]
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
    const w = Math.max(2, Math.round(this.w * this.ratio)), h = Math.max(2, Math.round(this.h * this.ratio))
    this.picture?.setSize(w, h)
    this.backdrop.setSize(Math.ceil(w * 0.5), Math.ceil(h * 0.5))
    this.stale = 99
    this.camera.aspect = this.w / this.h
    this.governor.reset()
  }
  setQuality(quality: Quality) {
    this.quality = quality
    this.ratio = this.sharpest(1)
    this.key.shadow.mapSize.setScalar(QUALITY[quality].shadow)
    this.key.shadow.map?.dispose()
    this.key.shadow.map = null
    if (this.picture) this.picture.glow = QUALITY[quality].glow
    this.governor = new Governor()
    this.resize()
  }
  report(): Report {
    const gl = this.renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info'), now = performance.now(), recent = this.stamps.filter((t) => now - t < 1500)
    return { fps: recent.length > 1 ? Math.round(((recent.length - 1) * 1000) / (recent[recent.length - 1] - recent[0])) : 0, hz: this.hz, sharp: this.ratio, gpu: String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '') }
  }
  setPage(path: string) { this.page = path; this.goalView = VIEWS[path] ?? VIEWS['/'] }
  setHero(change: Partial<HeroState>) {
    this.state = { ...this.state, ...change }
    this.want = this.state.form
  }
  /** The start-up window has closed: fly in. */
  enter() { this.entered = true }
  /** Give the page back early; the change itself plays on. */
  endCinema() { if (this.grand) { this.grand = false; this.onCinema(false) } }
  turn(by: number) { this.spinTo += by }
  /** Prepares every effect while the start-up window is still up, so that none of them stutters on first use. */
  async start() {
    const cape = new Cape(0.4, 0.8, 0.15), { renderer, scene, camera, trails, dark } = this, recruits = new Legion()
    cape.mesh.scale.setScalar(0.001)
    scene.add(cape.mesh)
    if (!this.legion.units.length) { recruits.setForm(2); recruits.group.scale.setScalar(0.001); scene.add(recruits.group) } // their materials too
    dark.warm(true)
    this.shoot(0.0001)
    trails.R.mesh.visible = trails.L.mesh.visible = true
    try {
      renderer.setRenderTarget(this.backdrop)
      await renderer.compileAsync(this.world.far, camera)
      renderer.setRenderTarget(this.picture?.scene ?? null)
      await renderer.compileAsync(scene, camera)
    } catch (error) { console.warn('3D warm-up skipped', error) }
    const done = () => { cape.dispose(); recruits.group.removeFromParent(); recruits.dispose(); dark.warm(false); trails.R.mesh.visible = trails.L.mesh.visible = false }
    if (!this.alive) { done(); return }
    this.draw()
    done()
    this.wake()
  }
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
  private onTouch = () => { this.lastTouch = performance.now() }
  private onLost = (e: Event) => { e.preventDefault(); if (this.alive) this.onFail() }
  private wake = () => {
    cancelAnimationFrame(this.raf)
    if (document.hidden || !this.alive) return
    this.last = this.lastTick = this.lastTouch = performance.now()
    this.gaps = []
    this.governor.reset()
    this.raf = requestAnimationFrame(this.loop)
  }

  // ---- behaviour ----
  /** New armour, and the gate that goes with it. */
  private become() {
    this.world.setGate(this.state.gate, this.state.color, this.state.deep)
    this.legion.setForm(this.want, this.move === 'evolve') // a new title brings a new soldier
    return this.figure.setForm(this.want)
  }
  private begin(move: Move3, power = 0.5) {
    this.move = move; this.since = 0; this.power = power
    if (move === 'cheer') this.legion.salute()
  }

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

    const target = pose3(this.move, this.move === 'idle' || this.move === 'rest' ? this.time : this.since, this.power)
    const ease = 1 - Math.exp(-dt * (this.move === 'attack' ? 34 : this.move === 'call' ? 16 : this.move === 'walk' ? 13 : this.move === 'cheer' ? 9 : 6))
    for (const k of Object.keys(target) as (keyof Pose3)[]) this.pose[k] = this.pose[k].map((v, i) => v + (target[k][i] - v) * ease) as P3
    figure.apply(this.pose)
    const turned = this.face + this.spin, ahead = this.move === 'attack' ? dash(this.since, this.power) : 0
    figure.root.position.set(this.x + Math.sin(turned) * ahead, 0, Math.cos(turned) * ahead)
    figure.root.rotation.y = turned

    if (this.move === 'attack') {
      if (at(0.3)) this.debris.throw('dust', Math.round(8 + this.power * 14), figure.root.position.clone().setY(0.05), 0.8 + this.power, 0.4)
      CUTS3.forEach((moment, i) => {
        if (!at(moment - 0.03)) return
        const front = new THREE.Vector3(0, 1.05, 0.55).applyAxisAngle(new THREE.Vector3(0, 1, 0), turned).add(figure.root.position)
        this.dark.cut(!i, front, turned, this.power)
        this.debris.throw('spark', Math.round(6 + this.power * 20), front, 1.8 + this.power * 2)
        this.shake = Math.max(this.shake, 0.25 + this.power * 0.5)
        this.slow = 0.05 // the blow lands: time catches for an instant
      })
    }
    if (this.move === 'call' && at(PLUNGE3)) {
      const feet = new THREE.Vector3(this.x, 0.04, 0.4)
      this.dark.spread(this.x, this.power)
      this.legion.call(this.x, this.wide)
      this.debris.throw('dust', 24, feet, 1.5, 0.5)
      this.debris.slam(feet, 0.3)
      this.shake = 0.5 + this.power * 0.5
      rift.energy += 0.8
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
    this.trails.R.update(this.move === 'attack' && this.since > 0.42 && this.since < 0.68 ? figure.edge('R') : null)
    this.trails.L.update(this.move === 'attack' && this.since > 0.68 && this.since < 0.98 ? figure.edge('L') : null)
    this.dark.update(dt)
    this.legion.update(dt, this.time)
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
    this.edge.color.copy(this.world.u.uColor.value)
    this.rim.intensity = 85 * (0.25 + this.open * 0.75) * (1 + Math.min(1, rift.energy) * 0.35)
    this.fill.color.set('#5d6675').lerp(this.world.u.uColor.value, 0.25)
    if (this.picture) this.picture.strength = 0.145 + Math.min(1, rift.energy) * 0.07
  }

  /** One finished picture. */
  private draw() {
    const { renderer, camera, picture } = this, moving = !camera.matrixWorld.equals(this.seenFrom) || this.move === 'evolve'
    // The far city and sky barely change: redraw them when the camera moves, otherwise now and then.
    if (moving || ++this.stale >= 3) {
      this.stale = 0
      this.seenFrom.copy(camera.matrixWorld)
      renderer.setRenderTarget(this.backdrop)
      renderer.render(this.world.far, camera)
    }
    renderer.shadowMap.needsUpdate = this.move === 'attack' || this.move === 'call' || this.move === 'evolve' || this.frames++ % 2 === 0
    renderer.setRenderTarget(picture?.scene ?? null)
    renderer.render(this.scene, camera)
    picture?.present(renderer)
  }
  private frames = 0

  /** Nothing much to see: the page covers the scene, or nobody has touched anything for a while. */
  private quiet(now: number) {
    if (this.intro > 0.02 || (this.move !== 'idle' && this.move !== 'rest') || this.view.some((v, i) => Math.abs(v - this.goalView[i]) > 0.02)) return false
    return (this.page !== '/' && this.page !== '/settings') || now - this.lastTouch > 45_000
  }

  /** How long the graphics card itself took, where the browser tells. */
  private timed(draw: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext, { clock } = this
    if (!clock) { draw(); return }
    if (this.query) {
      if (gl.getQueryParameter(this.query, gl.QUERY_RESULT_AVAILABLE)) {
        const ms = (gl.getQueryParameter(this.query, gl.QUERY_RESULT) as number) / 1e6
        if (!gl.getParameter(clock.GPU_DISJOINT_EXT) && ms > 0) this.gpuMs = this.gpuMs === null ? ms : this.gpuMs * 0.7 + ms * 0.3
        gl.deleteQuery(this.query)
        this.query = null
      }
      draw()
      return
    }
    if (this.frames % 8) { draw(); return }
    const query = gl.createQuery()
    if (!query) { draw(); return }
    gl.beginQuery(clock.TIME_ELAPSED_EXT, query)
    draw()
    gl.endQuery(clock.TIME_ELAPSED_EXT)
    this.query = query
  }

  private loop = (now: number) => {
    this.raf = requestAnimationFrame(this.loop)
    const step = now - this.lastTick
    this.lastTick = now
    if (this.gaps.push(step) >= 60) { this.hz = Math.max(this.hz, refreshRate(this.gaps)); this.gaps = [] }
    const quiet = this.quiet(now), every = beat(this.hz) * (quiet ? 2 : 1), refresh = 1000 / this.hz
    if (++this.tick % every) return
    const gap = now - this.last
    this.last = now
    if (!this.w || this.paused || (!this.wide && !this.grand && scrollY > this.h * 0.9)) return
    this.stamps.push(now)
    if (this.stamps.length > 240) this.stamps.splice(0, 120)
    // Motion follows whole refreshes, not the jitter of the callback.
    const real = Math.min(0.05, (Math.max(1, Math.round(gap / refresh)) * refresh) / 1000)
    this.slow = Math.max(0, this.slow - real)
    const dt = this.slow > 0 ? real * 0.08 : real
    this.time += dt
    fire.value = this.time
    rift.energy *= Math.exp(-dt * 1.1)
    this.act(dt)
    this.shoot(real)
    this.timed(() => this.draw())
    if (quiet) this.governor.reset(); else this.balance(now, gap, every * refresh)
  }

  /** Sharper when there is room, softer when frames run late; the glow goes last, and then the 2D picture takes over. */
  private balance(now: number, gap: number, budget: number) {
    const at = SCALES.indexOf(this.ratio), up = SCALES[at + 1] ?? this.ratio, verdict = this.governor.feed(now, gap, budget, this.gpuMs, (up / this.ratio) ** 2)
    if (verdict === 'hopeless') { this.onFail(); return }
    if (verdict === 'softer' || verdict === 'much softer') {
      if (at > 0) { this.ratio = SCALES[Math.max(0, at - (verdict === 'softer' ? 1 : 2))]; this.resize() } else if (this.picture?.glow) this.picture.glow = false
    } else if (verdict === 'sharper' && up > this.ratio && up <= this.sharpest()) { this.ratio = up; this.resize() }
  }

  /** For tests: put the scene in a given moment without waiting for it. */
  settle(seconds: number) { cancelAnimationFrame(this.raf); this.intro = 0; this.open = 1; this.entered = true; this.view = [...this.goalView]; for (let i = 0; i < seconds * 40; i++) { this.time += 0.025; this.act(0.025) } }

  dispose() {
    this.alive = false
    cancelAnimationFrame(this.raf)
    removeEventListener('hero', this.onHero)
    removeEventListener('level-soon', this.onSoon)
    removeEventListener('level-up', this.onLevel)
    removeEventListener('pointermove', this.onPointer)
    for (const e of TOUCH) removeEventListener(e, this.onTouch)
    document.removeEventListener('visibilitychange', this.wake)
    this.picture?.dispose()
    this.backdrop.dispose()
    this.figure.dispose()
    this.legion.dispose()
    this.renderer.dispose()
  }
  /** For tests: draw one frame now. */
  still() { this.shoot(0.0001); this.stale = 99; this.frames = 0; this.draw() }
}
