// Everything around the warrior: sky, ruined city, rain and fog, the rooftop he stands on.
import * as THREE from 'three'
import { createGate } from './gate'
import { paving } from './textures'

export const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return v;}`
const FOG = `vec3 mist(vec3 c,vec3 w,vec3 eye,vec3 tint){float d=length(w-eye);float f=1.-exp(-pow(d*.0105,1.6));float low=smoothstep(4.,-16.,w.y);return mix(c,tint,clamp(f+low*.55*smoothstep(4.,30.,d),0.,1.));}`

export interface Shared { uTime: { value: number }; uColor: { value: THREE.Color }; uDeep: { value: THREE.Color }; uEnergy: { value: number }; uGate: { value: THREE.Vector3 }; uMist: { value: THREE.Color }; uFlash: { value: number } }
export const sharedUniforms = (): Shared => ({
  uTime: { value: 0 }, uColor: { value: new THREE.Color('#5cc8ff') }, uDeep: { value: new THREE.Color('#2b4fd8') }, uEnergy: { value: 0 },
  uGate: { value: new THREE.Vector3() }, uMist: { value: new THREE.Color('#06080c') }, uFlash: { value: 0 },
})

function sky(u: Shared) {
  const m = new THREE.ShaderMaterial({
    uniforms: u as never, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform float uTime,uEnergy,uFlash;uniform vec3 uColor,uDeep,uMist,uGate;${NOISE}
void main(){vec3 n=normalize(d);float up=max(n.y,0.);
 vec2 p=n.xz/(n.y+.22);vec2 c0=normalize(uGate).xz/(normalize(uGate).y+.22);vec2 q=p-c0;float r=length(q);
 float a=atan(q.y,q.x)+2.2/(r+.55)-uTime*.03;vec2 s=vec2(cos(a),sin(a))*r;              // clouds wind around the gate
 float cl=fbm(s*1.7+fbm(s*2.6-uTime*.02)*1.3);float dense=smoothstep(.34,.8,cl);
 vec3 col=mix(uMist*1.25,vec3(.0025,.003,.005),smoothstep(0.,.55,up));
 float lit=exp(-r*1.5);col+=dense*(vec3(.011,.013,.018)+uColor*lit*lit*(.17+uEnergy*.4)+uDeep*lit*.16);
 col+=dense*uFlash*vec3(.32,.36,.44)*smoothstep(.45,.8,vn(s*1.3+7.));
 gl_FragColor=vec4(col,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
  })
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(190, 48, 32), m)
  mesh.frustumCulled = false
  mesh.renderOrder = -10
  return mesh
}

function city(u: Shared, count: number) {
  const g = new THREE.InstancedBufferGeometry()
  const box = new THREE.BoxGeometry(1, 1, 1, 5, 1, 5)
  box.translate(0, 0.5, 0)
  g.index = box.index
  g.attributes = { ...box.attributes }
  const at = new Float32Array(count * 4), size = new Float32Array(count * 4)
  let seed = 41
  const r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
  for (let i = 0; i < count; i++) {
    const ring = Math.pow(r(), 0.8), dist = 13 + ring * 95, a = r() * Math.PI * 2
    const tall = (5 + r() * r() * 26) * (0.55 + ring * 1.1), wide = 3 + r() * 5.5
    // leave a street open behind the gate
    const x = Math.sin(a) * dist, z = Math.cos(a) * dist
    const open = Math.abs(x) < 9 && z < 0 && z > -70 ? 0.3 : dist < 38 && z > -8 ? 0.22 : 1 // and keep low where the camera flies
    at.set([x, -24, z, r() * 6.28], i * 4)
    size.set([wide, 24 + (tall - 9) * open, 3 + r() * 5.5, (r() - 0.5) * (r() < 0.16 ? 0.5 : 0.05)], i * 4)
  }
  g.setAttribute('at', new THREE.InstancedBufferAttribute(at, 4))
  g.setAttribute('size', new THREE.InstancedBufferAttribute(size, 4))
  g.instanceCount = count
  const m = new THREE.ShaderMaterial({
    uniforms: u as never,
    vertexShader: `attribute vec4 at,size;varying vec3 w;varying vec3 l;flat varying float id;${NOISE}
