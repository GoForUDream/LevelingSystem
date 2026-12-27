// Poses are written as points in space (metres, facing +z, soles at y = 0); the rig bends the limbs to reach them.
// The character's right hand, the sword hand, is on -x.
export type P3 = [number, number, number]
export interface Pose3 {
  hips: P3; hipTurn: P3; chest: P3; head: P3
  footR: P3; footL: P3; toeR: P3; toeL: P3 // toe = [heel lift, turn out, 0]
  handR: P3; blade: P3; handL: P3; shield: P3
  /** [height off the ground, boulder size, sword point on the ground] */
  extra: P3
}
export type Move3 = 'idle' | 'walk' | 'rest' | 'attack' | 'cheer' | 'hurt' | 'evolve'
export const LENGTH3: Partial<Record<Move3, number>> = { attack: 1.35, cheer: 2.4, hurt: 2.1, evolve: 4.4 }
export const CHANGE_AT3 = 1.7
export const TWO_HANDED = 9

export const stand = (form: number): Pose3 => ({
  hips: [0, 0.9, 0], hipTurn: [0, -0.22, 0], chest: [0.02, 0.12, 0], head: [0, 0.12, 0],
  footR: [-0.21, 0, -0.14], footL: [0.17, 0, 0.17], toeR: [0, -0.45, 0], toeL: [0, 0.2, 0],
  handR: [-0.3, 1.2, 0.24], blade: [-0.1, 0.62, -0.78],
  handL: form >= TWO_HANDED || form < 2 ? [0.32, 0.95, 0.12] : [0.27, 1.07, 0.32], shield: [0.35, 0.05, 0.93],
  extra: [0, 0, 0],
})

function through(keys: [number, Pose3][], p: number): Pose3 {
  let i = 0
  while (i < keys.length - 2 && p > keys[i + 1][0]) i++
  const [from, a] = keys[i], [to, b] = keys[i + 1]
  let t = Math.min(1, Math.max(0, (p - from) / (to - from)))
  t = t * t * (3 - 2 * t)
  return Object.fromEntries(Object.keys(a).map((k) => {
    const x = a[k as keyof Pose3], y = b[k as keyof Pose3]
    return [k, x.map((v, n) => v + (y[n] - v) * t)]
  })) as unknown as Pose3
}

