// The army of darkness that answers the hero: pikemen, wardens with gate shields, and one crowned reaper.
// Empty suits of armour held up by smoke. They stand behind him, dive through the floor when called, and strike at his side.
import * as THREE from 'three'
import { LEGION as RANKS, SUIT_SIZE as SIZE, type Suit } from '@/constants/legion'
import { Figure } from './figure'
import { stand, through, type Pose3 } from './poses'
import { fire, spirit } from './surface'

/** Where they come up beside the hero when called: [x, z]. */
const FRONT: [number, number][] = [[0.95, 0.5], [-1.0, 0.35], [-1.6, 0.0], [1.6, 0.05], [2.15, 0.45], [-2.2, 0.4], [-2.7, -0.2]]
/** The call, in seconds: sink, rise in front, strike, sink again, back in line. */
const SINK = 0.7, RISE = 1.35, STRIKE = 2.0, LEAVE = 2.75, HOME = 3.25, DONE = 4.0
const smooth = (a: number, b: number, t: number) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k) }

function smoke() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: fire, uColor: spirit }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'varying vec2 v;varying float k;void main(){v=uv;vec4 c=modelMatrix*vec4(0.,0.,0.,1.);k=c.x*3.1+c.z*7.;vec3 f=normalize(vec3(cameraPosition.x-c.x,0.,cameraPosition.z-c.z));vec3 r=vec3(f.z,0.,-f.x);vec2 s=vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));vec3 p=c.xyz+r*position.x*s.x+vec3(0.,position.y*s.y,0.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
    fragmentShader: `varying vec2 v;varying float k;uniform float uTime;uniform vec3 uColor;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 p=vec2(v.x*3.+k,v.y*2.6-uTime*.55);float m=smoothstep(.5,.1,abs(v.x-.5))*smoothstep(1.,.15,v.y)*smoothstep(0.,.08,v.y);if(m<.23)discard;float f=n(p+n(p*1.7-uTime*.2)*.9)*.7+.15;float a=smoothstep(.36,.75,f*m*1.6);
 float edge=a*(1.-a)*4.;gl_FragColor=vec4(uColor*edge*.11+vec3(.004,.005,.007)*a,a*.86);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
  })
}

export function poseOf(suit: Suit, time: number, phase: number, way: { march: number; strike: number; salute: number }): Pose3 {
  const sway = Math.sin(time * 1.3 + phase) * 0.012, polearm = suit !== 'warden'
  const base: Pose3 = {
    ...stand(), hips: [0, 0.9 + sway, 0], hipTurn: [0, 0.05, 0], chest: [0.08 + sway, 0, 0], head: [0.22, 0, 0], footR: [-0.2, 0, -0.06], footL: [0.2, 0, 0.08],
    handR: polearm ? [-0.36, 1.12 + sway, 0.26] : [-0.4, 1.0, 0.24], blade: polearm ? [-0.03, 1, 0.04] : [-0.3, 0.92, 0.12], handL: polearm ? [0.4, 0.92, 0.12] : [0.42, 1.0, 0.2],
  }
  if (way.march > 0) {
    const a = time * 5 + phase, foot = (q: number, x: number): [number, number, number] => [x, Math.max(0, Math.sin(q)) * 0.12, -Math.cos(q) * 0.26]
    return { ...base, footR: foot(a, -0.17), footL: foot(a + Math.PI, 0.17), hipTurn: [0.05, Math.cos(a) * 0.12, 0] }
  }
  if (way.salute > 0) return through([[0, base], [1, { ...base, chest: [-0.12, 0, 0], head: [-0.12, 0, 0], handR: [-0.34, 1.62 + Math.sin(time * 8) * 0.03, 0.2], blade: [0.04, 1, 0.12] }]], way.salute)
  if (way.strike > 0) {
    const lunge: Partial<Pose3> = { footR: [-0.2, 0, -0.42], footL: [0.18, 0, 0.42], toeR: [0.5, -0.2, 0], head: [-0.1, 0, 0] }
    const back: Pose3 = { ...base, chest: [-0.05, -0.5, 0], handR: polearm ? [-0.42, 1.2, -0.25] : [-0.4, 1.65, -0.1], blade: polearm ? [0.1, 0.05, 1] : [-0.2, 0.6, -0.75] }
    const hit: Pose3 = { ...base, ...lunge, hips: [0, 0.76, 0.14], chest: [0.3, 0.45, 0], handR: polearm ? [-0.12, 1.1, 0.72] : [0.05, 0.95, 0.72], blade: polearm ? [0, -0.06, 1] : [0.25, -0.3, 0.9] }
    return through([[0, base], [0.4, back], [0.58, hit], [1, hit]], way.strike)
  }
  return base
}

interface Unit { figure: Figure; suit: Suit; x: number; z: number; phase: number; mist: THREE.Mesh[]; born: number; slot: number }

export class Legion {
  readonly group = new THREE.Group()
  units: Unit[] = []
  private plane = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0)
  private mist = smoke()
  private called = 99
  private saluted = 99
  private center = 0
  private spread = 1
  private odd = 0
  /** Where the first soldiers strike, told once per call. */
  onStrike: (at: THREE.Vector3) => void = () => {}
  private small: boolean
  /** `small`: a phone, where half the smoke has to do. */
  constructor(small = false) { this.small = small }

  /** Brings the ranks in line with a form. With `march`, newcomers walk in through the gate. */
  setForm(form: number, march = false) {
    const wanted = RANKS.filter(([least]) => form >= least)
    for (const unit of this.units.splice(wanted.length)) this.remove(unit)
    for (const [, suit, x, z] of wanted.slice(this.units.length)) {
      const cloth = new THREE.Group(), figure = new Figure(cloth, suit)
      figure.setForm(0)
      figure.root.scale.multiplyScalar(SIZE[suit])
      this.group.add(cloth, figure.root)
      const mist = [[1.7, 1.25], [1.5, 0.6]].slice(this.small ? 1 : 0).map(([w, h]) => { const s = new THREE.Mesh(this.plane, this.mist); s.scale.set(w * SIZE[suit], h * SIZE[suit], 1); this.group.add(s); return s })
      this.units.push({ figure, suit, x, z, phase: x * 3 + z, mist, born: march ? 0 : 99, slot: this.units.length })
    }
    this.update(0, 0, true)
  }
  private remove(unit: Unit) { unit.figure.dispose(); unit.figure.root.removeFromParent(); for (const m of unit.mist) m.removeFromParent() }

  /** They dive, come up around `center`, and strike together. */
  call(center: number, wide: boolean) { this.center = center; this.spread = wide ? 1 : 0.8; this.called = 0 }
  salute() { this.saluted = 0 }
  /** Too busy to be drawn sparingly. */
  get active() { return this.called < DONE || this.saluted < 3 || this.units.some((u) => u.born < 4) }

  update(dt: number, time: number, all = false) {
    const before = this.called
    this.called += dt
    this.saluted += dt
    if (before < STRIKE && this.called >= STRIKE && this.units.some((u) => u.suit !== 'reaper')) this.onStrike(new THREE.Vector3(this.center + 0.75 * this.spread, 0.05, 1.5))
    const c = this.called, busy = this.active
    this.odd ^= 1
    this.units.forEach((unit, i) => {
      unit.born += dt
      // Standing still they breathe slowly: every other frame is enough, half of them at a time.
      if (!all && !busy && (i & 1) !== this.odd) return
      const { figure, suit, phase, mist } = unit, step = busy || all ? dt : dt * 2, height = 2.3 * SIZE[suit]
      const away = suit !== 'reaper' && c < DONE, front = away && c >= SINK && c < LEAVE + 0.3, late = (i % 3) * 0.07
      let { x, z } = unit, y = 0
      if (front) { x = this.center + FRONT[unit.slot][0] * this.spread; z = FRONT[unit.slot][1] }
      if (away) y = -height * (c < SINK ? smooth(0.15 + late, SINK, c) : c < LEAVE ? 1 - smooth(SINK + 0.05 + late, RISE + late, c) : c < LEAVE + 0.3 ? smooth(LEAVE - 0.05, LEAVE + 0.3, c) : 1 - smooth(HOME - 0.15 + late, DONE - 0.2, c))
      if (front && c >= LEAVE) y = -height * smooth(LEAVE, LEAVE + 0.3, c)
      const walk = smooth(0.3, 3.4, unit.born), march = unit.born < 3.4 ? 1 : 0
      if (unit.born < 3.5) { x *= walk; z = -4.0 + (z + 4.0) * walk }
      figure.root.position.set(x, y, z)
      figure.root.rotation.y = front ? -0.3 : -x * 0.22
      const salute = suit === 'reaper' && c < DONE ? smooth(PEAK, PEAK + 0.3, c) * (1 - smooth(LEAVE, LEAVE + 0.5, c)) : smooth(0.1 + late * 2, 0.6 + late * 2, this.saluted) * (1 - smooth(2.3, 2.9, this.saluted))
      figure.apply(poseOf(suit, time, phase, { march, salute, strike: front ? Math.min(1, Math.max(0, (c - STRIKE + 0.36) / 0.62)) : 0 }))
      figure.root.visible = y > -height * 0.98
      if (figure.cape) figure.cape.mesh.visible = !away && unit.born > 0.4
      if (!away && step) figure.tick(step, time + phase, 0.5, 0)
      mist.forEach((m, k) => { m.visible = y > -0.25; m.position.set(x, 0, z + (k || this.small ? 0.34 : -0.25)) })
    })
  }
  dispose() { for (const u of this.units) this.remove(u); this.units = []; this.plane.dispose(); this.mist.dispose() }
}
/** The reaper raises his axe over the others' charge. */
const PEAK = 1.4