void main(){vec3 p=position;id=h21(at.xz);p*=size.xyz;
 if(position.y>.5){float n=h21(floor(position.xz*5.+.5)+at.xz);p.y-=n*n*2.6*step(.45,id)+smoothstep(.1,.5,position.x*(id>.7?1.:-1.))*2.2*step(.6,id);}
 l=p;
 float t=size.w*(p.y/size.y);p.x+=t*p.y;float c=cos(at.w),s=sin(at.w);p.xz=mat2(c,-s,s,c)*p.xz;
 w=p+at.xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `varying vec3 w;varying vec3 l;flat varying float id;uniform vec3 uColor,uDeep,uMist,uGate;uniform float uEnergy,uTime,uFlash;${NOISE}${FOG}
void main(){vec3 n=normalize(cross(dFdx(w),dFdy(w)));vec3 to=uGate-w;float d=length(to);
 float lam=max(dot(n,to/d),0.);vec3 col=vec3(.0075,.0085,.011)*(.6+.6*vn(l.xy*.8+l.z));
 col+=uColor*lam*(1.+uEnergy)*10./(46.+d*d)*(.55+.6*vn(vec2(l.x+l.z,l.y)*1.6));
 col+=uDeep*.012*max(n.y,0.);col+=vec3(.3,.36,.5)*uFlash*.12*max(n.y+.3,0.);
 if(abs(n.y)<.4){vec2 g=vec2((l.x+l.z)*1.25,l.y*.82);vec2 c=floor(g),f=fract(g);float win=step(.24,f.x)*step(f.x,.76)*step(.22,f.y)*step(f.y,.8);
  float k=h21(c+id*91.);float on=step(.985,k)*step(.45,id)*smoothstep(110.,40.,distance(w,cameraPosition));col*=1.-win*.6;col*=1.-.25*step(.9,f.y);
  col+=win*on*vec3(.85,.5,.24)*(.22+.2*step(.12,fract(sin(uTime*.7+k*400.)*3.)));col+=win*uColor*.05*lam;}
 gl_FragColor=vec4(mist(col,w,cameraPosition,uMist+uColor*.05*exp(-d*.06)),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
  })
  const mesh = new THREE.Mesh(g, m)
  mesh.frustumCulled = false
  return mesh
}

/** A torn-off piece of rooftop with rubble, hanging high over the street. */
function rooftop() {
  const group = new THREE.Group(), radius = 2.9, n = 40
  const outline = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, r = radius * (0.86 + 0.16 * Math.abs(Math.sin(i * 2.7)) + (i % 7 === 0 ? -0.13 : 0)); return new THREE.Vector2(Math.sin(a) * r, Math.cos(a) * r) })
  const slab = new THREE.ExtrudeGeometry(new THREE.Shape(outline), { depth: 0.5, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.04, bevelSegments: 1 })
  slab.rotateX(Math.PI / 2)
  const map = paving(true), bump = paving(false)
  map.colorSpace = THREE.SRGBColorSpace
  for (const t of [map, bump]) t.repeat.setScalar(0.17)
  const top = new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 5, roughnessMap: bump, roughness: 0.62, metalness: 0.1, color: '#191a1f', envMapIntensity: 0.4 })
  const rock = new THREE.MeshStandardMaterial({ color: '#1b1d23', envMapIntensity: 0.4, roughness: 0.95, flatShading: true })
  const base = new THREE.Mesh(slab, [top, rock])
  base.position.y = -0.04
  base.receiveShadow = true
  group.add(base)
  const under = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 0.12, 3.4, 11, 5), rock), p = under.geometry.attributes.position
  for (let i = 0; i < p.count; i++) { const k = 1 + 0.16 * Math.sin(p.getY(i) * 3.1 + p.getX(i) * 4) ; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k) }
  under.position.y = -2.15
  group.add(under)
  let seed = 9
  const r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
  const rubble = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), rock, 90), o = new THREE.Object3D()
  for (let i = 0; i < 90; i++) {
    const a = r() * 6.28, q = 1.75 + r() * 1.0, s = 0.02 + r() * r() * 0.17
    o.position.set(Math.sin(a) * q, s * 0.4, Math.cos(a) * q)
    if (o.position.z > 1.2) o.position.y -= 0.02
    o.rotation.set(r() * 6, r() * 6, r() * 6)
    o.scale.set(s, s * (0.6 + r() * 0.5), s)
    o.updateMatrix()
    rubble.setMatrixAt(i, o.matrix)
  }
  rubble.castShadow = rubble.receiveShadow = true
  group.add(rubble)
  // Broken pillars with bent rebar behind him
  const iron = new THREE.MeshStandardMaterial({ color: '#5a4334', roughness: 0.8, metalness: 0.6 })
  for (const [x, z, h, t] of [[-1.95, -1.35, 1.15, 0.1], [2.0, -1.15, 0.7, -0.14], [1.25, -2.05, 1.65, 0.05]] as const) {
    const g = new THREE.BoxGeometry(0.34, h, 0.34, 3, 4, 3), q = g.attributes.position
    for (let i = 0; i < q.count; i++) if (q.getY(i) > h / 2 - 0.01) q.setY(i, q.getY(i) - (0.5 + 0.5 * Math.sin(q.getX(i) * 31 + q.getZ(i) * 17)) * h * 0.3)
    g.computeVertexNormals()
    const pillar = new THREE.Mesh(g, rock)
    pillar.position.set(x, h / 2 - 0.05, z)
    pillar.rotation.set(t, x, t)
    pillar.castShadow = pillar.receiveShadow = true
    for (const [bx, bz] of [[-0.1, -0.1], [0.1, 0.08], [0.02, -0.02]]) {
      const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(bx, h * 0.2, bz), new THREE.Vector3(bx * 1.2, h * 0.6, bz), new THREE.Vector3(bx * 3, h * 0.6 + 0.22, bz * 2.4)])
      pillar.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.011, 5), iron))
    }
    group.add(pillar)
  }
  return group
}

/** Thin cold rain. */
function rain(u: Shared, count: number) {
  const g = new THREE.BufferGeometry(), at = new Float32Array(count * 6), k = new Float32Array(count * 4)
  for (let i = 0; i < count; i++) {
    const p = [(Math.random() - 0.5) * 20, Math.random() * 12, (Math.random() - 0.62) * 15]
    at.set([...p, ...p], i * 6)
    const v = Math.random()
    k.set([v, 0, v, 1], i * 4)
  }
  g.setAttribute('position', new THREE.BufferAttribute(at, 3))
  g.setAttribute('k', new THREE.BufferAttribute(k, 2))
  const lines = new THREE.LineSegments(g, new THREE.ShaderMaterial({
    uniforms: u as never, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec2 k;varying float a;uniform float uTime;void main(){vec3 p=position;p.y=mod(p.y-uTime*(9.+k.x*5.),12.)-1.5+k.y*(.28+k.x*.25);p.x+=(p.y)*.09;a=k.y;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
    fragmentShader: 'varying float a;uniform vec3 uColor;uniform float uFlash;void main(){gl_FragColor=vec4(mix(vec3(.5,.55,.62),uColor,.35)*a*(.13+uFlash*.3),1.);}',
  }))
  lines.frustumCulled = false
  return lines
}

/** Fog that rolls out of the gate and over the roof. */
function creep(u: Shared) {
  const m = new THREE.ShaderMaterial({
    uniforms: u as never, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `varying vec3 w;uniform float uTime,uEnergy;uniform vec3 uColor,uDeep;${NOISE}
void main(){float f=fbm(w.xz*.8+vec2(sin(uTime*.1)*.4,-uTime*.22)+w.y*3.);float near=smoothstep(4.6,.6,length(w.xz-vec2(0.,-1.2)));
 float a=smoothstep(.34,.8,f)*near*(.57+uEnergy*.2);vec3 c=mix(vec3(.05,.055,.07),uColor*.42+uDeep*.3,smoothstep(1.5,-3.2,w.z));gl_FragColor=vec4(c,a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
  }), group = new THREE.Group()
  for (const y of [0.06, 0.3]) {
    const sheet = new THREE.Mesh(new THREE.CircleGeometry(4.8, 32).rotateX(-Math.PI / 2), m)
    sheet.position.set(0, y, -1.2)
    group.add(sheet)
  }
  return group
}

