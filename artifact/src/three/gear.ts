// Dresses the skeletons in the sculpted pieces (see sculpt/). Limb parts hang down -y from their joint; everything faces +z.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Suit } from '@/constants/legion'
import heroFile from './hunter.bin?url'
import shadeFile from './shade.bin?url'
import { surface } from './surface'

export type Bone = 'hips' | 'chest' | 'head' | 'padR' | 'padL' | 'upperR' | 'lowerR' | 'handR' | 'upperL' | 'lowerL' | 'handL' | 'thighR' | 'shinR' | 'footR' | 'thighL' | 'shinL' | 'footL'
export const BONES: Bone[] = ['hips', 'chest', 'head', 'padR', 'padL', 'upperR', 'lowerR', 'handR', 'upperL', 'lowerL', 'handL', 'thighR', 'shinR', 'footR', 'thighL', 'shinL', 'footL']
export type Bones = Record<Bone, THREE.Group>
export interface Size { bulk: number; shoulder: number; upper: number; fore: number; thigh: number; shin: number }
export interface Kit { size: Size; blade: number; twin: boolean; cape: { width: number; length: number; back: number } | null; gear: THREE.Object3D[] }

const MATERIALS = ['armour', 'suit', 'trim', 'glow', 'steel', 'cloth', 'hide', 'bone', 'skin', 'hair']
type Shelf = Map<number, [string, THREE.BufferGeometry][]>
const heroShelf: Shelf = new Map(), shadeShelf: Shelf = new Map()

async function open(file: string, shelf: Shelf) {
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
}
let loading: Promise<void> | null = null
/** Fetches the sculpts once; must be awaited before any figure is built. */
export function openArmoury() {
  loading ??= Promise.all([open(heroFile, heroShelf), open(shadeFile, shadeShelf)]).then(() => {}).catch((error: unknown) => { loading = null; throw error })
  return loading
}

/** The hero's pieces for each of the 12 forms; stages as in hunter.c. */
const HERO = {
  //          0  1  2  3  4  5  6  7  8  9 10 11
  torso:    [ 0, 0, 0, 1, 1, 1, 1, 1, 2, 2, 2, 2],
  hips:     [ 0, 0, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2],
  head:     [ 0, 0, 0, 0, 1, 1, 1, 1, 1, 2, 2, 2],
  shoulderL:[-1, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 2],
  shoulderR:[-1,-1,-1,-1,-1, 0, 0, 0, 0, 0, 1, 2],
  upper:    [ 0, 0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2],
  fore:     [ 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2],
  thigh:    [ 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 2],
  shin:     [ 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2],
  foot:     [ 0, 0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2],
  blades:   [ 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2],
}
export function dressHero(bones: Bones, f: number): Kit {
  const gear: THREE.Object3D[] = []
  const put = (bone: Bone, kind: number, stage: number, flip = false, turn: [number, number, number, THREE.EulerOrder] = [0, 0, 0, 'XYZ']) => {
    if (stage < 0) return
    const piece = new THREE.Group()
    for (const [m, g] of heroShelf.get(kind * 10 + stage) ?? []) {
      const name = m === 'glow' ? 'spirit' : m === 'skin' ? 'skin' : m === 'hair' ? (f >= 9 ? 'hair-ash' : 'hair') : m === 'cloth' && f < 3 ? 'h-rags' : `h-${m}`
      const o = new THREE.Mesh(g, surface(name))
      o.castShadow = m !== 'glow'
      o.receiveShadow = true
      o.scale.set(flip ? -1.6 : 1.6, 1.6, 1.6) // the file stores metres / 1.6
      o.rotation.set(...turn)
      piece.add(o)
    }
    piece.userData.key = `${bone}:${kind}:${stage}`
    bones[bone].add(piece)
    gear.push(piece)
  }
  put('chest', 0, HERO.torso[f]); put('hips', 1, HERO.hips[f]); put('head', 2, HERO.head[f])
  put('padR', 3, HERO.shoulderR[f]); put('padL', 3, HERO.shoulderL[f], true)
  for (const side of ['R', 'L'] as const) {
    const flip = side === 'L'
    put(`upper${side}`, 4, HERO.upper[f], flip); put(`lower${side}`, 5, HERO.fore[f], flip); put(`hand${side}`, 6, 0, flip)
    put(`thigh${side}`, 7, HERO.thigh[f], flip); put(`shin${side}`, 8, HERO.shin[f], flip); put(`foot${side}`, 9, HERO.foot[f], flip)
  }
  // Twin blades, edges in line with the knuckles: black in the right hand; pale in the left, held in reverse.
  put('handR', 11, HERO.blades[f], false, [0, -Math.PI / 2, 0, 'XYZ'])
  put('handL', 12, HERO.blades[f], false, [0, -Math.PI / 2, Math.PI, 'ZYX'])
  return {
    size: { bulk: 0.93, shoulder: 0.183, upper: 0.29, fore: 0.27, thigh: 0.43, shin: 0.43 }, blade: [0.27, 0.33, 0.39][HERO.blades[f]], twin: true, gear,
    cape: f >= 2 ? { width: 0.36 + f * 0.02, length: 0.66 + f * 0.056, back: 0.15 } : null,
  }
}

