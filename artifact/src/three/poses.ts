// The hero's poses, written as points in space (metres, facing +z, soles at y = 0); the rig bends the limbs to reach them.
// The black blade is in his right hand, on -x; the pale one in his left, held in reverse.
export type P3 = [number, number, number]
export interface Pose3 {
  hips: P3; hipTurn: P3; chest: P3; head: P3
  footR: P3; footL: P3; toeR: P3; toeL: P3 // toe = [heel lift, turn out, 0]
  handR: P3; blade: P3; handL: P3; bladeL: P3
  /** which way a shield on the left arm faces */
  shield: P3
  /** [height off the ground, boulder size, right blade's point on the ground] */
  extra: P3
}
/** attack: two crossing cuts. call: he drives the pale blade into the dark and the army answers. */
export type Move3 = 'idle' | 'walk' | 'rest' | 'attack' | 'call' | 'cheer' | 'hurt' | 'evolve'
export const LENGTH3: Partial<Record<Move3, number>> = { attack: 1.7, call: 3.8, cheer: 2.6, hurt: 2.1, evolve: 4.4 }
export const CHANGE_AT3 = 1.7
/** Seconds into the attack at which each blade lands. */
export const CUTS3 = [0.56, 0.82] as const
/** Seconds into the call at which the blade meets the ground. */
export const PLUNGE3 = 0.62

export const stand = (): Pose3 => ({
  hips: [0.025, 0.905, 0], hipTurn: [0, -0.3, 0.03], chest: [-0.02, 0.2, -0.04], head: [0.1, 0.14, 0.03],
  footR: [-0.17, 0, -0.1], footL: [0.14, 0, 0.17], toeR: [0, -0.5, 0], toeL: [0, 0.22, 0],
  handR: [-0.35, 0.92, 0.2], blade: [-0.62, -0.42, 0.42], handL: [0.36, 0.95, 0.16], bladeL: [0.75, -0.5, 0.1],
  shield: [0.72, 0.05, 0.7], extra: [0, 0, 0],
})

export function through(keys: [number, Pose3][], t: number): Pose3 {
  let i = 0
  while (i < keys.length - 2 && t > keys[i + 1][0]) i++
  const [from, a] = keys[i], [to, b] = keys[i + 1]
  let k = Math.min(1, Math.max(0, (t - from) / (to - from)))
  k = k * k * (3 - 2 * k)
  return Object.fromEntries((Object.keys(a) as (keyof Pose3)[]).map((n) => [n, a[n].map((v, d) => v + (b[n][d] - v) * k)])) as unknown as Pose3
}

/** How far ahead the attack carries him. */
export const dash = (t: number, power: number) => {
  const smooth = (a: number, b: number) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k) }
  return (smooth(0.3, 0.56) - smooth(1.15, 1.6)) * (0.45 + power * 0.45)
}

