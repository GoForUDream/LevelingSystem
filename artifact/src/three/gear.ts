// Models the warrior's body and his twelve sets of equipment out of simple solids.
// Limb parts hang down -y from their joint; everything faces +z.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { hammered, leatherGrain, planks, weave } from './textures'
import { TWO_HANDED } from './poses'

export type Bone = 'hips' | 'chest' | 'head' | 'upperR' | 'lowerR' | 'handR' | 'upperL' | 'lowerL' | 'handL' | 'thighR' | 'shinR' | 'footR' | 'thighL' | 'shinL' | 'footL'
export type Bones = Record<Bone, THREE.Group>
export interface Size { bulk: number; shoulder: number; upper: number; fore: number; thigh: number; shin: number }
export interface Kit { size: Size; swordLength: number; cape: { width: number; length: number; gold: boolean } | null; gear: THREE.Object3D[] }

type Mat = THREE.MeshStandardMaterial
let shared: Record<string, Mat> | null = null

/** One set of surfaces for the whole app; textures are drawn once. */
export function surfaces() {
  if (shared) return shared
  const dents = hammered(), hide = leatherGrain(), cloth = weave(), wood = planks()
  const metal = (color: string, roughness: number, bump = 0.5): Mat => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness, bumpMap: dents, bumpScale: bump, roughnessMap: dents })
  const fabric = (color: string, side: THREE.Side = THREE.FrontSide): Mat => new THREE.MeshStandardMaterial({ color, roughness: 0.95, bumpMap: cloth, bumpScale: 0.8, side })
  shared = {
    iron: metal('#565a60', 0.85, 1.2), steel: metal('#505a69', 0.62, 0.7), bright: metal('#5f6673', 0.45, 0.35), dark: metal('#15171c', 0.8),
    gold: Object.assign(metal('#a07430', 0.62, 0.4), { metalness: 0.82 }), brass: metal('#6e5530', 0.75), edge: new THREE.MeshStandardMaterial({ color: '#b9c2ce', metalness: 0.72, roughness: 0.27, flatShading: true, envMapIntensity: 1.5 }),
    leather: new THREE.MeshStandardMaterial({ color: '#46301f', roughness: 0.72, bumpMap: hide, bumpScale: 1.6 }), strap: new THREE.MeshStandardMaterial({ color: '#21160f', roughness: 0.7, bumpMap: hide, bumpScale: 1.4 }),
    wood: new THREE.MeshStandardMaterial({ color: '#5a4029', roughness: 0.85, map: wood, bumpMap: wood, bumpScale: 2 }),
    tunic: fabric('#5c5244'), trousers: fabric('#23262e'), teal: fabric('#1a1c24', THREE.DoubleSide), wrap: fabric('#9a917f'), mail: new THREE.MeshStandardMaterial({ color: '#4b515b', metalness: 0.85, roughness: 0.55, bumpMap: cloth, bumpScale: 4 }),
    skin: new THREE.MeshStandardMaterial({ color: '#c98a5f', roughness: 0.62 }), hair: new THREE.MeshStandardMaterial({ color: '#1d1512', roughness: 0.7, bumpMap: hide, bumpScale: 2 }),
    fur: new THREE.MeshStandardMaterial({ color: '#37322e', roughness: 1, envMapIntensity: 0.5 }), furDark: new THREE.MeshStandardMaterial({ color: '#1d1a18', roughness: 1, envMapIntensity: 0.4 }), black: new THREE.MeshStandardMaterial({ color: '#05070b', roughness: 0.9 }), white: new THREE.MeshStandardMaterial({ color: '#efe9df', roughness: 0.4 }),
  }
  return shared
}

