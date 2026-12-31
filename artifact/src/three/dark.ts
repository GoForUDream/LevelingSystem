// The hero's own darkness: a pool that spreads over the floor, thorns that break out of it, and the two crescents his blades leave.
import * as THREE from 'three'
import { fire, spirit } from './surface'

const NOISE2 = 'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}'
const TAIL = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n'
const OVER = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const
const THORNS = 18

/** One cut hanging in the air: a crescent, black with a burning rim or white as bone. */
class Crescent {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  private age = 9
  private from = new THREE.Vector3()
  constructor(pale: boolean) {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.ShaderMaterial({
      ...OVER, side: THREE.DoubleSide, uniforms: { uAge: { value: 0 }, uColor: spirit },
      vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 v;uniform float uAge;uniform vec3 uColor;${NOISE2}
void main(){float r=length(v),a=atan(v.x,v.y)/1.45;float reach=smoothstep(0.,.22,uAge)*2.2-1.1;float body=1.-a*a;if(body<=0.||a>reach)discard;
 float w=.085*body*(1.-uAge*.5)+.004,d=(r-.86)/w;float shape=smoothstep(1.,.7,d)*smoothstep(-1.5,-.4,d+(n(vec2(a*14.,r*9.+uAge*3.))-.5)*1.3);float fade=1.-smoothstep(.35,1.,uAge+n(v*7.)*.25);float k=shape*fade;
 ${pale ? 'gl_FragColor=vec4((vec3(1.,.96,.88)*(.35+.75*smoothstep(-.6,.8,d))+uColor*.2)*k,k*.85);' : 'float rim=smoothstep(.05,.75,d);gl_FragColor=vec4((vec3(.004)+uColor*rim*2.2)*k,k*.97);'}${TAIL}}`,
    }))
    this.mesh.visible = false
    this.mesh.renderOrder = 6
  }
  cut(at: THREE.Vector3, yaw: number, roll: number, size: number) {
    this.age = 0
    this.from.copy(at)
    this.mesh.rotation.set(0, yaw, roll, 'YXZ')
    this.mesh.scale.setScalar(size)
  }
  update(dt: number) {
    this.age += dt * 1.9
    this.mesh.visible = this.age < 1.1
    this.mesh.material.uniforms.uAge.value = this.age
    this.mesh.position.copy(this.from).addScaledVector(new THREE.Vector3(0, 0, 1).applyQuaternion(this.mesh.quaternion), this.age * 0.5)
  }
}

export class Dark {
  readonly group = new THREE.Group()
  private black = new Crescent(false)
  private pale = new Crescent(true)
  private pool: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  private thorns: THREE.InstancedMesh
  private spots = Array.from({ length: THORNS }, (_, i) => ({ a: i * 2.4, r: 0.7 + ((i * 0.618) % 1) * 1.25, tall: 0.35 + ((i * 0.37) % 1) * 0.6, late: ((i * 0.618) % 1) * 0.35 }))
  private age = 99
  private size = 1

  constructor() {
    this.pool = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      ...OVER, uniforms: { uTime: fire, uColor: spirit, uSize: { value: 0 } },
      vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 v;uniform float uTime,uSize;uniform vec3 uColor;${NOISE2}
void main(){float r=length(v),a=atan(v.y,v.x);float f=n(vec2(cos(a),sin(a))*3.+vec2(r*4.-uTime*.9,uTime*.3))*.6+n(v*9.+uTime*.4)*.4;float d=uSize-r-f*.24;float k=smoothstep(0.,.05,d);if(k<=0.)discard;
 float rim=smoothstep(.055,.0,d);float vein=smoothstep(.06,.0,abs(n(v*6.-uTime*.25)-.5))*.16;gl_FragColor=vec4((vec3(.002)+uColor*(rim*1.1+vein*.6))*k,k*.95);${TAIL}}`,
    }))
    this.pool.position.y = 0.022
    this.pool.visible = false
    this.pool.renderOrder = 2
    const spike = new THREE.ConeGeometry(0.055, 1, 5, 4).translate(0, 0.5, 0), p = spike.attributes.position
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + p.getY(i) ** 2 * 0.22)
    spike.computeVertexNormals()
    this.thorns = new THREE.InstancedMesh(spike, new THREE.ShaderMaterial({
      uniforms: { uColor: spirit },
      vertexShader: 'varying vec3 nn,e;varying float y;void main(){vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);nn=normalize(mat3(modelMatrix*instanceMatrix)*normal);e=cameraPosition-p.xyz;y=position.y;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `varying vec3 nn,e;varying float y;uniform vec3 uColor;void main(){float r=pow(clamp(1.-abs(dot(normalize(nn),normalize(e))),0.,1.),2.2);gl_FragColor=vec4(vec3(.003)+uColor*(r*.9+pow(y,6.)*1.2),1.);${TAIL}}`,
    }), THORNS)
    this.thorns.frustumCulled = false
    this.thorns.visible = false
    this.group.add(this.pool, this.thorns, this.black.mesh, this.pale.mesh)
  }
  /** `first` is the black blade's cut, falling from his right; the second crosses it. */
  cut(first: boolean, at: THREE.Vector3, yaw: number, power: number) { (first ? this.black : this.pale).cut(at, yaw, first ? 0.95 : -0.95, 0.62 + power * 0.3) }
  spread(x: number, power: number) { this.age = 0; this.size = 0.8 + power * 0.4; this.pool.position.x = this.thorns.position.x = x }
  /** Everything visible at once, so that it is compiled before it is needed. */
  warm(on: boolean) { for (const m of [this.pool, this.thorns, this.black.mesh, this.pale.mesh]) m.visible = on }

  update(dt: number) {
    this.black.update(dt)
    this.pale.update(dt)
    this.age += dt
    const { age } = this, live = age < 3.4
    this.pool.visible = this.thorns.visible = live
    if (!live) return
    const k = Math.min(1, age / 0.7), size = (1 - (1 - k) ** 3) * (1 - Math.max(0, (age - 2.5) / 0.9) ** 2)
    this.pool.material.uniforms.uSize.value = size
    this.pool.scale.setScalar(2.35 * this.size)
    const o = new THREE.Object3D()
    this.spots.forEach((s, i) => {
      const t = age - 0.15 - s.late, up = t < 0 ? 0 : Math.min(1, t / 0.12) * (1 - Math.min(1, Math.max(0, (t - 0.65) / 0.35)) ** 2)
      o.position.set(Math.cos(s.a) * s.r * this.size, -0.02, Math.sin(s.a) * s.r * this.size * 0.8)
      o.rotation.set(0, -s.a, -0.25, 'YXZ')
      o.scale.set(1, Math.max(0.0001, up * s.tall * this.size), 1)
      o.updateMatrix()
      this.thorns.setMatrixAt(i, o.matrix)
    })
    this.thorns.instanceMatrix.needsUpdate = true
  }
}
