// The warrior: an original figure, from a barefoot recruit with a wooden sword to a steel-clad champion.
// Drawn from a small skeleton, so each of the twelve forms shares the same moves.

export interface Pose {
  lean: number; head: number
  armF: number; elbowF: number; armB: number; elbowB: number
  legF: number; kneeF: number; legB: number; kneeB: number
  blade: number; lift: number; shift: number; wind: number; seat: number
}
export interface Look { form: number; level: number; color: string }
type Point = [number, number]

const LINE = '#0a0e17', SKIN = '#d9a077', SKIN_DARK = '#a8704e', HAIR = '#7a3f22'
const LEATHER = '#7d5434', LEATHER_DARK = '#4b3120', CLOTH = '#c9a667', TROUSERS = '#4a4f5e', GOLD = '#d9a94e'
const CAPE = '#1f6468', CAPE_DARK = '#0d2f38', FUR = '#b9a892', FUR_DARK = '#7c6d5c'
const TWO_HANDED = 9

const mix = (a: number, b: number, t: number) => a + (b - a) * t
const down = ([x, y]: Point, angle: number, length: number): Point => [x + Math.sin(angle) * length, y + Math.cos(angle) * length]

export type Move = 'idle' | 'walk' | 'rest' | 'attack' | 'cheer' | 'hurt' | 'evolve'
export const LENGTH: Partial<Record<Move, number>> = { attack: 1.2, cheer: 2.2, hurt: 1.9, evolve: 3.2 }
export const CHANGE_AT = 1.5

/** Ready stance: feet planted wide, sword on the shoulder. */
export const stance = (): Pose => ({
  lean: 0.05, head: 0, legF: 0.3, kneeF: 0.2, legB: -0.3, kneeB: 0.12, lift: 0, shift: 0, wind: 0, seat: 0,
  armF: -0.3, elbowF: 2.0, blade: -0.95,
  armB: 0.35, elbowB: 1.05,
})

function through(keys: [number, Pose][], p: number): Pose {
  let i = 0
  while (i < keys.length - 2 && p > keys[i + 1][0]) i++
  const [from, a] = keys[i], [to, b] = keys[i + 1]
  let t = Math.min(1, Math.max(0, (p - from) / (to - from)))
  t = t * t * (3 - 2 * t)
  return Object.fromEntries(Object.keys(a).map((k) => [k, mix(a[k as keyof Pose], b[k as keyof Pose], t)])) as unknown as Pose
}

