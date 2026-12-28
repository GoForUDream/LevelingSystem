// A turntable for the title list: one warrior on a small stage, plus stills of every form.
import * as THREE from 'three'
import { RANK_LADDER } from '@/constants/ranks'
import { Figure } from './figure'
import { pose3, stand } from './poses'
import { fire } from './surface'
import { studio } from './textures'

const stills = new Map<string, string>()

export class Showcase {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(26, 1, 0.1, 30)
  private cloth = new THREE.Group()
  private figure = new Figure(this.cloth)
  private rim = new THREE.DirectionalLight('#5cc8ff', 4)
  private veil = new THREE.MeshStandardMaterial({ color: '#07080c', roughness: 0.55, metalness: 0.4 })
  private raf = 0
  private last = 0
  private time = 0
  private turn = -0.5
  private hidden = false
  private canvas: HTMLCanvasElement

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true })
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.1
    this.renderer.shadowMap.enabled = true
    this.scene.environment = studio(this.renderer, '#bcd4ff').texture
    this.scene.environmentIntensity = 0.5
    const key = new THREE.DirectionalLight('#e6ebf5', 1.9)
    key.position.set(-2, 3.4, 4)
    key.castShadow = true
    key.shadow.mapSize.setScalar(1024)
    key.shadow.normalBias = 0.02
    Object.assign(key.shadow.camera, { left: -1.6, right: 1.6, top: 2.2, bottom: -1.2 })
    this.rim.position.set(2, 3, -4)
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.86, 0.12, 8), new THREE.MeshStandardMaterial({ color: '#1a1c22', roughness: 0.8, flatShading: true }))
    plinth.position.y = -0.06
    plinth.receiveShadow = true
    this.scene.add(key, this.rim, plinth, this.cloth, this.figure.root)
  }

  show(form: number, hidden: boolean) {
    this.hidden = hidden
    this.rim.color.set(RANK_LADDER[form].color)
    this.figure.setForm(form)
    this.figure.apply(stand(form))
  }
  spin(by: number) { this.turn += by }

  private draw(w: number, h: number, dpr: number, yaw: number) {
    const look = this.hidden ? this.veil : null
    this.figure.root.traverse((o) => { if (o instanceof THREE.Mesh) { o.userData.own ??= o.material; o.material = look ?? o.userData.own } })
    if (this.figure.cape) { const m = this.figure.cape.mesh; m.userData.own ??= m.material; m.material = look ?? m.userData.own }
    this.renderer.setPixelRatio(dpr)
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.position.set(Math.sin(yaw) * 5.6, 1.35, Math.cos(yaw) * 5.6)
    this.camera.lookAt(0, 0.98, 0)
    this.camera.updateProjectionMatrix()
    this.renderer.render(this.scene, this.camera)
  }

  /** A picture of one form, drawn once per visit. */
  still(form: number, hidden: boolean): string {
    const key = `${form}${hidden}`
    if (!stills.has(key)) {
      this.show(form, hidden)
      for (let i = 0; i < 40; i++) this.figure.tick(0.02, i * 0.02, 0.4)
      this.draw(76, 92, 2, 0.45)
      stills.set(key, this.canvas.toDataURL('image/webp', 0.9))
    }
    return stills.get(key)!
  }

  start() {
    const loop = (now: number) => {
      this.raf = requestAnimationFrame(loop)
      const dt = Math.min(0.05, (now - this.last) / 1000)
      if (dt < 0.014) return
      this.last = now
      this.time += dt
      fire.value = this.time
      this.turn += dt * 0.45
      this.figure.apply(pose3('idle', this.time, this.figure.form))
      this.figure.tick(dt, this.time, 0.5)
      const w = this.canvas.clientWidth, h = this.canvas.clientHeight
      if (w && h) this.draw(w, h, Math.min(devicePixelRatio || 1, 2), this.turn)
    }
    this.stop()
    this.last = performance.now()
    this.raf = requestAnimationFrame(loop)
  }
  stop() { cancelAnimationFrame(this.raf) }
  dispose() { this.stop(); this.figure.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss() }
}