export function pose3(move: Move3, t: number, form: number, power = 0.5): Pose3 {
  const base = stand(form), two = form >= TWO_HANDED
  const pose = (p: Partial<Pose3>): Pose3 => ({ ...base, ...p })
  const breath = Math.sin(t * 1.7)
  if (move === 'walk') {
    const a = t * 5.6, foot = (q: number, x: number): P3 => [x, Math.max(0, Math.sin(q)) * 0.13, -Math.cos(q) * 0.3]
    return pose({
      hips: [Math.sin(a) * 0.02, 0.9 + Math.abs(Math.cos(a)) * 0.025, 0], hipTurn: [0.05, Math.cos(a) * 0.14, 0], chest: [0.08, -Math.cos(a) * 0.2, 0], head: [-0.05, 0.05, 0],
      footR: foot(a, -0.12), footL: foot(a + Math.PI, 0.12), toeR: [Math.max(0, -Math.sin(a - 0.6)) * 0.5, -0.1, 0], toeL: [Math.max(0, Math.sin(a - 0.6)) * 0.5, 0.1, 0],
      handL: form < 2 || two ? [0.33, 0.88, 0.05 + Math.cos(a) * 0.24] : [0.3, 1.02, 0.28 + Math.cos(a) * 0.06],
    })
  }
  if (move === 'rest') return pose({
    hips: [0, 0.53, -0.2], hipTurn: [0.02, 0, 0], chest: [0.24 + breath * 0.012, 0, 0], head: [0.1 + 0.04 * Math.sin(t * 0.5), 0.3 * Math.sin(t * 0.31), 0],
    footR: [-0.24, 0, 0.26], footL: [0.22, 0, 0.36], toeR: [0, -0.3, 0], toeL: [0, 0.3, 0],
    handR: [-0.04, 0.94, 0.44], blade: [0, -1, 0.1], handL: two ? [0.03, 0.86, 0.46] : [0.24, 0.64, 0.3], shield: [0.95, 0.1, 0.3], extra: [0, 1, 1],
  })
  if (move === 'attack') {
    const up = 0.12 + power * 0.5
    const hit = pose({
      hips: [0, 0.68, 0.62], hipTurn: [0.2, 0.15, 0], chest: [0.52, 0.2, 0], head: [-0.45, -0.1, 0],
      footR: [-0.2, 0.05, -0.2], footL: [0.17, 0, 0.98], toeR: [0.7, -0.3, 0], toeL: [0, 0.05, 0],
      handR: [-0.05, 0.86, 1.24], blade: [0.03, -0.36, 0.93], handL: two ? [-0.02, 0.92, 1.1] : [0.5, 1.02, 0.4], shield: [0.8, 0.1, 0.5],
    })
    return through([
      [0, base],
      [0.24, pose({ hips: [0, 0.78, -0.1], hipTurn: [0, -0.5, 0], chest: [-0.1, -0.35, 0], head: [0, 0.75, 0], footL: [0.17, 0, 0.3], footR: [-0.22, 0, -0.3], handR: [-0.32, 1.52, -0.12], blade: [-0.25, 0.25, -0.93], handL: two ? [-0.18, 1.44, 0.02] : [0.26, 1.2, 0.4] })],
      [0.42, pose({ hips: [0, 1.0, 0.24], hipTurn: [-0.05, 0, 0], chest: [-0.24, 0, 0], head: [0.2, 0, 0], footL: [0.17, 0.32, 0.48], footR: [-0.2, 0.3, -0.12], toeR: [0.7, 0, 0], toeL: [0.2, 0, 0], handR: [-0.16, 1.92, 0.2], blade: [0, 0.72, -0.69], handL: two ? [-0.06, 1.84, 0.26] : [0.42, 1.45, 0.5], extra: [up, 0, 0] })],
      [0.52, hit],
      [0.76, { ...hit, hips: [0, 0.66, 0.6] }],
      [1, base],
    ], t / LENGTH3.attack!)
  }
  if (move === 'cheer') {
    const pump = Math.sin(Math.min(t, 1.9) * 8) * 0.05
    return pose({
      hips: [0, 0.91, 0], hipTurn: [0, 0, 0], chest: [-0.2, 0.05, 0], head: [-0.32, 0.05, 0], footR: [-0.27, 0, -0.05], footL: [0.27, 0, 0.08], toeR: [0, -0.5, 0], toeL: [0, 0.5, 0],
      handR: [-0.26, 1.92 + pump, 0.12], blade: [-0.06, 1, 0.08], handL: [0.5, 1.12, 0.22], shield: [0.7, 0.1, 0.7],
    })
  }
  if (move === 'hurt' || (move === 'evolve' && t < CHANGE_AT3)) {
    const shake = move === 'evolve' ? Math.sin(t * 46) * 0.008 * t : Math.sin(t * 9) * 0.006
    return pose({
      hips: [shake, 0.5, 0], hipTurn: [0.1, 0, 0], chest: [0.36 + shake * 2, 0, 0], head: [0.42, 0, 0],
      footL: [0.17, 0, 0.32], footR: [-0.16, 0.09, -0.5], toeR: [1.25, 0, 0], toeL: [0, 0.1, 0],
      handR: [-0.03, 0.92, 0.46], blade: [0, -1, 0.05], handL: two ? [0.02, 0.85, 0.47] : [0.27, 0.62, 0.34], shield: [0.8, 0.1, 0.55], extra: [0, 0, 1],
    })
  }
  if (move === 'evolve') return pose3('cheer', t - CHANGE_AT3, form)
  return pose({
    hips: [0.008 * Math.sin(t * 0.6), 0.9 + breath * 0.004, 0], chest: [0.02 + breath * 0.016, 0.12, 0], head: [0.03 * breath, 0.12 + 0.35 * Math.sin(t * 0.37) * Math.sin(t * 0.19), 0],
    handR: [-0.3, 1.2 + breath * 0.008, 0.24], handL: [base.handL[0], base.handL[1] + breath * 0.008, base.handL[2]],
  })
}