/** Where every joint should be: `t` is seconds into the move, `power` 0 to 1 how heavy the blow is. */
export function moveTo(move: Move, t: number, form: number, power = 0.5): Pose {
  const base = stance(), two = form >= TWO_HANDED
  const pose = (p: Partial<Pose>): Pose => ({ ...base, ...p })
  const breath = Math.sin(t * 1.8)
  if (move === 'walk') {
    const s = Math.sin(t * 5), c = Math.cos(t * 5)
    return pose({
      lean: 0.1, legF: 0.48 * s, kneeF: 0.14 + 0.7 * Math.max(0, c), legB: -0.48 * s, kneeB: 0.14 + 0.7 * Math.max(0, -c),
      armF: -0.3 + 0.05 * s, elbowF: 2, blade: -1 + 0.04 * c, armB: 0.2 + 0.2 * s, elbowB: 0.8, wind: 0.7,
    })
  }
  if (move === 'rest') return pose({ lean: 0.2 + 0.02 * breath, head: 0.12 + 0.03 * breath, legF: 1.42, kneeF: 1.38, legB: 1.02, kneeB: 1.5, armF: 0.75, elbowF: 0.75, blade: 3.0, armB: 0.85, elbowB: 0.5, seat: 1, wind: -0.1 })
  if (move === 'attack') {
    return through([
      [0, base],
      [0.24, pose({ lean: -0.26, head: 0.12, armF: 2.75, elbowF: 0.75, blade: -1.75, legF: 0.62, kneeF: 0.95, legB: -0.3, kneeB: 0.8, armB: 0.95, elbowB: 0.7, wind: -0.3 })],
      [0.42, pose({ lean: -0.12, armF: 3.0, elbowF: 0.4, blade: -1.15, legF: 0.85, kneeF: 1.3, legB: -0.55, kneeB: 1.0, armB: 1.1, elbowB: 0.6, lift: 5 + power * 22, shift: -10, wind: 0.9 })],
      [0.54, pose({ lean: 0.58, head: -0.1, armF: 1.05, elbowF: 0.1, blade: 1.95, legF: 0.95, kneeF: 1.05, legB: -0.8, kneeB: 0.3, armB: two ? 1 : -0.5, elbowB: 0.5, shift: -24, wind: 1.3 })],
      [0.78, pose({ lean: 0.52, head: -0.15, armF: 1.0, elbowF: 0.08, blade: 2.02, legF: 0.95, kneeF: 1.1, legB: -0.8, kneeB: 0.3, armB: two ? 1 : -0.4, elbowB: 0.6, shift: -24, wind: 0.3 })],
      [1, base],
    ], t / LENGTH.attack!)
  }
  if (move === 'cheer') { // weapon to the sky and a roar
    const shake = t > 0.35 && t < 1.7 ? Math.sin(t * 34) * 0.015 : 0
    return pose({ lean: -0.16 + shake, head: -0.3, armF: 2.95, elbowF: 0.12, blade: 0.08 + 0.05 * Math.sin(t * 9), armB: -0.75, elbowB: 1.0, legF: 0.38, kneeF: 0.12, legB: -0.38, kneeB: 0.1, wind: 0.4 })
  }
  if (move === 'hurt') return pose({ lean: 0.4 + 0.025 * Math.sin(t * 8), head: 0.35, legF: 1.25, kneeF: 1.3, legB: -0.05, kneeB: 1.55, armF: 0.95, elbowF: 0.75, blade: 2.95, armB: 0.3, elbowB: 0.7 })
  if (move === 'evolve') {
    if (t < CHANGE_AT) return pose({ lean: 0.34 + Math.sin(t * 42) * 0.02 * t, head: 0.4, legF: 1.25, kneeF: 1.3, legB: -0.05, kneeB: 1.55, armF: 0.85, elbowF: 0.85, blade: 3.05, armB: 0.7, elbowB: 0.9 })
    return moveTo('cheer', t - CHANGE_AT, form)
  }
  return pose({ lean: base.lean + 0.014 * breath, head: 0.14 * Math.sin(t * 0.43) * Math.sin(t * 0.21), armB: base.armB + 0.04 * breath, elbowF: base.elbowF + 0.03 * breath, wind: 0.12 * Math.sin(t * 0.8) })
}

const growth = (look: Look) => Math.min(1, (look.form / 8) * 0.85 + (look.level / 100) * 0.3)
/** Units from sole to crown. */
export const heightOf = (look: Look) => mix(74, 103, growth(look))

/** Iron at first, then blued steel, then bright steel with gold trim. */
const metal = (f: number): [string, string, string] => (f < 4 ? ['#a7acb3', '#5b616b', '#8a6a3a'] : f < 8 ? ['#b7c6d8', '#46566e', '#a98343'] : ['#e6edf4', '#6c7f98', GOLD])