const mesh = (g: THREE.BufferGeometry, m: Mat, at: [number, number, number] = [0, 0, 0], turn: [number, number, number] = [0, 0, 0], scale: number | [number, number, number] = 1) => {
  const o = new THREE.Mesh(g, m)
  o.position.set(...at)
  o.rotation.set(...turn)
  if (typeof scale === 'number') o.scale.setScalar(scale); else o.scale.set(...scale)
  return o
}
/** A turned solid from [radius, y] pairs; `deep` squeezes it front to back, `ridge` pulls a keel out in front. */
function turned(points: [number, number][], deep = 1, ridge = 0, segments = 22, from = 0, sweep = Math.PI * 2) {
  if (points[0][1] > points[points.length - 1][1]) points = [...points].reverse() // upwards, so faces look out
  const curve = new THREE.SplineCurve(points.map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y)))
  const g = new THREE.LatheGeometry(curve.getPoints(points.length * 3), segments, from, sweep)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z)
    let nz = z * deep
    if (ridge && z > 0 && r > 0.01) nz += ridge * Math.max(0, 1 - Math.abs(x) / (r * 0.75)) * Math.min(1, r * 8)
    p.setZ(i, nz)
  }
  g.computeVertexNormals()
  return g
}
/** A bevelled plate cut from an outline, wrapped around a limb of the given radius. */
function plate(outline: [number, number][], thick = 0.012, bend = 0) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))), { depth: thick, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 4 })
  if (bend) {
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - (p.getX(i) ** 2) / (2 * bend))
    g.computeVertexNormals()
  }
  return g
}
const ball = (r: number, detail = 18) => new THREE.SphereGeometry(r, detail, Math.round(detail * 0.7))
const shell = (r: number, theta: number, phi = Math.PI * 2, phiFrom = 0, thetaFrom = 0) => new THREE.SphereGeometry(r, 24, 12, phiFrom, phi, thetaFrom, theta)

/** Bakes a piece of equipment into one mesh per material. */
function fuse(piece: THREE.Object3D): THREE.Group {
  piece.updateMatrixWorld(true)
  const byMaterial = new Map<Mat, THREE.BufferGeometry[]>()
  piece.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    let g = o.geometry as THREE.BufferGeometry
    g = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(o.matrixWorld)
    if (o.matrixWorld.determinant() < 0) { // mirrored parts: turn the faces back outwards
      for (const a of Object.values(g.attributes) as THREE.BufferAttribute[]) for (let i = 0; i < a.count; i += 3) for (let k = 0; k < a.itemSize; k++) {
        const v = a.getComponent(i, k); a.setComponent(i, k, a.getComponent(i + 1, k)); a.setComponent(i + 1, k, v)
      }
    }
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name)
    o.geometry.dispose()
    byMaterial.set(o.material as Mat, [...(byMaterial.get(o.material as Mat) ?? []), g])
  })
  const out = new THREE.Group()
  for (const [m, list] of byMaterial) {
    const merged = new THREE.Mesh(mergeGeometries(list)!, m)
    merged.castShadow = merged.receiveShadow = true
    list.forEach((g) => g.dispose())
    out.add(merged)
  }
  return out
}

export const sizeOf = (form: number): Size => {
  const g = Math.min(1, form / 8), bulk = 0.92 + g * 0.3
  return { bulk, shoulder: 0.185 + g * 0.05, upper: 0.29, fore: 0.27, thigh: 0.43, shin: 0.43 }
}

