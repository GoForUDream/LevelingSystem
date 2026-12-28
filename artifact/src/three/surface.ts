// What the armour is made of. Colour, wear, rust and soot are worked out per pixel from the sculpt's own
// occlusion and edges plus a grime pattern, so no two plates look alike and nothing looks moulded.
import * as THREE from 'three'

/** A tiling pattern: r = blotches, g = scratches and chips, b = fine height. */
function grime() {
  const S = 512, data = new Uint8Array(S * S * 4)
  let seed = 3
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
  const layer = (cells: number) => {
    const g = Float32Array.from({ length: cells * cells }, rnd)
    return (x: number, y: number) => {
      const u = (x / S) * cells, v = (y / S) * cells, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b), at = (m: number, n: number) => g[((n + cells) % cells) * cells + ((m + cells) % cells)]
      return (at(i, j) * (1 - p) + at(i + 1, j) * p) * (1 - q) + (at(i, j + 1) * (1 - p) + at(i + 1, j + 1) * p) * q
    }
  }
  const big = [4, 9, 19, 41, 90].map(layer), fine = [64, 128, 256].map(layer), scratch = new Float32Array(S * S)
  for (let n = 0; n < 520; n++) {
    let x = rnd() * S, y = rnd() * S
    const a = rnd() * 6.283, bend = (rnd() - 0.5) * 0.02, l = 8 + rnd() ** 3 * 150, w = 0.25 + rnd() * 0.75
    for (let k = 0, t = a; k < l; k++, t += bend) { x += Math.cos(t); y += Math.sin(t); const i = ((Math.floor(y) % S) + S) % S * S + (((Math.floor(x) % S) + S) % S); scratch[i] = Math.max(scratch[i], w * Math.sin((k / l) * Math.PI)) }
  }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let r = 0, amp = 0.5
    for (const f of big) { r += f(x, y) * amp; amp *= 0.55 }
    const h = fine[0](x, y) * 0.5 + fine[1](x, y) * 0.3 + fine[2](x, y) * 0.2, s = scratch[y * S + x], i = (y * S + x) * 4
    data[i] = Math.min(255, Math.max(0, (r / 1.05 - 0.5) * 1.9 + 0.5) * 255)
    data[i + 1] = Math.min(255, Math.max(s, (h - 0.5) * 1.6 + 0.35) * 255)
    data[i + 2] = Math.min(255, Math.max(0, h - s * 0.45) * 255)
    data[i + 3] = 255
  }
  const t = new THREE.DataTexture(data, S, S)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 4
  t.needsUpdate = true
  return t
}

interface Look {
  /** Top coat, and what shows where it has worn off. */
  coat: string; bare: string
  /** How easily edges wear through (0..1), how much rust, how deep the texture. */
  wear: number; rust: number; relief: number
  metal: [number, number]; rough: [number, number]
}
let shared: THREE.DataTexture | null = null

export function forged(look: Look) {
  const m = new THREE.MeshStandardMaterial({ metalness: 1, roughness: 1 })
  const c = (hex: string) => new THREE.Color(hex)
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      uGrime: { value: (shared ??= grime()) }, uCoat: { value: c(look.coat) }, uBare: { value: c(look.bare) },
      uWear: { value: new THREE.Vector3(look.wear, look.rust, look.relief) }, uMetal: { value: new THREE.Vector2(...look.metal) }, uRough: { value: new THREE.Vector2(...look.rough) },
    })
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aux;varying vec2 vAux;varying vec3 vAt;varying vec3 vFace;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAux=vec2(aux.x,aux.y*2.-1.);vAt=position*1.6;vFace=normal;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D uGrime;uniform vec3 uCoat,uBare,uWear;uniform vec2 uMetal,uRough;varying vec2 vAux;varying vec3 vAt;varying vec3 vFace;
vec3 tri(vec3 p,vec3 w){return texture2D(uGrime,p.zy).rgb*w.x+texture2D(uGrime,p.xz).rgb*w.y+texture2D(uGrime,p.xy).rgb*w.z;}`)
      .replace('#include <color_fragment>', `
 vec3 w=pow(abs(normalize(vFace)),vec3(5.));w/=w.x+w.y+w.z;
 vec3 g1=tri(vAt*1.7+.31,w),g2=tri(vAt*5.3,w);
 float near=1.-smoothstep(.0035,.013,length(fwidth(vAt)));                         // fine marks fade out before they shimmer
 g2=mix(vec3(.5,.35,.5),g2,.25+.75*near);
 float ao=vAux.x,edge=max(vAux.y,0.),pit=max(-vAux.y,0.);
 float worn=clamp(smoothstep(.6,.84,edge*uWear.x*1.4+g2.g*.3+(g1.r-.5)*.5)+smoothstep(.72,1.,g2.g)*uWear.x*.4*near,0.,1.);
 float rust=smoothstep(.52,.86,g1.r*.75+(1.-ao)*.45+pit*.35+(g2.r-.5)*.4)*uWear.y*(1.-worn*.75);
 float soot=clamp(pit*.8+(1.-ao)*.75+(g2.r-.55)*.35,0.,1.);
 vec3 coat=uCoat*(.62+.8*g1.r)*(.85+.3*g2.b);
 vec3 bare=uBare*(.55+.6*g2.r+.25*g2.b);
 diffuseColor.rgb=mix(coat,bare,worn);
 diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.05,.018,.008),vec3(.21,.075,.024),g2.r),rust);
 diffuseColor.rgb*=1.-soot*.72;
 float relief=(g2.b*.6+g1.b*.4-worn*.22+rust*.25*g2.r)*uWear.z*(.15+.85*near);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(mix(uRough.x+(g1.r-.5)*.34+(g2.g-.4)*.16,uRough.y+(g2.r-.5)*.3,worn)+rust*.4+soot*.28,.14,1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mix(uMetal.x,uMetal.y,worn)*(1.-rust*.85)*(1.-soot*.4);')
      .replace('#include <normal_fragment_maps>', `
 {vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);vec3 r1=cross(dy,normal),r2=cross(normal,dx);float det=dot(dx,r1)*faceDirection;
 vec3 grad=sign(det)*(dFdx(relief)*r1+dFdy(relief)*r2);normal=normalize(abs(det)*normal-grad*.0045);}`)
      .replace('#include <aomap_fragment>', `
 {float a=ao*ao*(1.-pit*.35);reflectedLight.indirectDiffuse*=a;reflectedLight.indirectSpecular*=a*clamp(ao*1.3-.1,0.,1.);float d=mix(.28,1.,smoothstep(.12,.72,ao));reflectedLight.directDiffuse*=d;reflectedLight.directSpecular*=d*d;}`)
  }
  m.customProgramCacheKey = () => 'forged'
  return m
}