/** Draws the figure facing right, soles at (0, 0), one unit = 1px. Returns the sword's tip. */
export function drawWarrior(c: CanvasRenderingContext2D, p: Pose, look: Look, time: number): Point {
  const f = look.form, g = growth(look), two = f >= TWO_HANDED
  const [bright, dark, trim] = metal(f)
  c.save()
  c.lineJoin = c.lineCap = 'round'
  const thigh = mix(17, 24, g), shin = mix(17.5, 25, g), trunk = mix(23, 32, g), r = mix(8, 7.4, g)
  const upper = mix(12, 17, g), fore = mix(12, 17, g), bulk = mix(0.86, 1.42, g)

  const reach = (hip: number, knee: number) => Math.cos(hip) * thigh + Math.cos(hip - knee) * shin
  const hip: Point = [0, -Math.max(reach(p.legF, p.kneeF), reach(p.legB, p.kneeB), 8) - p.lift - 2.4]
  const neck: Point = [Math.sin(p.lean) * trunk, hip[1] - Math.cos(p.lean) * trunk]
  const tilt = p.lean * 0.5 + p.head
  const head: Point = [neck[0] + Math.sin(tilt) * r * 1.25 + 1, neck[1] - Math.cos(tilt) * r * 1.25]
  const shoulder = (side: number): Point => [neck[0] + side * 5.4 * bulk, neck[1] + 5.5]

  const shape = (points: Point[], fill: string | CanvasGradient, line = LINE, width = 1) => {
    c.beginPath()
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
    c.closePath()
    c.fillStyle = fill
    c.fill()
    c.strokeStyle = line
    c.lineWidth = width
    c.stroke()
  }
  const limb = (a: Point, b: Point, w1: number, w2: number, fill: string) => {
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2, x = Math.cos(angle), y = Math.sin(angle)
    c.fillStyle = fill
    c.strokeStyle = LINE
    c.lineWidth = 1
    c.beginPath()
    c.moveTo(a[0] + x * w1, a[1] + y * w1)
    // a little muscle in the middle, not a pipe
    c.quadraticCurveTo((a[0] * 2 + b[0]) / 3 + x * w1 * 1.35, (a[1] * 2 + b[1]) / 3 + y * w1 * 1.35, b[0] + x * w2, b[1] + y * w2)
    c.arc(b[0], b[1], w2, angle, angle + Math.PI, true)
    c.quadraticCurveTo((a[0] * 2 + b[0]) / 3 - x * w1 * 1.35, (a[1] * 2 + b[1]) / 3 - y * w1 * 1.35, a[0] - x * w1, a[1] - y * w1)
    c.arc(a[0], a[1], w1, angle + Math.PI, angle, true)
    c.fill()
    c.stroke()
  }
  const along = (a: Point, b: Point, draw: (length: number) => void) => {
    c.save()
    c.translate(...a)
    c.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2)
    draw(Math.hypot(b[0] - a[0], b[1] - a[1]))
    c.restore()
  }
  const steel = (h: number, back = false, w = 6) => {
    const s = c.createLinearGradient(-w, 0, w, h)
    s.addColorStop(0, back ? dark : bright)
    s.addColorStop(0.55, back ? '#38455a' : mixHex(bright, dark, 0.45))
    s.addColorStop(1, back ? '#28334a' : dark)
    return s
  }

  // The sword hand, needed early because a two-handed grip steers the other arm
  const shF = shoulder(1), elF = down(shF, p.armF, upper), hand = down(elF, p.armF + p.elbowF, fore)
  const bladeLength = f < 1 ? 38 : mix(40, 62, Math.min(1, f / 8)) + (two ? 14 + (f - 9) * 5 : 0)
  const guard = two ? 9 : 4.5
  // Never let the point go through the ground: tip the blade forward until it rests on it.
  let aim = p.blade
  const height = -hand[1] - 1, span = bladeLength + guard
  if (-Math.cos(aim) * span > height) aim = Math.PI - Math.acos(Math.min(1, Math.max(-1, height / span)))
  const out: Point = [Math.sin(aim), -Math.cos(aim)]

  if (p.seat > 0.05) { // the boulder it rests on
    const h = Math.max(2, -hip[1] - 4) * p.seat, s = c.createLinearGradient(0, -h, 0, 0)
    s.addColorStop(0, '#4b5a75'); s.addColorStop(1, '#151d2d')
    shape([[-21, 0], [-19, -h * 0.55], [-11, -h * 0.96], [5, -h], [10, -h * 0.6], [14, 0]], s)
  }

  // Cape
  if (f >= 6) {
    const long = mix(34, 78, (f - 6) / 5), wide = mix(8, 14, (f - 6) / 5), back: Point[] = [], front: Point[] = []
    for (let i = 0; i <= 6; i++) {
      const q = i / 6, sway = Math.sin(time * 2.2 - q * 3) * 2.6 * q + p.wind * 24 * q * q
      const x = neck[0] - 5 - sway - q * 7, y = Math.min(-1.5, neck[1] + 4 + q * long * (1 - Math.min(0.4, Math.abs(p.wind) * 0.2)))
      back.push([x - wide * (0.5 + q * 0.65), y])
      front.push([x + wide * (0.6 + q * 0.4), Math.min(-1.5, y + (i % 2) * q * 2)])
    }
    const s = c.createLinearGradient(neck[0] - 20, 0, neck[0] + 8, 0)
    s.addColorStop(0, CAPE); s.addColorStop(1, CAPE_DARK)
    shape([...back, ...front.reverse()], s)
    if (f >= 10) { c.strokeStyle = GOLD; c.lineWidth = 1.4; c.beginPath(); back.forEach(([x, y], i) => (i ? c.lineTo(x + 2, y) : c.moveTo(x + 2, y))); c.stroke() }
  }

  const shield = (at: Point, size: number, turn: number) => {
    c.save()
    c.translate(...at)
    c.rotate(turn)
    c.scale(0.74, 1)
    const disc = (radius: number, fill: string | CanvasGradient) => { c.beginPath(); c.arc(0, 0, radius, 0, 6.3); c.fillStyle = fill; c.fill(); c.strokeStyle = LINE; c.lineWidth = 1; c.stroke() }
    disc(size, f < 5 ? dark : steel(size, false, size))
    disc(size * 0.84, f < 5 ? '#84552f' : CAPE)
    c.lineWidth = 0.8
    if (f < 5) for (const x of [-0.42, 0, 0.42]) { c.beginPath(); c.moveTo(size * x, -size * 0.72); c.lineTo(size * x, size * 0.72); c.stroke() }
    else { c.strokeStyle = trim; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -size * 0.8); c.lineTo(0, size * 0.8); c.moveTo(-size * 0.8, 0); c.lineTo(size * 0.8, 0); c.stroke() }
    disc(size * 0.27, steel(size * 0.4, false, size * 0.3))
    c.restore()
  }
  if (two) shield([neck[0] - 9, neck[1] + 17], 15, -0.2) // slung on the back

  const plate = (side: Point, elbow: Point, back: boolean) => { // shoulder armour, in more layers as it grows
    const layers = f >= 8 ? 3 : f >= 5 ? 2 : 1, w = mix(5, 8.6, Math.min(1, (f - 3) / 6)) * mix(1, 1.15, g)
    along(side, elbow, () => {
      for (let i = layers - 1; i >= 0; i--) shape([[-w + i, i * 3.6 + 2], [-w * 0.8, i * 3.6 - w * 0.5], [0, i * 3.6 - w * 0.95], [w * 0.95, i * 3.6 - w * 0.45], [w + 1 - i, i * 3.6 + 3.5], [0, i * 3.6 + 6]], steel(9, back, w), f >= 8 && !back ? trim : LINE, f >= 8 && !back ? 1.1 : 1)
    })
  }
  const armour = (a: Point, elbow: Point, h: Point, back: boolean) => {
    limb(a, elbow, 3.9 * bulk, 3 * bulk, f >= 4 ? (back ? '#2c3344' : '#4a5468') : back ? SKIN_DARK : SKIN)
    limb(elbow, h, 3.1 * bulk, 2.3 * bulk, back ? SKIN_DARK : SKIN)
    if (f < 1) along(elbow, h, (l) => { for (const y of [0.45, 0.62, 0.79]) { c.strokeStyle = '#e8dcc0'; c.lineWidth = 2; c.beginPath(); c.moveTo(-2.5, l * y); c.lineTo(2.5, l * (y + 0.05)); c.stroke() } })
    else along(elbow, h, (l) => shape([[-3.6 * bulk, l * 0.1], [3.6 * bulk, l * 0.05], [2.9 * bulk, l * 0.92], [-2.8 * bulk, l * 0.92]], f < 4 ? (back ? LEATHER_DARK : LEATHER) : steel(l, back)))
    if (f >= 3 && !(back && f < 4)) plate(a, elbow, back)
  }
  const fist = (h: Point, back: boolean) => { c.beginPath(); c.arc(h[0], h[1], 2.9 * bulk, 0, 6.3); c.fillStyle = f >= 4 ? (back ? dark : bright) : back ? SKIN_DARK : SKIN; c.fill(); c.strokeStyle = LINE; c.lineWidth = 1; c.stroke() }

  // Far arm: carries the shield, or joins the grip of a greatsword
  const shB = shoulder(-1)
  let elB: Point, handB: Point
  if (two) {
    const want: Point = [hand[0] - out[0] * 6, hand[1] - out[1] * 6]
    const dx = want[0] - shB[0], dy = want[1] - shB[1], far = Math.min(upper + fore - 0.5, Math.hypot(dx, dy)), to = Math.atan2(dx, dy)
    elB = down(shB, to - Math.acos(Math.min(1, far / 2 / upper)), upper)
    handB = [shB[0] + Math.sin(to) * far, shB[1] + Math.cos(to) * far]
  } else {
    elB = down(shB, p.armB, upper)
    handB = down(elB, p.armB + p.elbowB, fore)
  }
  armour(shB, elB, handB, true)
  fist(handB, true)

  const leg = (a: number, bend: number, side: number, back: boolean) => {
    const from: Point = [hip[0] + side * 3.4 * bulk, hip[1]], knee = down(from, a, thigh), foot = down(knee, a - bend, shin)
    limb(from, knee, 5 * bulk, 3.8 * bulk, back ? '#2f3340' : TROUSERS)
    limb(knee, foot, 3.8 * bulk, 2.7 * bulk, f < 1 ? (back ? SKIN_DARK : SKIN) : back ? '#2f3340' : TROUSERS)
    if (f >= 6) along(from, knee, (l) => shape([[-3.5 * bulk, l * 0.2], [5.4 * bulk, l * 0.12], [4.6 * bulk, l * 0.8], [-2.8 * bulk, l * 0.82]], steel(l, back)))
    if (f >= 1) along(knee, foot, (l) => {
      const boot = f < 4 ? (back ? LEATHER_DARK : LEATHER) : steel(l, back)
      shape([[-3.7 * bulk, l * (f < 4 ? 0.36 : 0.08)], [4.2 * bulk, l * (f < 4 ? 0.32 : 0.02)], [3.4 * bulk, l * 0.95], [-3 * bulk, l * 0.95]], boot)
      if (f >= 4) shape([[-3.4 * bulk, 1], [0, -4.4], [4.8 * bulk, -1.5], [4 * bulk, 4], [-2 * bulk, 4.6]], steel(6, back), trim, 0.9)
    })
    // The foot stays flat on the ground when it bears weight
    const flat = foot[1] > -4.5
    c.save()
    c.translate(...foot)
    if (!flat) c.rotate(-(a - bend) * 0.8)
    shape([[-3.4 * bulk, -2.6], [2.6 * bulk, -3], [7.6 * bulk, 0.4], [7.6 * bulk, 2.2], [-3.6 * bulk, 2.2]], f < 1 ? (back ? SKIN_DARK : SKIN) : f < 4 ? (back ? LEATHER_DARK : LEATHER) : steel(4, back))
    c.restore()
  }
  leg(p.legB, p.kneeB, -1, true)
  leg(p.legF, p.kneeF, 1, false)

  // Trunk: tunic, leather, mail, then a breastplate
  along(neck, hip, (l) => {
    const w = 8.6 * bulk
    const skirt = (long: number, fill: string | CanvasGradient) => shape([[-w * 0.72, l * 0.8], [w * 0.72, l * 0.8], [w * 0.98, l + long], [w * 0.3, l + long + 2], [-w * 0.35, l + long + 1.5], [-w * 0.98, l + long - 1]], fill)
    skirt(f < 3 ? 7 : 11, f < 3 ? CLOTH : f < 6 ? '#707a8b' : dark)
    shape([[-w * 0.95, 1.5], [-w * 0.3, -1.5], [w * 0.4, -1.5], [w, 2], [w * 0.92, l * 0.38], [w * 0.68, l * 0.9], [-w * 0.68, l * 0.9], [-w * 0.86, l * 0.38]], f < 1 ? CLOTH : f < 4 ? LEATHER : '#59647a')
    if (f < 1) { c.strokeStyle = SKIN; c.lineWidth = 3; c.beginPath(); c.moveTo(w * 0.05, 0); c.lineTo(w * 0.32, l * 0.24); c.stroke() }
    if (f >= 1 && f < 4) { c.strokeStyle = LEATHER_DARK; c.lineWidth = 2.2; c.beginPath(); c.moveTo(-w * 0.75, l * 0.08); c.lineTo(w * 0.7, l * 0.78); c.stroke() }
    if (f >= 4) {
      shape([[-w * 0.96, 1], [-w * 0.3, 2.6], [w * 0.5, 2.6], [w * 1.03, 1.5], [w * 1.12, l * 0.32], [w * 0.7, l * 0.62], [0, l * 0.68], [-w * 0.72, l * 0.6], [-w * 0.98, l * 0.3]], steel(l * 0.7, false, w), trim, 1.1)
      c.strokeStyle = 'rgba(10,14,23,.5)'; c.lineWidth = 1; c.beginPath(); c.moveTo(w * 0.24, 4); c.quadraticCurveTo(w * 0.42, l * 0.34, w * 0.1, l * 0.66); c.stroke()
      if (f >= 7) shape([[-w * 0.68, l * 0.68], [w * 0.7, l * 0.68], [w * 0.68, l * 0.8], [-w * 0.67, l * 0.8]], steel(5, false, w))
    }
    shape([[-w * 0.74, l * 0.82], [w * 0.74, l * 0.82], [w * 0.78, l * 0.96], [-w * 0.78, l * 0.96]], LEATHER_DARK)
    shape([[w * 0.08, l * 0.81], [w * 0.42, l * 0.81], [w * 0.42, l * 0.97], [w * 0.08, l * 0.97]], trim)
    if (f >= 4) { // hanging cloth between the legs
      const sway = Math.sin(time * 2) * 1.2 - p.wind * 3
      shape([[-w * 0.02, l * 0.97], [w * 0.52, l * 0.97], [w * 0.5 + sway, l + 15 + f * 0.7], [w * 0.22 + sway, l + 19 + f * 0.7], [-w * 0.04 + sway, l + 14 + f * 0.7]], CAPE, f >= 8 ? GOLD : LINE)
    }
    if (f >= 6) for (const x of [-0.95, 0.5]) shape([[w * x, l * 0.95], [w * (x + 0.48), l * 0.95], [w * (x + 0.54), l + 11], [w * (x + 0.22), l + 14], [w * (x - 0.06), l + 10]], steel(14, x < 0), f >= 8 ? trim : LINE)
  })

  if (!two && f >= 2) shield([handB[0] + 1.5, handB[1]], mix(11.5, 17, Math.min(1, (f - 2) / 6)), 0.08 + p.lean * 0.4)

  // Head
  c.save()
  c.translate(...head)
  c.rotate(tilt)
  shape([[-r * 0.42, r * 0.5], [r * 0.38, r * 0.6], [r * 0.45, r * 1.5], [-r * 0.6, r * 1.5]], f >= 7 ? dark : SKIN_DARK)
  if (f < 7) {
    shape([[-r * 0.72, -r * 0.7], [r * 0.55, -r * 0.8], [r * 0.8, -r * 0.25], [r * 1.02, r * 0.12], [r * 0.78, r * 0.3], [r * 0.7, r * 0.82], [r * 0.2, r * 1.05], [-r * 0.45, r * 0.62]], SKIN)
    c.fillStyle = LINE
    c.beginPath(); c.ellipse(r * 0.48, -r * 0.06, r * 0.09, Math.sin(time * 0.9) > 0.992 ? 0.2 : r * 0.14, 0, 0, 6.3); c.fill()
    c.strokeStyle = HAIR; c.lineWidth = 1.5; c.beginPath(); c.moveTo(r * 0.22, -r * 0.34); c.lineTo(r * 0.74, -r * 0.24); c.stroke()
    if (f >= 3) shape([[-r * 0.32, r * 0.2], [r * 0.3, r * 0.42], [r * 0.78, r * 0.42], [r * 0.74, r * 0.95], [r * 0.2, r * 1.28], [-r * 0.42, r * 0.8]], HAIR)
    if (f < 4) {
      const sway = Math.sin(time * 2.4) * 1.2 - p.wind * 5 // hair tied back
      shape([[-r * 0.7, -r * 0.6], [-r * 1.5 + sway, -r * 0.5], [-r * 1.75 + sway, r * 0.5], [-r * 1.15 + sway * 0.6, r * 0.15]], HAIR)
      shape([[-r * 0.85, r * 0.42], [-r * 1.05, -r * 0.4], [-r * 0.6, -r * 1.12], [r * 0.2, -r * 1.25], [r * 0.82, -r * 0.8], [r * 0.7, -r * 0.42], [r * 0.05, -r * 0.55], [-r * 0.22, r * 0.1]], HAIR)
      shape([[-r * 1.0, -r * 0.52], [r * 0.8, -r * 0.62], [r * 0.82, -r * 0.36], [-r * 1.0, -r * 0.24]], CAPE)
    } else { // open helm with cheek guard and nose bar
      shape([[-r * 1.0, r * 0.62], [-r * 1.12, -r * 0.3], [-r * 0.7, -r * 1.08], [r * 0.05, -r * 1.36], [r * 0.72, -r * 1.02], [r * 0.98, -r * 0.4], [r * 0.12, -r * 0.42], [r * 0.12, r * 0.5], [-r * 0.2, r * 0.85]], steel(r, false, r), trim, 1)
      shape([[r * 0.76, -r * 0.45], [r * 1.02, -r * 0.42], [r * 1.12, r * 0.12], [r * 0.9, r * 0.1]], bright)
    }
  } else { // closed helm: a narrow slit, a breath grille and a brow crest
    shape([[-r * 1.0, r * 0.95], [-r * 1.18, -r * 0.2], [-r * 0.78, -r * 1.12], [0, -r * 1.42], [r * 0.78, -r * 1.05], [r * 1.12, -r * 0.2], [r * 1.22, r * 0.3], [r * 0.72, r * 1.22], [-r * 0.1, r * 1.15]], steel(r, false, r), trim, 1.1)
    shape([[r * 0.02, -r * 0.3], [r * 1.12, -r * 0.18], [r * 1.12, r * 0.04], [r * 0.05, -r * 0.02]], '#05080f')
    c.strokeStyle = LINE; c.lineWidth = 1
    for (const x of [0.42, 0.64, 0.86]) { c.beginPath(); c.moveTo(r * x, r * 0.32); c.lineTo(r * (x - 0.05), r * 0.76); c.stroke() }
    const h = mix(5, 12, (f - 7) / 4)
    shape([[r * 0.95, -r * 0.55], [r * 0.5, -r * 0.62], [-r * 0.1, -r * 1.42], [-r * 0.5, -r * 1.35 - h], [r * 0.2, -r * 1.5 - h * 0.25], [r * 0.82, -r * 1.0]], f >= 8 ? GOLD : trim)
  }
  c.restore()

  if (f >= 5) { // fur mantle
    const n = 9, w = 12.5 * mix(1, 1.25, g), points: Point[] = []
    for (let i = 0; i <= n; i++) points.push([neck[0] - w + (i / n) * w * 1.85, neck[1] + 1 + Math.sin((i / n) * Math.PI) * -1.5])
    for (let i = n * 2; i >= 0; i--) points.push([neck[0] - w + (i / n / 2) * w * 1.85, neck[1] + 6.5 + Math.sin((i / n / 2) * Math.PI) * 4 + (i % 2) * 3])
    const s = c.createLinearGradient(0, neck[1] - 2, 0, neck[1] + 12)
    s.addColorStop(0, FUR); s.addColorStop(1, FUR_DARK)
    shape(points, s)
  }

  // Sword
  const broad = f < 1 ? 2.6 : mix(2.9, 5, Math.min(1, f / 8)) + (two ? 1.8 + (f - 9) * 0.7 : 0)
  c.save()
  c.translate(...hand)
  c.rotate(aim)
  const grip = two ? 13 : 6
  shape([[-1.4, grip], [1.4, grip], [1.4, -guard], [-1.4, -guard]], LEATHER_DARK)
  c.beginPath(); c.arc(0, grip + 1, 2.1, 0, 6.3); c.fillStyle = f < 1 ? '#8a5a34' : trim; c.fill(); c.stroke()
  const top = -guard - bladeLength
  if (f < 1) shape([[-broad, -guard], [-broad, top + 5], [0, top], [broad, top + 5], [broad, -guard]], '#a9743f')
  else {
    shape([[-broad, -guard], [-broad * 0.86, top + broad * 2.4], [0, top], [0, -guard]], bright)
    shape([[0, -guard], [0, top], [broad * 0.86, top + broad * 2.4], [broad, -guard]], dark)
    c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(-broad * 0.8, -guard - 3); c.lineTo(-broad * 0.7, top + broad * 2.6); c.stroke()
  }
  const wing = f < 1 ? 4.5 : broad + mix(3.5, 6.5, f / 11)
  shape([[-wing, -guard - 1.4], [wing, -guard - 1.4], [wing * (f >= 6 ? 1.12 : 1), -guard + (f >= 6 ? 3.4 : 1.6)], [0, -guard + 1.4], [-wing * (f >= 6 ? 1.12 : 1), -guard + (f >= 6 ? 3.4 : 1.6)]], f < 1 ? '#8a5a34' : trim)
  c.restore()

  armour(shF, elF, hand, false)
  fist(hand, false)
  c.restore()
  return [hand[0] + out[0] * span, hand[1] + out[1] * span]
}

function mixHex(a: string, b: string, t: number): string {
  const part = (s: string, i: number) => parseInt(s.slice(i, i + 2), 16)
  return `rgb(${[1, 3, 5].map((i) => Math.round(mix(part(a, i), part(b, i), t))).join(',')})`
}
