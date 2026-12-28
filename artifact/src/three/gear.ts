// Dresses the skeleton in the sculpted armour (see sculpt/). Limb parts hang down -y from their joint; everything faces +z.
import * as THREE from 'three'
import { surface } from './surface'
import file from './warrior.bin?url'

export type Bone = 'hips' | 'chest' | 'head' | 'padR' | 'padL' | 'upperR' | 'lowerR' | 'handR' | 'upperL' | 'lowerL' | 'handL' | 'thighR' | 'shinR' | 'footR' | 'thighL' | 'shinL' | 'footL'
export type Bones = Record<Bone, THREE.Group>
export interface Size { bulk: number; shoulder: number; upper: number; fore: number; thigh: number; shin: number }
export interface Kit { size: Size; swordLength: number; cape: { width: number; length: number; back: number; gold: boolean } | null; gear: THREE.Object3D[] }

const MATERIALS = ['armour', 'suit', 'trim', 'glow', 'steel', 'cloth', 'hide', 'bone']
/** Which version of each piece every form wears; -1 is none. The ids match sculpt.c. */
const WEAR = {
  //          0   1   2   3   4   5   6   7   8   9  10  11
  torso:    [ 0,  1,  1,  2,  2,  2,  2,  3,  3,  3,  4,  4],
  hips:     [ 0,  1,  1,  1,  2,  2,  2,  2,  3,  3,  3,  3],
  head:     [ 0,  0,  1,  1,  2,  2,  2,  3,  3,  3,  3,  4],
  shoulderR:[-1,  1,  1,  2,  2,  2,  2,  2,  3,  3,  3,  4],
  shoulderL:[-1, -1,  1,  1,  2,  2,  2,  2,  3,  3,  3,  4],
  upper:    [ 0,  0,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1],
  fore:     [ 0,  1,  1,  1,  2,  2,  2,  2,  3,  3,  3,  3],
  hand:     [ 0,  0,  1,  1,  1,  1,  1,  1,  1,  1,  1,  1],
  thigh:    [ 0,  0,  1,  1,  2,  2,  2,  2,  3,  3,  3,  3],
  shin:     [ 0,  1,  1,  1,  2,  2,  2,  2,  3,  3,  3,  3],
  foot:     [ 0,  1,  1,  2,  2,  2,  2,  2,  3,  3,  3,  3],
  pack:     [-1, -1, -1, -1, -1,  1,  1,  1,  1,  2,  2,  2],
  sword:    [ 0,  1,  1,  1,  1,  2,  2,  2,  2,  3,  3,  3],
  shield:   [-1, -1,  1,  1,  1,  1,  2,  2,  2, -1, -1, -1],
}
const BLADE = [0.72, 0.85, 0.9, 1.3]

const shelf = new Map<number, [string, THREE.BufferGeometry][]>()
let loading: Promise<void> | null = null
/** Fetches the sculpt once; must be awaited before any figure is built. */
export function openArmoury() {
  loading ??= (async () => {
    const answer = await fetch(file)
    if (!answer.ok) throw new Error(`armour file: ${answer.status}`)
    const data = await answer.arrayBuffer(), start = new DataView(data).getUint32(0, true) + 4
    const parts = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, start - 4))) as { id: number; m: number; n: number; i: number; p: number; r: number; a: number; x: number; wide?: boolean }[]
    for (const q of parts) {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.BufferAttribute(new Int16Array(data, start + q.p, q.n * 4), 4, true))
      g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(data, start + q.r, q.n * 4), 4, true))
      g.setAttribute('aux', new THREE.BufferAttribute(new Uint8Array(data, start + q.a, q.n * 4), 4, true))
      g.setIndex(new THREE.BufferAttribute(q.wide ? new Uint32Array(data, start + q.x, q.i) : new Uint16Array(data, start + q.x, q.i), 1))
      shelf.set(q.id, [...(shelf.get(q.id) ?? []), [MATERIALS[q.m], g]])
    }
  })().catch((error: unknown) => { loading = null; throw error })
  return loading
}

export const sizeOf = (form: number): Size => {
  const g = Math.min(1, form / 6)
  return { bulk: 1 + g * 0.3, shoulder: 0.235 + g * 0.045, upper: 0.29, fore: 0.27, thigh: 0.43, shin: 0.43 }
}

export function dress(bones: Bones, f: number): Kit {
  const gear: THREE.Object3D[] = [], plate = f < 2 ? 'scrap' : f < 7 ? 'iron' : 'black'
  const put = (bone: Bone, kind: number, stage: number, flip = false) => {
    if (stage < 0) return
    const piece = new THREE.Group()
    for (const [m, g] of shelf.get(kind * 10 + stage) ?? []) {
      const o = new THREE.Mesh(g, surface(m === 'armour' ? plate : m))
      o.castShadow = m !== 'glow'
      o.receiveShadow = true
      const thick = f >= 4 && [4, 5, 7, 8].includes(kind) ? 1.79 : kind === 2 && f >= 4 ? 1.5 : 1.6, tall = kind === 2 ? thick : 1.6
      o.scale.set(flip ? -thick : thick, tall, thick) // the file stores metres / 1.6; heavy suits have thicker limbs
      piece.add(o)
    }
    piece.userData.key = `${bone}:${kind}:${stage}:${plate}`
    bones[bone].add(piece)
    gear.push(piece)
  }
  put('chest', 0, WEAR.torso[f]); put('hips', 1, WEAR.hips[f]); put('head', 2, WEAR.head[f])
  put('padR', 3, WEAR.shoulderR[f]); put('padL', 3, WEAR.shoulderL[f], true)
  for (const side of ['R', 'L'] as const) {
    const flip = side === 'L'
    put(`upper${side}`, 4, WEAR.upper[f], flip); put(`lower${side}`, 5, WEAR.fore[f], flip); put(`hand${side}`, 6, WEAR.hand[f], flip)
    put(`thigh${side}`, 7, WEAR.thigh[f], flip); put(`shin${side}`, 8, WEAR.shin[f], flip); put(`foot${side}`, 9, WEAR.foot[f], flip)
  }
  put('chest', 10, WEAR.pack[f]); put('handR', 11, WEAR.sword[f]); put('handL', 12, WEAR.shield[f])
  return { size: sizeOf(f), swordLength: BLADE[WEAR.sword[f]], cape: f >= 6 ? { width: 0.42 + (f - 6) * 0.02, length: 0.8 + (f - 6) * 0.07, back: 0.33, gold: f >= 9 } : null, gear }
}