/** Embers behind bars and glass. Shared clock, so all fires breathe together. */
export const fire = { value: 0 }
function ember() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: fire },
    vertexShader: 'varying vec3 p;varying float f;void main(){p=position*1.6;vec4 v=modelViewMatrix*vec4(position,1.);f=abs(dot(normalize(normalMatrix*normal),normalize(-v.xyz)));gl_Position=projectionMatrix*v;}',
    fragmentShader: `varying vec3 p;varying float f;uniform float uTime;
float h(vec3 q){return fract(sin(dot(q,vec3(12.99,78.23,37.72)))*43758.5);}float n(vec3 q){vec3 i=floor(q),k=fract(q);k=k*k*(3.-2.*k);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),k.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),k.x),k.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),k.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),k.x),k.y),k.z);}
void main(){float a=n(p*55.-vec3(0.,uTime*1.6,0.))*.6+n(p*130.-vec3(0.,uTime*2.7,0.))*.4;float b=.82+.18*sin(uTime*2.3)*sin(uTime*1.1+2.);
 gl_FragColor=vec4(mix(vec3(.55,.035,.004),vec3(2.6,.62,.09),smoothstep(.25,.75,a))*b*(.55+.6*f),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
  })
}

const LOOKS: Record<string, Look> = {
  // Three qualities of plate: scrap, field iron, blackened war plate.
  scrap: { coat: '#4a443d', bare: '#8d877d', wear: 0.8, rust: 1, relief: 1.1, metal: [0.6, 1], rough: [0.8, 0.5] },
  iron: { coat: '#3d4147', bare: '#9aa0a6', wear: 0.85, rust: 0.62, relief: 0.8, metal: [0.72, 1], rough: [0.68, 0.4] },
  black: { coat: '#2b2d33', bare: '#a9aeb4', wear: 0.92, rust: 0.34, relief: 0.6, metal: [0.8, 1], rough: [0.58, 0.34] },
  suit: { coat: '#141416', bare: '#2b2b2e', wear: 0.35, rust: 0, relief: 1.2, metal: [0.1, 0.2], rough: [0.68, 0.5] },
  trim: { coat: '#6b4c22', bare: '#c79a55', wear: 0.8, rust: 0.4, relief: 0.8, metal: [0.95, 1], rough: [0.5, 0.26] },
  steel: { coat: '#565a5f', bare: '#c3c8cd', wear: 1, rust: 0.45, relief: 0.4, metal: [0.95, 1], rough: [0.42, 0.22] },
  cloth: { coat: '#3a1613', bare: '#5b3a30', wear: 0.5, rust: 0.25, relief: 1.3, metal: [0, 0], rough: [0.95, 0.9] },
  hide: { coat: '#2f2118', bare: '#7a5a3e', wear: 0.7, rust: 0, relief: 1.8, metal: [0, 0], rough: [0.7, 0.55] },
  bone: { coat: '#9c8a68', bare: '#cbbd9b', wear: 0.5, rust: 0.15, relief: 1.2, metal: [0, 0], rough: [0.65, 0.5] },
}
const made = new Map<string, THREE.Material>()
export function surface(name: string): THREE.Material {
  if (!made.has(name)) made.set(name, name === 'glow' ? ember() : forged(LOOKS[name]))
  return made.get(name)!
}