/** Pieces of the heavy armour (ids of sculpt.c; 130 and 131 are the polearms of hunter.c), as [bone, id]. L pieces are mirrored. */
const both = (part: 'upper' | 'lower' | 'hand' | 'thigh' | 'shin' | 'foot' | 'pad', id: number): [Bone, number][] => [[`${part}R`, id], [`${part}L`, id]]
const SUITS: Record<Suit, { form: number; pieces: [Bone, number][] }> = {
  pike: { form: 4, pieces: [['chest', 2], ['hips', 12], ['head', 22], ...both('pad', 32), ...both('upper', 41), ...both('lower', 52), ...both('hand', 61), ...both('thigh', 72), ...both('shin', 82), ...both('foot', 92), ['handR', 130]] },
  warden: { form: 8, pieces: [['chest', 3], ['hips', 13], ['head', 23], ...both('pad', 33), ...both('upper', 41), ...both('lower', 53), ...both('hand', 61), ...both('thigh', 73), ...both('shin', 83), ...both('foot', 93), ['chest', 101], ['handR', 112], ['handL', 122]] },
  reaper: { form: 11, pieces: [['chest', 4], ['hips', 13], ['head', 24], ...both('pad', 34), ...both('upper', 41), ...both('lower', 53), ...both('hand', 61), ...both('thigh', 73), ...both('shin', 83), ...both('foot', 93), ['chest', 102], ['handR', 131]] },
}
const bodies = new Map<Suit, [THREE.BufferGeometry, THREE.BufferGeometry]>()

/** The whole suit as two shapes, body and light, every point tied to one bone: a soldier costs two draw calls. */
function suitOf(suit: Suit) {
  const ready = bodies.get(suit)
  if (ready) return ready
  const sorted: [THREE.BufferGeometry[], THREE.BufferGeometry[]] = [[], []]
  for (const [bone, id] of SUITS[suit].pieces) for (const [m, g] of shadeShelf.get(id) ?? []) {
    const kind = Math.floor(id / 10), limb = [4, 5, 7, 8].includes(kind), thick = limb ? 1.79 : kind === 2 ? 1.5 : 1.6, tall = kind === 2 ? 1.5 : 1.6
    const flip = bone.endsWith('L') && kind !== 12, n = g.attributes.position.count, from = { p: g.attributes.position, n: g.attributes.normal, a: g.attributes.aux }
    const p = new Float32Array(n * 3), r = new Float32Array(n * 3), a = new Float32Array(n * 4), index = Uint32Array.from(g.index!.array), at = BONES.indexOf(bone)
    for (let i = 0; i < n; i++) {
      p.set([from.p.getX(i) * (flip ? -thick : thick), from.p.getY(i) * tall, from.p.getZ(i) * thick], i * 3)
      r.set([from.n.getX(i) * (flip ? -1 : 1), from.n.getY(i), from.n.getZ(i)], i * 3)
      a.set([from.a.getX(i), from.a.getY(i), 0, 0], i * 4)
    }
    if (flip) for (let i = 0; i < index.length; i += 3) [index[i], index[i + 1]] = [index[i + 1], index[i]]
    const o = new THREE.BufferGeometry()
    o.setAttribute('position', new THREE.BufferAttribute(p, 3))
    o.setAttribute('normal', new THREE.BufferAttribute(r, 3))
    o.setAttribute('aux', new THREE.BufferAttribute(a, 4))
    o.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(n * 4).fill(0).map((_, i) => (i % 4 ? 0 : at)), 4))
    o.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(n * 4).map((_, i) => (i % 4 ? 0 : 1)), 4))
    o.setIndex(new THREE.BufferAttribute(index, 1))
    sorted[m === 'glow' ? 1 : 0].push(o)
  }
  const made: [THREE.BufferGeometry, THREE.BufferGeometry] = [mergeGeometries(sorted[0]), mergeGeometries(sorted[1])]
  bodies.set(suit, made)
  return made
}

export function dressShade(root: THREE.Object3D, bones: Bones, suit: Suit): Kit {
  const { form } = SUITS[suit], bulk = 1 + Math.min(1, form / 6) * 0.3
  const skeleton = new THREE.Skeleton(BONES.map((n) => bones[n]) as unknown as THREE.Bone[], BONES.map(() => new THREE.Matrix4()))
  const gear = suitOf(suit).map((g, i) => {
    const o = new THREE.SkinnedMesh(g, surface(i ? 'shade-eye' : 'shade'))
    o.frustumCulled = false
    o.bind(skeleton, new THREE.Matrix4())
    root.add(o)
    return o
  })
  return {
    size: { bulk, shoulder: 0.235 + Math.min(1, form / 6) * 0.045, upper: 0.29, fore: 0.27, thigh: 0.43, shin: 0.43 }, blade: suit === 'warden' ? 0.9 : 1.3, twin: false, gear,
    cape: form >= 6 ? { width: 0.42 + (form - 6) * 0.02, length: 0.8 + (form - 6) * 0.07, back: 0.33 } : null,
  }
}