function embers(u: Shared, count: number) {
  const g = new THREE.BufferGeometry(), at = new Float32Array(count * 3), k = new Float32Array(count)
  for (let i = 0; i < count; i++) { at.set([(Math.random() - 0.5) * 22, Math.random() * 14, (Math.random() - 0.6) * 18], i * 3); k[i] = Math.random() }
  g.setAttribute('position', new THREE.BufferAttribute(at, 3))
  g.setAttribute('k', new THREE.BufferAttribute(k, 1))
  const m = new THREE.ShaderMaterial({
    uniforms: u as never, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float k;varying float a;uniform float uTime,uEnergy;void main(){vec3 p=position;p.y=mod(p.y+uTime*(.18+k*.5)+14.,14.)-3.;p.x+=sin(uTime*.5+k*40.)*.7;p.z+=cos(uTime*.37+k*70.)*.5;
 a=(.35+.65*abs(sin(uTime*(1.+k*2.)+k*90.)))*smoothstep(11.,6.,p.y);vec4 v=viewMatrix*vec4(p,1.);gl_PointSize=(1.2+k*2.6)*22./-v.z;gl_Position=projectionMatrix*v;}`,
    fragmentShader: 'varying float a;uniform vec3 uColor;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(mix(uColor,vec3(1.),.35)*a*smoothstep(.5,.0,d),1.);}',
  })
  const p = new THREE.Points(g, m)
  p.frustumCulled = false
  return p
}

export function createWorld(small: boolean) {
  const u = sharedUniforms(), group = new THREE.Group(), far = new THREE.Scene(), gate = createGate(u)
  far.add(sky(u), city(u, small ? 260 : 460)) // drawn apart, smaller and less often
  group.add(gate.group, rooftop(), creep(u), embers(u, small ? 40 : 90), rain(u, small ? 170 : 460))
  const color = new THREE.Color(), deep = new THREE.Color()
  let nextBolt = 5
  return {
    group, far, u,
    setGate(tier: number, light: string, shade: string) { gate.setTier(tier); color.set(light); deep.set(shade) },
    /** `at` and `scale` place the gate; the layout decides them. */
    update(dt: number, time: number, energy: number, at: THREE.Vector3, scale: number, open: number, camera: THREE.Camera) {
      const k = 1 - Math.exp(-dt * 2.5)
      u.uColor.value.lerp(color, k)
      u.uDeep.value.lerp(deep, k)
      u.uMist.value.set('#07090e').lerp(u.uDeep.value, 0.07)
      u.uTime.value = time
      u.uEnergy.value = energy
      nextBolt -= dt
      if (nextBolt < 0) { u.uFlash.value = 1; nextBolt = 8 + Math.random() * 14 }
      u.uFlash.value *= Math.exp(-dt * (Math.random() < 0.3 ? 1 : 7))
      gate.group.position.copy(at)
      gate.group.scale.setScalar(scale)
      u.uGate.value.set(at.x, at.y + 2.6 * scale, at.z)
      gate.update(time, energy, open, camera)
    },
  }
}