export function pose3(move: Move3, t: number, power = 0.5): Pose3 {
  const base = stand()
  const pose = (p: Partial<Pose3>): Pose3 => ({ ...base, ...p })
  const breath = Math.sin(t * 1.7)
  if (move === 'walk') {
    const a = t * 5.6, foot = (q: number, x: number): P3 => [x, Math.max(0, Math.sin(q)) * 0.12, -Math.cos(q) * 0.3], swing = Math.cos(a) * 0.13
    return pose({
      hips: [Math.sin(a) * 0.018, 0.895 + Math.abs(Math.cos(a)) * 0.022, 0], hipTurn: [0.04, Math.cos(a) * 0.13, 0], chest: [0.07, -Math.cos(a) * 0.17, 0], head: [0.02, 0.05, 0],
      footR: foot(a, -0.09), footL: foot(a + Math.PI, 0.09), toeR: [Math.max(0, -Math.sin(a - 0.6)) * 0.5, -0.1, 0], toeL: [Math.max(0, Math.sin(a - 0.6)) * 0.5, 0.1, 0],
      handR: [-0.31, 0.88, 0.05 - swing], blade: [-0.45, -0.55, 0.7], handL: [0.31, 0.88, 0.05 + swing], bladeL: [0.45, -0.45, -0.75],
    })
  }
  if (move === 'rest') return pose({
    hips: [0, 0.53, -0.2], hipTurn: [0.02, 0, 0], chest: [0.3 + breath * 0.012, 0.06, 0], head: [0.12 + 0.04 * Math.sin(t * 0.5), 0.3 * Math.sin(t * 0.31), 0],
    footR: [-0.24, 0, 0.26], footL: [0.22, 0, 0.38], toeR: [0, -0.3, 0], toeL: [0, 0.3, 0],
    handR: [-0.17, 0.62, 0.34], blade: [0.35, -0.8, 0.3], handL: [0.2, 0.64, 0.36], bladeL: [-0.3, -0.85, 0.25], extra: [0, 1, 0],
  })
  if (move === 'attack') {
    const low = 0.7 - power * 0.06, lunge: Partial<Pose3> = { footR: [-0.2, 0.03, -0.42], footL: [0.16, 0, 0.36], toeR: [0.8, -0.25, 0], toeL: [0, 0.05, 0] }
    const first = pose({ ...lunge, hips: [0, low, 0.02], hipTurn: [0.12, 0.55, 0], chest: [0.3, 0.5, 0], head: [-0.2, -0.75, 0], handR: [0.24, 0.86, 0.5], blade: [0.8, -0.3, 0.35], handL: [0.44, 1.36, 0.02], bladeL: [0.35, 0.35, -0.85] })
    const second = pose({ ...lunge, hips: [0, low - 0.03, 0.05], hipTurn: [0.16, -0.5, 0], chest: [0.36, -0.55, 0], head: [-0.26, 0.8, 0], handR: [-0.42, 0.78, -0.2], blade: [-0.6, -0.15, -0.75], handL: [-0.22, 0.88, 0.5], bladeL: [-0.85, -0.2, 0.3] })
    return through([
      [0, base],
      [0.26, pose({ hips: [0, 0.74, -0.08], hipTurn: [0.1, -0.5, 0], chest: [0.28, -0.4, 0], head: [-0.1, 0.8, 0], footR: [-0.2, 0, -0.32], footL: [0.17, 0, 0.26], toeR: [0.2, -0.4, 0], handR: [-0.42, 1.12, -0.24], blade: [-0.3, 0.35, -0.85], handL: [0.3, 1.1, 0.3], bladeL: [0.6, 0.1, -0.7] })],
      [0.47, pose({ ...lunge, hips: [0, low, 0], hipTurn: [0.14, -0.4, 0], chest: [0.3, -0.45, 0], head: [-0.2, 0.75, 0], handR: [-0.42, 1.5, 0.02], blade: [-0.4, 0.75, -0.45], handL: [0.34, 1.1, 0.24], bladeL: [0.6, 0.1, -0.7], extra: [0.05 + power * 0.08, 0, 0] })],
      [CUTS3[0] + 0.03, first],
      [0.72, { ...first, handL: [0.42, 1.5, 0.06] }],
      [CUTS3[1] + 0.04, second],
      [1.18, { ...second, hips: [0, low - 0.04, 0.04] }],
      [LENGTH3.attack!, base],
    ], t)
  }
  if (move === 'call') {
    const kneel: Partial<Pose3> = { hips: [0, 0.52, 0], footR: [-0.17, 0.09, -0.48], footL: [0.17, 0, 0.3], toeR: [1.25, 0, 0], toeL: [0, 0.1, 0] }
    const down = pose({ ...kneel, hipTurn: [0.14, 0.1, 0], chest: [0.42, 0.18, 0], head: [0.1, -0.1, 0], handL: [0.17, 0.36, 0.5], bladeL: [0.02, -1, 0.06], handR: [-0.46, 0.74, -0.22], blade: [-0.65, 0.1, -0.75] })
    const order = pose({ hips: [0, 0.86, 0.02], hipTurn: [0, 0.3, 0], chest: [0.06, 0.32, 0], head: [0.04, -0.5, 0], footR: [-0.22, 0, -0.22], footL: [0.18, 0, 0.24], handR: [-0.2, 1.36, 0.52], blade: [-0.12, 0.06, 1], handL: [0.42, 0.98, -0.04], bladeL: [0.6, -0.5, -0.6] })
    return through([
      [0, base],
      [0.36, pose({ hips: [0, 0.88, 0], hipTurn: [0, 0.1, 0], chest: [-0.12, 0.2, 0], head: [-0.05, 0, 0], handL: [0.2, 1.82, 0.22], bladeL: [-0.1, -0.95, 0.2], handR: [-0.42, 0.95, -0.05], blade: [-0.7, -0.3, -0.5] })],
      [PLUNGE3, down],
      [1.4, down],
      [1.85, order],
      [3.0, order],
      [LENGTH3.call!, base],
    ], t)
  }
  if (move === 'cheer') {
    const pump = Math.sin(Math.min(t, 1.9) * 8) * 0.03
    return pose({
      hips: [0, 0.91, 0], hipTurn: [0, 0, 0], chest: [-0.16, 0.05, 0], head: [-0.24, 0.05, 0], footR: [-0.24, 0, -0.05], footL: [0.24, 0, 0.08], toeR: [0, -0.5, 0], toeL: [0, 0.5, 0],
      handR: [-0.2, 1.86 + pump, 0.18], blade: [0.5, 0.85, 0.1], handL: [0.2, 1.86 + pump, 0.14], bladeL: [-0.5, 0.85, 0.1],
    })
  }
  if (move === 'hurt' || (move === 'evolve' && t < CHANGE_AT3)) {
    const shake = move === 'evolve' ? Math.sin(t * 46) * 0.008 * t : Math.sin(t * 9) * 0.006
    return pose({
      hips: [shake, 0.5, 0], hipTurn: [0.1, 0, 0], chest: [0.42 + shake * 2, -0.1, 0], head: [0.4, 0.1, 0],
      footL: [0.17, 0, 0.32], footR: [-0.16, 0.09, -0.5], toeR: [1.25, 0, 0], toeL: [0, 0.1, 0],
      handR: [-0.2, 0.36, 0.42], blade: [0.02, -1, 0.05], handL: [0.06, 0.78, 0.4], bladeL: [-0.5, 0.35, 0.5], extra: [0, 0, 1],
    })
  }
  if (move === 'evolve') return pose3('cheer', t - CHANGE_AT3)
  return pose({
    hips: [0.025 + 0.008 * Math.sin(t * 0.6), 0.905 + breath * 0.004, 0], chest: [-0.02 + breath * 0.014, 0.2, -0.04], head: [0.1 + 0.025 * breath, 0.14 + 0.35 * Math.sin(t * 0.37) * Math.sin(t * 0.19), 0.03],
    handR: [-0.35, 0.92 + breath * 0.007, 0.2], handL: [0.36, 0.95 + breath * 0.007, 0.16],
  })
}
