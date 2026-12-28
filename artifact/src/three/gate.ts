// The dungeon gate behind the warrior: a tear in the air inside a ring of black rock.
// It has six tiers, E to S. Each one is taller, better armed with spikes, and darker at the heart.
import * as THREE from 'three'
import { NOISE, type Shared } from './world'

/** [width, height, rock spikes, spike length, chains, size of the black heart] */
const TIERS: [number, number, number, number, number, number][] = [
  [2.1, 3.7, 9, 0.34, 0, 0], [2.5, 4.3, 16, 0.55, 0, 0.05], [2.8, 4.8, 24, 0.78, 0, 0.12],
  [3.1, 5.2, 32, 1.0, 2, 0.2], [3.4, 5.6, 40, 1.3, 4, 0.3], [3.8, 6.0, 54, 1.75, 6, 0.44],
]
const seeded = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646

function veil(u: Shared) {
  const uniforms = { ...u, uHalf: { value: new THREE.Vector2(1, 1) }, uHeart: { value: 0 }, uEye: { value: new THREE.Vector3() } }
  const material = new THREE.ShaderMaterial({
    uniforms: uniforms as never, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `uniform vec2 uHalf;uniform vec3 uEye;varying vec2 v;varying vec3 e;
void main(){v=position.xy*2.4;vec3 p=vec3(v*uHalf,0.);e=uEye-p;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec2 v;varying vec3 e;uniform vec2 uHalf;uniform float uTime,uEnergy,uHeart;uniform vec3 uColor,uDeep;${NOISE}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float swirl(vec2 p,float seed){float r=length(p);vec2 q=rot(2.7*log(r+.16)+uTime*.32+seed)*p;return fbm(q*vec2(2.1,3.4)+seed*3.+fbm(q*3.1-uTime*.12)*.9);}
void main(){float r=length(v),t=uTime;
 float fray=fbm(v*3.2+vec2(t*.13,-t*.3));float d=r+(fray-.5)*.34;
 float inside=smoothstep(1.,.95,d);
 vec3 col=vec3(0.);
 if(inside>0.){vec2 slip=e.xy/max(abs(e.z),.5)/uHalf;float away=1.;                         // three sheets of smoke, one behind the other
  for(int i=0;i<3;i++){float z=float(i)*1.1;vec2 p=(v-slip*z)*(1.+z*.22);float f=swirl(p,float(i)*1.7);
   col+=(uDeep*smoothstep(.3,.7,f)*.85+uColor*pow(smoothstep(.46,.86,f),2.)*1.5)*away;away*=.55;}
  col*=smoothstep(uHeart*.55,uHeart+.5,r)*(.35+.75*r*r);col+=uColor*smoothstep(.62,1.,d)*.34;}
 float edge=exp(-abs(d-.985)*30.);float halo=exp(-max(d-1.,0.)*3.1)*smoothstep(2.35,1.1,r);
 float a=atan(v.x,v.y),arcs=0.;                                                            // lightning crawling round the rim
 for(int i=0;i<2;i++){float k=float(i),s=floor(t*(6.+k*2.));float w=1.08+.2*vn(vec2(a*5.+k*9.,s))+.05*k;arcs+=exp(-abs(r-w)*120.)*smoothstep(.66,.86,vn(vec2(a*1.3+k*5.,s*.7)));}
 vec3 light=mix(uColor,vec3(1.),.45)*edge*(1.5+uEnergy)+uColor*halo*(.17+uEnergy*.2)*(1.-inside)+mix(uColor,vec3(1.),.6)*arcs*(.35+uEnergy*.5);
 gl_FragColor=vec4(col*(1.+uEnergy*.6)*inside+light,inside);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
  })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material)
  mesh.frustumCulled = false
  return { mesh, uniforms }
}

export function createGate(u: Shared) {
  const group = new THREE.Group(), body = new THREE.Group()
  const { mesh, uniforms } = veil(u)
  const rock = new THREE.MeshStandardMaterial({ color: '#23262e', roughness: 0.62, metalness: 0.25, flatShading: true, envMapIntensity: 0.35 })
  const iron = new THREE.MeshStandardMaterial({ color: '#2b2c30', roughness: 0.5, metalness: 0.9, envMapIntensity: 0.6 })
  const spike = new THREE.ConeGeometry(0.17, 1, 5, 3).translate(0, 0.5, 0), p = spike.attributes.position
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) * (1 + 0.3 * Math.sin(y * 9)) + y * y * 0.1); p.setZ(i, p.getZ(i) * (1 + 0.25 * Math.cos(y * 11))) }
  spike.computeVertexNormals()
  const spikes = new THREE.InstancedMesh(spike, rock, 110), links = new THREE.InstancedMesh(new THREE.TorusGeometry(0.055, 0.015, 6, 12), iron, 6 * 44)
  const drift = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), rock, 26)
  for (const m of [spikes, links, drift]) m.frustumCulled = false
  body.add(mesh, spikes)
  // Two lights in front of the veil: its glow on the rock, the roof and his back.
  const glow = new THREE.PointLight('#fff', 30, 16, 1.7)
  group.add(body, links, drift, glow)
  let tier = -1, height = 1
  const o = new THREE.Object3D()

  const setTier = (next: number) => {
    if (next === tier) return
    tier = next
    const [w, h, count, long, chains, heart] = TIERS[tier], r = seeded(17 + tier * 31)
    height = h
    uniforms.uHalf.value.set(w / 2, h / 2)
    uniforms.uHeart.value = heart
    body.position.y = h / 2 - 0.15
    // Two uneven rings of spikes; the lowest ones are roots, the top ones a crown on the last tier.
    spikes.count = count * 2
    for (let i = 0; i < count * 2; i++) {
      const a = (i / (count * 2)) * Math.PI * 2 + (r() - 0.5) * 0.16, top = Math.max(0, Math.cos(a)), low = Math.max(0, -Math.cos(a)), ring = i % 2
      const size = long * (0.35 + r() * 0.75) * (1 + low * 0.7 + (tier === 5 ? top ** 6 * 0.9 : 0)) * (ring ? 0.62 : 1)
      o.position.set(Math.sin(a) * (w / 2) * (1.05 + r() * 0.05), Math.cos(a) * (h / 2) * (1.03 + r() * 0.03), (r() - 0.5) * 0.4 + (ring ? 0.12 : -0.08))
      o.rotation.set((r() - 0.5) * 0.7, r() * 3, -a + (r() - 0.5) * 0.8)
      o.scale.set(0.75 + size * 0.75, size, 0.75 + size * 0.75)
      o.updateMatrix()
      spikes.setMatrixAt(i, o.matrix)
    }
    spikes.instanceMatrix.needsUpdate = true
    links.count = chains * 44
    for (let c = 0; c < chains; c++) {
      const side = c % 2 ? 1 : -1, high = 0.35 + Math.floor(c / 2) * 0.27
      const from = new THREE.Vector3(side * (w / 2) * 1.02 * Math.sqrt(1 - (high * 2 - 1) ** 2 * 0.8), h * high, 0.1), to = new THREE.Vector3(side * (1.55 + Math.floor(c / 2) * 0.42), 0.05, 2.55 - Math.floor(c / 2) * 0.45)
      const curve = new THREE.QuadraticBezierCurve3(from, from.clone().lerp(to, 0.5).setY(from.y * 0.22), to)
      for (let i = 0; i < 44; i++) {
        const t = i / 43
        o.position.copy(curve.getPoint(t))
        o.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), curve.getTangent(t)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), i % 2 ? Math.PI / 2 : 0))
        o.scale.set(1.35, 0.85, 1)
        o.updateMatrix()
        links.setMatrixAt(c * 44 + i, o.matrix)
      }
    }
    links.instanceMatrix.needsUpdate = true
    drift.count = 6 + tier * 4
  }

  return {
    group, setTier,
    /** `open` runs from 0, a closed slit, to 1. */
    update(time: number, energy: number, open: number, camera: THREE.Camera) {
      body.scale.set(Math.max(0.02, open), Math.max(0.05, Math.sqrt(open)), Math.max(0.3, open))
      body.updateWorldMatrix(true, false)
      uniforms.uEye.value.copy(mesh.worldToLocal(camera.position.clone()))
      const r = seeded(5)
      for (let i = 0; i < drift.count; i++) { // rubble hanging in its pull
        const a = r() * 6.283 + time * (0.03 + r() * 0.05), far = 1.25 + r() * 0.75, s = 0.03 + r() * r() * 0.16
        o.position.set(Math.sin(a) * uniforms.uHalf.value.x * far, height / 2 + Math.cos(a) * uniforms.uHalf.value.y * far, (r() - 0.5) * 1.6)
        o.rotation.set(time * 0.2 + i, time * 0.13, i)
        o.scale.set(s, s * 1.5, s)
        o.updateMatrix()
        drift.setMatrixAt(i, o.matrix)
      }
      drift.instanceMatrix.needsUpdate = true
      glow.color.copy(u.uColor.value)
      glow.position.set(0, height * 0.5, 0.9)
      glow.intensity = (26 + tier * 5) * open * (1 + energy * 0.6) * (0.93 + 0.07 * Math.sin(time * 7) * Math.sin(time * 3.1))
    },
  }
}
