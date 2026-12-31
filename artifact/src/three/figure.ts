import * as THREE from 'three'
import type { Suit } from '@/constants/legion'
import { Cape } from './cape'
import { BONES, dressHero, dressShade, type Bones, type Kit } from './gear'
import { stand, type P3, type Pose3 } from './poses'

const vec = (p: P3) => new THREE.Vector3(...p)

/** The posable body: hips, chest and head turn; arms and legs are solved to reach their targets. */
export class Figure {
  readonly root = new THREE.Group()
  readonly bones: Bones
  kit!: Kit
  form = -1
  pose: Pose3 = stand()
  cape: Cape | null = null
  private boulder: THREE.Mesh
  private world: THREE.Object3D
  private suit: Suit | null

  /** `world` is where the cape is drawn: it must not move with the figure. With a `suit` it is a soldier of the darkness, otherwise the hero. */
  constructor(world: THREE.Object3D, suit: Suit | null = null) {
    this.world = world
    this.suit = suit
    this.bones = Object.fromEntries(BONES.map((n) => { const g = new THREE.Group(); g.name = n; return [n, g] })) as Bones
    const { chest, head } = this.bones
    this.root.add(...BONES.filter((n) => n !== 'head').map((n) => this.bones[n]))
    chest.add(head)
    head.position.set(0, suit ? 0.395 : 0.405, suit ? 0.045 : 0.014)
    const g = new THREE.IcosahedronGeometry(0.34, 2), p = g.attributes.position
    for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i), n = 1 + 0.14 * Math.sin(v.x * 13 + v.y * 9) * Math.cos(v.z * 11); p.setXYZ(i, v.x * n * 1.15, Math.max(-0.25, Math.min(0.2, v.y * n)), v.z * n) }
    g.computeVertexNormals()
    this.boulder = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#25272d', roughness: 0.95, flatShading: true }))
    this.boulder.castShadow = this.boulder.receiveShadow = true
    this.root.add(this.boulder)
  }

  setForm(form: number): { added: THREE.Object3D[] } {
    const old = new Set(this.kit?.gear.map((g) => g.userData.key as string))
    this.kit?.gear.forEach((g) => g.removeFromParent()) // the shapes are shared, so they stay
    this.cape?.dispose()
    this.kit = this.suit ? dressShade(this.root, this.bones, this.suit) : dressHero(this.bones, form)
    this.form = form
    this.root.scale.setScalar(this.suit ? 1.02 : 1)
    this.cape = this.kit.cape && new Cape(this.kit.cape.width, this.kit.cape.length, this.kit.cape.back, !!this.suit)
    if (this.cape) this.world.add(this.cape.mesh)
    return { added: this.kit.gear.filter((g) => !old.has(g.userData.key as string)) }
  }

  /** Bends a two-part limb from `from` towards `to`, with the joint pushed towards `pole`. */
  private reach(upper: THREE.Group, lower: THREE.Group, end: THREE.Group, from: THREE.Vector3, to: THREE.Vector3, pole: THREE.Vector3, l1: number, l2: number) {
    const line = to.clone().sub(from), d = Math.min(l1 + l2 - 0.004, Math.max(Math.abs(l1 - l2) + 0.03, line.length()))
    line.normalize()
    const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d), out = Math.sqrt(Math.max(0, l1 * l1 - along * along))
    const side = pole.clone().addScaledVector(line, -pole.dot(line)).normalize()
    const joint = from.clone().addScaledVector(line, along).addScaledVector(side, out), tip = from.clone().addScaledVector(line, d)
    const aim = (o: THREE.Group, a: THREE.Vector3, b: THREE.Vector3) => {
      const y = a.clone().sub(b).normalize(), z = side.clone().addScaledVector(y, -side.dot(y)).normalize(), x = y.clone().cross(z)
      o.position.copy(a)
      o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z))
    }
    aim(upper, from, joint)
    aim(lower, joint, tip)
    end.position.copy(tip)
  }

  apply(pose: Pose3) {
    this.pose = pose
    const { bones: b, kit } = this, { size } = kit
    const lift = new THREE.Vector3(0, pose.extra[0], 0)
    b.hips.position.copy(vec(pose.hips)).add(lift)
    b.hips.rotation.set(...pose.hipTurn, 'YXZ')
    b.chest.quaternion.copy(b.hips.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...pose.chest, 'YXZ')))
    b.chest.position.copy(new THREE.Vector3(0, 0.135, 0).applyQuaternion(b.hips.quaternion)).add(b.hips.position)
    b.head.rotation.set(...pose.head, 'YXZ')

    for (const side of ['R', 'L'] as const) {
      const x = side === 'R' ? -1 : 1
      const hip = new THREE.Vector3(x * 0.088 * size.bulk, -0.03, 0).applyQuaternion(b.hips.quaternion).add(b.hips.position)
      const toe = pose[`toe${side}`], foot = vec(pose[`foot${side}`]).add(lift).add(new THREE.Vector3(x * (size.bulk - 1) * 0.22, 0, 0)) // heavier men stand wider
      const ankle = foot.clone().add(new THREE.Vector3(0, 0.09 + Math.sin(toe[0]) * 0.1, -Math.sin(toe[0]) * 0.02))
      const knee = new THREE.Vector3(Math.sin(toe[1]) * 0.7 + x * 0.1, 0.15, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), pose.hipTurn[1] * 0.4)
      this.reach(b[`thigh${side}`], b[`shin${side}`], b[`foot${side}`], hip, ankle, knee, size.thigh, size.shin)
      b[`foot${side}`].rotation.set(toe[0], toe[1], 0, 'YXZ')
    }

    // Sword hand and blade; a grounded point is kept exactly on the ground.
    const handR = vec(pose.handR).add(lift).add(new THREE.Vector3(-Math.min(1, Math.abs(pose.handR[0]) / 0.25) * (size.bulk - 1) * 0.3, 0, 0)), blade = vec(pose.blade).normalize()
    if (pose.extra[2] > 0.02) {
      const reach = kit.blade + 0.07, drop = Math.min(0.999, Math.max(0.2, handR.y / reach))
      blade.lerp(new THREE.Vector3(0.02, -drop, Math.sqrt(1 - drop * drop)), pose.extra[2]).normalize()
    }
    const shoulder = (x: number) => new THREE.Vector3(x * size.shoulder, 0.335, 0).applyQuaternion(b.chest.quaternion).add(b.chest.position)
    const turned = (v: THREE.Vector3) => v.applyQuaternion(b.chest.quaternion)
    this.reach(b.upperR, b.lowerR, b.handR, shoulder(-1), handR, turned(new THREE.Vector3(-0.75, -0.55, -0.4)), size.upper, size.fore)
    const arm = b.handR.position.clone().sub(b.lowerR.position).normalize()
    const flat = arm.addScaledVector(blade, -arm.dot(blade)).normalize() // knuckles away from the forearm
    b.handR.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(blade.clone().cross(flat), blade, flat))

    this.reach(b.upperL, b.lowerL, b.handL, shoulder(1), vec(pose.handL).add(lift), turned(new THREE.Vector3(0.8, -0.6, -0.35)), size.upper, size.fore)
    const face = vec(pose.shield).normalize(), up = new THREE.Vector3(0, 1, 0).addScaledVector(face, -face.y).normalize()
    b.handL.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(up.clone().cross(face), up, face))

    if (kit.twin) { // the left blade leaves the fist on the little finger's side
      const y = vec(pose.bladeL).normalize().negate(), z = b.handL.position.clone().sub(b.lowerL.position).normalize()
      z.addScaledVector(y, -z.dot(y)).normalize()
      b.handL.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z))
    }

    // Shoulder plates sit on the trunk and only give way a little when the arm lifts.
    for (const [pad, arm] of [[b.padR, b.upperR], [b.padL, b.upperL]]) {
      const down = new THREE.Vector3(0, -1, 0).applyQuaternion(arm.quaternion).applyQuaternion(b.chest.quaternion.clone().invert())
      const give = new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), down), 0.42)
      pad.position.copy(arm.position)
      pad.quaternion.copy(b.chest.quaternion).multiply(give)
    }

    const seat = pose.extra[1]
    this.boulder.visible = seat > 0.03
    this.boulder.scale.setScalar(Math.max(0.01, seat))
    this.boulder.position.set(0, 0.24 * seat, -0.27)
  }

  tick(dt: number, time: number, wind: number, floor = 0) {
    if (!this.cape) return
    this.root.updateWorldMatrix(true, true)
    const { chest, hips, thighR, thighL, shinR, shinL } = this.bones, k = this.kit.size.bulk * (this.suit ? 1 : 0.84)
    const solids: [THREE.Object3D, number, number][] = [[chest, 0.22, 0.2 * k], [chest, 0.06, 0.17 * k], [hips, 0.02, 0.185 * k], [hips, -0.12, 0.17 * k], [thighR, -0.22, 0.115 * k], [thighL, -0.22, 0.115 * k], [shinR, -0.05, 0.1 * k], [shinL, -0.05, 0.1 * k], [shinR, -0.28, 0.09 * k], [shinL, -0.28, 0.09 * k]]
    if (this.suit) solids.push([chest, 0.24, 0.34], [chest, 0.08, 0.31])
    this.cape.update(dt, chest, solids, this.root.scale.x, wind, time, floor)
  }

  dispose() { this.cape?.dispose() }

  /** World positions of a blade's root and point. */
  edge(side: 'R' | 'L' = 'R'): [THREE.Vector3, THREE.Vector3] {
    const hand = this.bones[`hand${side}`], way = side === 'R' ? 1 : -1
    return [hand.localToWorld(new THREE.Vector3(0, way * 0.1, 0)), hand.localToWorld(new THREE.Vector3(0, way * (this.kit.blade + 0.05), 0))]
  }
}