export function dress(bones: Bones, form: number): Kit {
  const s = surfaces(), size = sizeOf(form), b = size.bulk, f = form, two = f >= TWO_HANDED
  const plated = f < 4 ? s.iron : f < 8 ? s.steel : s.bright
  const trim = f < 8 ? s.brass : s.gold
  const gear: THREE.Object3D[] = []

  /** Adds a fused piece to a bone. `key` changes when the piece does, so an evolution knows what is new. */
  const put = (bone: Bone, key: string, ...parts: THREE.Object3D[]) => {
    const holder = new THREE.Group()
    holder.add(...parts)
    const piece = fuse(holder)
    piece.userData.key = `${bone}:${key}`
    bones[bone].add(piece)
    gear.push(piece)
    return piece
  }
  const mirror = (o: THREE.Object3D) => { const m = new THREE.Group(); m.add(o); m.scale.x = -1; return m }

  // ---- body ----
  const arm = (r1: number, r2: number, l: number, m: Mat) => mesh(turned([[0.001, 0.03], [r1 * 0.95, 0.01], [r1 * 1.16, -l * 0.35], [r2 * 1.02, -l * 0.86], [r2, -l], [0.001, -l - 0.02]]), m)
  const sleeve = f >= 4 ? s.mail : s.skin
  for (const side of ['R', 'L'] as const) {
    put(`upper${side}`, 'arm' + (f >= 4), arm(0.06 * b, 0.045 * b, size.upper, sleeve), mesh(ball(0.067 * b, 16), sleeve, [0, -0.012, 0], [0, 0, 0], [0.98, 1.15, 1]), mesh(ball(0.045 * b, 14), sleeve, [0, -0.02, -0.006], [0, 0, 0], [1, 1, 1]))
    put(`lower${side}`, 'arm' + (f >= 4), arm(0.046 * b, 0.033 * b, size.fore, sleeve))
    const glove = f >= 4 ? plated : f >= 1 ? s.leather : s.skin
    const fingers = [-0.027, -0.009, 0.009, 0.027].map((y) => mesh(new THREE.CapsuleGeometry(0.0115, 0.03, 3, 8), glove, [0.004, y, 0.03], [0, 0, Math.PI / 2]))
    put(`hand${side}`, 'fist' + (f >= 4 ? plated.color.getHexString() : f >= 1), mesh(ball(0.04, 12), glove, [0, 0, 0.004], [0, 0, 0], [0.95, 1.05, 0.95]), ...fingers, mesh(new THREE.CapsuleGeometry(0.012, 0.03, 3, 8), glove, [0.028, 0.018, 0.022], [0.9, 0, 0.3]))
    put(`thigh${side}`, 'leg', arm(0.083 * b, 0.057 * b, size.thigh, s.trousers))
    put(`shin${side}`, 'leg' + (f < 1), arm(0.058 * b, 0.036 * b, size.shin, f < 1 ? s.skin : s.trousers), ...(f < 1 ? [mesh(turned([[0.066, 0.02], [0.07, -0.08], [0.064, -0.17]]), s.trousers)] : []))
    const sole = f < 1 ? s.skin : f < 4 ? s.leather : plated
    put(`foot${side}`, 'foot' + (f < 1 ? 0 : f < 4 ? 1 : plated.color.getHexString()),
      mesh(ball(0.055, 14), sole, [0, -0.03, -0.015], [0, 0, 0], [0.85, 1, 1.15]), mesh(ball(0.056, 14), sole, [0, -0.052, 0.085], [0, 0, 0], [0.86, 0.62, 1.75]),
      ...(f >= 1 ? [mesh(new THREE.BoxGeometry(0.09, 0.018, 0.24), s.strap, [0, -0.081, 0.045])] : []),
      ...(f >= 4 ? [0, 1, 2].map((i) => mesh(shell(0.056, 1.5), plated, [0, -0.05 + i * 0.004, 0.13 - i * 0.045], [0.5, 0, 0], [0.98, 0.72 + i * 0.12, 1.1])) : []))
  }

  // ---- trunk ----
  const under = f < 1 ? s.tunic : f < 4 ? s.leather : s.mail
  put('chest', 'trunk' + under.uuid, mesh(turned([[0.126 * b, -0.17], [0.13 * b, -0.06], [0.17 * b, 0.1], [0.2 * b, 0.23], [0.19 * b, 0.32], [0.125 * b, 0.385], [0.055, 0.41]], 0.7), under),
    mesh(turned([[0.075, 0.37], [0.06, 0.42], [0.058, 0.5]]), f >= 7 ? s.mail : s.skin), ...(f < 1 || f >= 4 ? [-1, 1].map((x) => mesh(ball(0.075 * b, 16), under, [x * (size.shoulder - 0.012), 0.322, 0], [0, 0, x * -0.5], [1.12, 0.9, 0.95])) : [-1, 1].map((x) => mesh(new THREE.TorusGeometry(0.066 * b, 0.013, 8, 22), s.strap, [x * (size.shoulder - 0.035), 0.315, 0], [0, Math.PI / 2, 0], [1, 1.1, 1]))))
  put('hips', 'pelvis', mesh(turned([[0.1, -0.12], [0.145 * b, -0.05], [0.14 * b, 0.05], [0.122 * b, 0.15]], 0.78), s.trousers))
  if (f < 1) put('chest', 'collar', mesh(plate([[-0.05, 0], [0.05, 0], [0, -0.13]], 0.004, 0.2), s.skin, [0, 0.37, 0.104], [-0.38, 0, 0]))
  if (f >= 1 && f < 4) put('chest', 'baldric', mesh(new THREE.TorusGeometry(0.2 * b, 0.014, 8, 40), s.strap, [0, 0.12, 0], [Math.PI / 2 + 0.05, 0.75, 0], [0.98, 0.8, 2.6]), mesh(plate([[-0.03, -0.03], [0.03, -0.03], [0.03, 0.03], [-0.03, 0.03]]), s.brass, [0.02, 0.13, 0.135], [0, 0, 0.7]))
  put('hips', 'belt' + (f >= 8), mesh(turned([[0.132 * b, 0.06], [0.139 * b, 0.08], [0.139 * b, 0.115], [0.13 * b, 0.135]], 0.8), s.strap), mesh(plate([[-0.035, -0.03], [0.035, -0.03], [0.035, 0.03], [-0.035, 0.03]], 0.014), trim, [0, 0.095, 0.107 * b]),
    mesh(new THREE.BoxGeometry(0.06, 0.07, 0.04), s.leather, [0.12 * b, 0.045, 0.05], [0, 0.7, 0]))
  const skirt = f < 3 ? s.tunic : s.mail
  put('hips', 'skirt' + skirt.uuid + (f >= 4), mesh(f < 4 ? turned([[0.137 * b, 0.08], [0.18 * b, -0.02], [0.212 * b, -0.1], [0.236 * b, f < 3 ? -0.2 : -0.22]], 1.16, 0, 30) : turned([[0.137 * b, 0.08], [0.172 * b, -0.02], [0.19 * b, -0.09], [0.202 * b, -0.17]], 1.12, 0, 30), Object.assign(skirt, { side: THREE.DoubleSide, shadowSide: THREE.BackSide })))
  if (f >= 4) { // breast- and backplate
    const cuirass = turned([[0.142 * b, -0.055], [0.15 * b, -0.02], [0.19 * b, 0.12], [0.205 * b, 0.23], [0.18 * b, 0.33], [0.118 * b, 0.375]], 0.76, 0.035, 34)
    put('chest', 'cuirass' + plated.uuid + (f >= 10), mesh(cuirass, plated), mesh(turned([[0.12 * b, 0.366], [0.13 * b, 0.378], [0.12 * b, 0.392]], 0.78), trim), mesh(turned([[0.143 * b, -0.066], [0.154 * b, -0.05], [0.145 * b, -0.034]], 0.8, 0.02), trim),
      ...[0, 1, 2].map((i) => mesh(turned([[0.14 * b, 0.02], [0.147 * b, 0], [0.139 * b, -0.025]], 0.8, 0.012), plated, [0, -0.075 - i * 0.03, 0], [0, 0, 0], 1 - i * 0.02)),
      ...(f >= 8 ? [-1, 1].map((x) => mesh(plate([[0, 0], [0.085, 0.05], [0.1, 0.07], [0.03, 0.045], [0, 0.022]], 0.008, 0.18), s.gold, [0, 0.12, 0.182 * b], [-0.12, 0, 0], [x, 1, 1])) : []),
      ...(f >= 10 ? [mesh(plate([[0, 0.055], [0.032, 0], [0, -0.075], [-0.032, 0]], 0.016), s.gold, [0, 0.215, 0.186 * b], [-0.05, 0, 0])] : []))
    put('hips', 'tabard' + (f >= 8), mesh(plate([[-0.062, 0.08], [0.062, 0.08], [0.07, -0.33], [0, -0.4], [-0.07, -0.33]], 0.004, 0.35), s.teal, [0, 0, 0.128 * b], [-0.1, 0, 0]), mesh(plate([[-0.07, -0.31], [0, -0.375], [0.07, -0.31], [0.07, -0.335], [0, -0.4], [-0.07, -0.335]], 0.008, 0.35), trim, [0, 0, 0.129 * b], [-0.1, 0, 0]))
  }
  if (f >= 6) for (const x of [-1, 1]) put('hips', `tasset${x}${plated.uuid}${f >= 8}`, ...[0, 1, 2].map((i) => mesh(plate([[-0.066, 0.03], [0.066, 0.03], [0.074, -0.07], [0, -0.1], [-0.074, -0.07]], 0.01, 0.13), i === 2 && f >= 8 ? s.gold : plated, [x * (0.128 + i * 0.013) * b, 0.045 - i * 0.068, (0.108 + i * 0.013) * b], [-0.2, x * 0.72, 0], 1.02 + i * 0.05)))
  if (f >= 5) { // fur mantle
    const fluff = (x: number, z: number, r: number, y: number, long: number, j: number) => {
      const o = mesh(new THREE.ConeGeometry(0.0175, long, 4), i2(x, z) ? s.fur : s.furDark, [x * r * 1.25, y, z * r * 0.92 - 0.012])
      o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x + j * z, -0.55 - (0.425 - y) * 9, z - j * x).normalize())
      return o
    }
    const i2 = (x: number, z: number) => Math.sin(x * 91 + z * 57) > -0.2
    const tufts: THREE.Object3D[] = [mesh(new THREE.TorusGeometry(0.15 * b, 0.05, 10, 30), s.fur, [0, 0.365, -0.012], [Math.PI / 2 + 0.12, 0, 0], [1.2, 0.86, 1.1])]
    for (let i = 0; i < 340; i++) { // locks fall outwards and down, longest at the hem
      const a = i * 2.39996, ring = Math.sqrt((i + 0.5) / 340), r = (0.1 + ring * 0.115) * b, j = Math.sin(i * 12.9) * 0.18
      tufts.push(fluff(Math.sin(a), Math.cos(a), r, 0.425 - ring * ring * 0.1, 0.075 + ring * 0.035, j))
    }
    put('chest', 'fur', ...tufts)
  }

  // ---- limbs ----
  if (f < 1) for (const side of ['R', 'L'] as const) put(`lower${side}`, 'wraps', ...[0.42, 0.52, 0.62, 0.72, 0.82, 0.92].map((q, i) => mesh(new THREE.TorusGeometry(0.043 - i * 0.0014, 0.008, 6, 18), s.wrap, [0, -size.fore * q, 0], [Math.PI / 2 + (i % 2 ? 0.22 : -0.2), 0, 0])))
  if (f >= 1) for (const side of ['R', 'L'] as const) {
    const m = f < 4 ? s.leather : plated, l = size.fore
    put(`lower${side}`, 'bracer' + m.uuid + (f >= 8), mesh(turned([[0.053 * b, -0.03], [0.057 * b, -0.05], [0.058 * b, -l * 0.45], [0.045 * b, -l * 0.9], [0.05 * b, -l * 0.97]], 1, f >= 4 ? 0.01 : 0), m),
      ...(f < 4 ? [0.35, 0.7].map((q) => mesh(new THREE.TorusGeometry(0.053 * b * (1.08 - q * 0.16), 0.006, 6, 20), s.strap, [0, -l * q, 0], [Math.PI / 2, 0, 0])) : [mesh(new THREE.TorusGeometry(0.047 * b, 0.006, 8, 22), trim, [0, -l * 0.94, 0], [Math.PI / 2, 0, 0]), mesh(ball(0.056 * b, 14), plated, [0, 0.0, -0.012], [0, 0, 0], [0.95, 0.9, 0.9])]))
  }
  if (f >= 3) for (const side of ['R', 'L'] as const) {
    if (f === 3 && side === 'L') continue
    const layers = f >= 8 ? 4 : f >= 5 ? 3 : 1, r = (0.082 + Math.min(1, (f - 3) / 7) * 0.028) * b
    const parts: THREE.Object3D[] = []
    for (let i = 0; i < layers; i++) {
      const w = r * (1 - i * 0.07)
      parts.push(mesh(shell(w, 1.5), plated, [-0.012 - i * 0.004, 0.018 - i * 0.042, 0], [0, 0, 0.32 + i * 0.1], [1.08, 0.9, 1.12]))
      if (f >= 8 || i === 0) parts.push(mesh(new THREE.TorusGeometry(w * 0.998, 0.0055, 8, 30), trim, [-0.012 - i * 0.004 + Math.sin(0.32 + i * 0.1) * -w * 0.06, 0.018 - i * 0.042 + w * 0.066, 0], [Math.PI / 2, 0.32 + i * 0.1, 0], [1.08, 1.12, 1]))
    }
    if (f >= 9) parts.push(mesh(plate([[-0.012, 0], [0.012, 0], [0.004, 0.09], [-0.03, 0.12]], 0.05), s.gold, [0.035, 0.07, -0.03], [0, 0, 0.2]))
    const whole = new THREE.Group()
    whole.add(...parts)
    put(`upper${side}`, `pauldron${layers}${plated.uuid}${f >= 9}`, side === 'R' ? whole : mirror(whole))
  }
  if (f >= 1) for (const side of ['R', 'L'] as const) {
    const l = size.shin
    if (f < 4) put(`shin${side}`, 'boot', mesh(turned([[0.066, -l * 0.36], [0.071, -l * 0.4], [0.06, -l * 0.62], [0.05, -l * 0.95], [0.054, -l - 0.02]]), s.leather), mesh(new THREE.TorusGeometry(0.066, 0.01, 8, 22), s.strap, [0, -l * 0.42, 0], [Math.PI / 2, 0, 0]))
    else {
      put(`shin${side}`, 'greave' + plated.uuid + (f >= 8), mesh(turned([[0.064 * b, -0.05], [0.07 * b, -0.1], [0.068 * b, -l * 0.42], [0.05 * b, -l * 0.86], [0.057 * b, -l * 0.98]], 1, 0.02), plated),
        mesh(ball(0.068 * b, 16), plated, [0, 0, 0.012], [0, 0, 0], [0.98, 1, 0.95]), mesh(plate([[0, 0.075], [0.045, 0.02], [0.034, -0.045], [0, -0.075], [-0.034, -0.045], [-0.045, 0.02]], 0.012, 0.1), trim, [0, 0, 0.072 * b]))
    }
    if (f >= 6) put(`thigh${side}`, 'cuisse' + plated.uuid, mesh(turned([[0.088 * b, -0.1], [0.094 * b, -0.14], [0.084 * b, -0.27], [0.068 * b, -0.36]], 1, 0.014), plated), mesh(new THREE.TorusGeometry(0.069 * b, 0.006, 8, 24), trim, [0, -0.355, 0], [Math.PI / 2, 0, 0]))
  }

  // ---- head ----
  if (f < 7) {
    const face: THREE.Object3D[] = [
      mesh(ball(0.1, 24), s.skin, [0, 0.13, 0], [0, 0, 0], [0.86, 1.08, 1]), mesh(ball(0.07, 18), s.skin, [0, 0.075, 0.03], [0, 0, 0], [0.88, 0.86, 0.92]),
      mesh(new THREE.ConeGeometry(0.017, 0.055, 8), s.skin, [0, 0.115, 0.103], [-0.32, 0, 0], [0.95, 1, 0.9]), mesh(ball(0.0155, 10), s.skin, [0, 0.094, 0.108]),
      mesh(new THREE.CapsuleGeometry(0.006, 0.026, 3, 8), new THREE.MeshStandardMaterial({ color: '#8d4a38', roughness: 0.6 }), [0, 0.062, 0.089], [0, 0, Math.PI / 2]),
      ...[-1, 1].flatMap((x) => [
        mesh(ball(0.0145, 12), s.white, [x * 0.034, 0.131, 0.082], [0, 0, 0], [1.1, 0.72, 0.7]), mesh(ball(0.0076, 10), s.black, [x * 0.033, 0.131, 0.0915]),
        mesh(new THREE.CapsuleGeometry(0.0062, 0.032, 3, 8), s.hair, [x * 0.035, 0.152, 0.09], [0, x * 0.3, Math.PI / 2 + x * 0.24]), mesh(ball(0.02, 10), s.skin, [x * 0.087, 0.118, -0.005], [0, 0, 0], [0.5, 1, 0.75]),
      ]),
    ]
    put('head', 'face', ...face)
    if (f >= 3) {
      const beard: THREE.Object3D[] = [mesh(shell(0.079, 1.5, Math.PI * 1.1, -Math.PI * 0.05, Math.PI / 2 - 0.05), s.hair, [0, 0.082, 0.024], [0.12, 0, 0], [0.9, 1.04, 0.95])]
      for (let i = 0; i < 26; i++) { const a = -1.1 + (i / 25) * 2.2; beard.push(mesh(new THREE.ConeGeometry(0.017, 0.07, 5), s.hair, [Math.sin(a) * 0.062, 0.03 - Math.cos(a) * 0.016 + (i % 2) * 0.014, 0.024 + Math.cos(a) * 0.056], [Math.PI - 0.35 * Math.cos(a), 0, Math.sin(a) * -0.3])) }
      beard.push(mesh(new THREE.CapsuleGeometry(0.009, 0.05, 3, 8), s.hair, [0, 0.077, 0.1], [0, 0, Math.PI / 2]))
      put('head', 'beard', ...beard)
    }
    if (f < 4) {
      const hair: THREE.Object3D[] = [mesh(shell(0.111, 1.75), s.hair, [0, 0.142, -0.008], [-0.42, 0, 0], [0.88, 1.03, 1.02])]
      const lock = (n: THREE.Vector3, i: number) => { // a tuft lying back along the skull
        const o = mesh(new THREE.ConeGeometry(0.024, 0.1 + (i % 4) * 0.012, 6), s.hair, [n.x * 0.092, 0.15 + n.y * 0.104, n.z * 0.1 - 0.02], [0, 0, 0], [1, 1, 0.55])
        o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(n.x * 0.5, n.y * 0.35 + 0.05, -1).normalize())
        return o
      }
      for (let i = 0; i < 54; i++) { const a = i * 2.4, q = 0.12 + (i / 54) * 1.3; hair.push(lock(new THREE.Vector3(Math.sin(a) * Math.sin(q), Math.cos(q), Math.cos(a) * Math.sin(q)), i)) }
      for (let i = 0; i < 7; i++) hair.push(mesh(new THREE.ConeGeometry(0.022 - i * 0.001, 0.12, 6), s.hair, [Math.sin(i * 2) * 0.012, 0.16 - i * 0.03, -0.115 - Math.sin(i * 0.5) * 0.03], [Math.PI + 0.35, 0, Math.sin(i * 2) * 0.2]))
      put('head', 'hair', ...hair)
      put('head', 'band', mesh(new THREE.TorusGeometry(0.103, 0.011, 8, 32), s.teal, [0, 0.168, 0], [Math.PI / 2 - 0.14, 0, 0], [0.89, 1.02, 1.6]), ...[-1, 1].map((x) => mesh(plate([[-0.012, 0], [0.012, 0], [0.018, -0.17], [-0.012, -0.15]], 0.003), s.teal, [x * 0.018, 0.17, -0.112], [0.5, x * 0.3, x * 0.22])))
    } else { // open helm
      put('head', 'openhelm' + plated.uuid, mesh(turned([[0.001, 0.275], [0.05, 0.262], [0.096, 0.215], [0.109, 0.155]], 1.12, 0, 28), plated), mesh(new THREE.TorusGeometry(0.108, 0.009, 8, 34), trim, [0, 0.156, 0], [Math.PI / 2, 0, 0], [1, 1.12, 1]),
        mesh(plate([[-0.01, 0.04], [0.01, 0.04], [0.014, -0.055], [-0.014, -0.055]], 0.007), plated, [0, 0.15, 0.115], [-0.05, 0, 0]),
        mesh(turned([[0.105, 0.155], [0.103, 0.09], [0.1, 0.03], [0.115, -0.015]], 1.1, 0, 22, Math.PI * 0.42, Math.PI * 1.16), Object.assign(plated, { side: THREE.DoubleSide })),
        ...[-1, 1].map((x) => mesh(plate([[-0.03, 0.08], [0.03, 0.08], [0.028, -0.01], [-0.002, -0.055], [-0.028, 0]], 0.006, 0.12), plated, [x * 0.095, 0.075, 0.03], [0, x * 1.25, 0])), mesh(plate([[-0.01, 0], [0.01, 0], [0.01, 0.13], [-0.01, 0.13]], 0.01), trim, [0, 0.27, 0.075], [-1.2, 0, 0]))
    }
  } else {
    const crest = 0.13 + (f - 7) * 0.022
    put('head', `helm${plated.uuid}${f}`,
      mesh(turned([[0.001, 0.29], [0.045, 0.275], [0.097, 0.22], [0.112, 0.15]], 1.12, 0.012, 30), plated), mesh(ball(0.1, 18), s.black, [0, 0.12, 0], [0, 0, 0], [0.98, 1.05, 1.08]),
      mesh(turned([[0.112, 0.135], [0.113, 0.07], [0.1, 0.01], [0.107, -0.03], [0.128, -0.05]], 1.12, 0.04, 34), plated),
      mesh(turned([[0.113, 0.165], [0.121, 0.155], [0.115, 0.146]], 1.12, 0.018, 34), trim), mesh(turned([[0.114, 0.128], [0.12, 0.12], [0.114, 0.111]], 1.12, 0.036, 34), trim),
      mesh(turned([[0.11, -0.03], [0.133, -0.048], [0.128, -0.058]], 1.12, 0.03, 34), trim),
      ...[-1, 1].flatMap((x) => [0, 1, 2, 3].map((i) => mesh(new THREE.BoxGeometry(0.006, 0.034, 0.01), s.black, [x * (0.026 + i * 0.014), 0.063, 0.149 - i * 0.009], [-0.1, x * 0.6, 0]))),
      mesh(ball(0.017, 12), trim, [-0.114, 0.13, 0.01]), mesh(ball(0.017, 12), trim, [0.114, 0.13, 0.01]),
      // brow crest: a swept fin
      ...[0, 1, 2, 3, 4].map((i) => mesh(plate([[-0.012, 0], [0.012, 0], [0.016, crest * 0.55], [0, crest * (1 - i * 0.07)], [-0.016, crest * 0.55]], 0.006), i % 2 ? plated : trim, [0, 0.232 + i * 0.014 - (i > 2 ? (i - 2) * 0.012 : 0), 0.098 - i * 0.036], [-0.5 - i * 0.32, 0, 0])))
  }

  // ---- arms ----
  const swordLength = f < 1 ? 0.72 : 0.78 + Math.min(1, f / 8) * 0.12 + (two ? 0.24 + (f - 9) * 0.04 : 0)
  const wide = f < 1 ? 0.026 : 0.026 + Math.min(1, f / 8) * 0.01 + (two ? 0.013 + (f - 9) * 0.004 : 0), grip = two ? 0.34 : 0.15
  const blade = f < 1 ? s.wood : s.edge, sword: THREE.Object3D[] = [
    mesh(new THREE.CylinderGeometry(wide * 0.84, wide, swordLength - 0.12, 4), blade, [0, 0.07 + (swordLength - 0.12) / 2, 0], [0, 0, 0], [1.42, 1, f < 1 ? 0.6 : 0.3]),
    mesh(new THREE.ConeGeometry(wide * 0.84, 0.12, 4), blade, [0, swordLength + 0.01, 0], [0, 0, 0], [1.42, 1, f < 1 ? 0.6 : 0.3]),
    mesh(new THREE.CylinderGeometry(0.0125, 0.0145, grip, 10), s.strap, [0, 0.05 - grip / 2, 0]), ...Array.from({ length: Math.round(grip / 0.03) }, (_, i) => mesh(new THREE.TorusGeometry(0.0145, 0.003, 5, 12), s.leather, [0, 0.04 - i * 0.03, 0], [Math.PI / 2 + 0.2, 0, 0])),
    mesh(ball(two ? 0.028 : 0.022, 14), f < 1 ? s.wood : trim, [0, 0.04 - grip, 0]),
    mesh(new THREE.CylinderGeometry(0.012, 0.012, (f < 1 ? 0.14 : 0.2) + (two ? 0.1 : 0), 8), f < 1 ? s.wood : trim, [0, 0.062, 0], [0, 0, Math.PI / 2], [1, 1, 1.3]),
  ]
  if (f >= 1) sword.push(mesh(new THREE.BoxGeometry(wide * 0.42, swordLength * 0.62, wide * 0.5), s.dark, [0, 0.1 + swordLength * 0.31, 0]), ...[-1, 1].map((x) => mesh(ball(0.018, 10), trim, [x * ((two ? 0.15 : 0.1)), 0.062, 0], [0, 0, 0], [1.3, 1, 1])))
  if (two) sword.push(...[-1, 1].map((x) => mesh(plate([[0, 0], [0.075, 0.035], [0.045, 0.065], [0, 0.05]], 0.012), trim, [x * 0.03, 0.09, -0.006], [0, 0, 0], [x, 1, 1])), mesh(plate([[0, 0.05], [0.024, 0], [0, -0.05], [-0.024, 0]], 0.03), s.gold, [0, 0.075, -0.015]))
  // The sword points along the hand's +y; `rig` turns the hand so that this follows the pose.
  put('handR', `sword${f < 1 ? 0 : f < 4 ? 1 : f < 6 ? 2 : f < 9 ? 3 : f}`, ...sword)

  if (f >= 2) {
    const r = f < 5 ? 0.21 : 0.25, body = f < 5 ? s.wood : s.dark
    const shield = [
      mesh(turned([[0.001, 0.05], [r * 0.5, 0.04], [r * 0.95, 0.002], [r * 0.97, -0.012], [0.001, 0.012]], 1, 0, 36), body, [0, 0, 0], [Math.PI / 2, 0, 0]), mesh(new THREE.TorusGeometry(r * 0.97, f < 5 ? 0.012 : 0.017, 10, 44), f < 5 ? s.iron : plated),
      mesh(shell(r * 0.27, 1.45), f < 5 ? s.iron : plated, [0, 0, 0.026], [Math.PI / 2, 0, 0], [1, 0.8, 1]), mesh(new THREE.TorusGeometry(r * 0.27, 0.007, 8, 26), trim, [0, 0, 0.044]),
      ...Array.from({ length: 10 }, (_, i) => mesh(ball(0.009, 8), trim, [Math.sin(i * 0.628) * r * 0.97, Math.cos(i * 0.628) * r * 0.97, 0.013])),
      ...(f < 5 ? [mesh(new THREE.BoxGeometry(0.03, r * 1.9, 0.008), s.iron, [0, 0, 0.034])] : [0, 1, 2, 3].map((i) => mesh(plate([[-0.012, r * 0.28], [0.012, r * 0.28], [0.026, r * 0.86], [0, r * 0.93], [-0.026, r * 0.86]], 0.006), trim, [0, 0, 0.026], [0, 0, i * Math.PI / 2]))),
    ]
    const key = `shield${f < 5 ? 0 : plated.uuid}${two}`
    if (two) { const back = new THREE.Group(); back.add(...shield); back.position.set(0.02, 0.12, -0.215 * b); back.rotation.set(0.05, Math.PI, 0.2); put('chest', key, back) }
    else { const held = new THREE.Group(); held.add(...shield); held.position.set(0, 0, 0.055); put('handL', key, held).userData.shield = true }
  }
  return { size, swordLength, cape: f >= 6 ? { width: 0.34 + (f - 6) * 0.022, length: 0.62 + (f - 6) * 0.115, gold: f >= 9 } : null, gear }
}
