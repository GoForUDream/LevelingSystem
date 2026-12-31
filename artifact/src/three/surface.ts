// What the armour is made of. Colour, wear, rust and soot are worked out per pixel from the sculpt's own
// occlusion and edges plus a grime pattern, so no two plates look alike and nothing looks moulded.
import * as THREE from 'three'
import { EMBER } from '@/constants/legion'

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

/** Shared clock, so that everything that glows breathes together. */
export const fire = { value: 0 }

const LOOKS: Record<string, Look> = {
  // The hero
  'h-armour': { coat: '#191a1f', bare: '#8b929c', wear: 0.72, rust: 0, relief: 0.22, metal: [0.75, 1], rough: [0.5, 0.3] },
  'h-suit': { coat: '#131317', bare: '#26262c', wear: 0.3, rust: 0, relief: 0.7, metal: [0, 0], rough: [0.78, 0.7] },
  'h-cloth': { coat: '#1d1e25', bare: '#3a3c46', wear: 0.35, rust: 0, relief: 0.45, metal: [0, 0], rough: [0.95, 0.9] },
  'h-rags': { coat: '#4b4a4c', bare: '#77757a', wear: 0.4, rust: 0.12, relief: 0.5, metal: [0, 0], rough: [0.97, 0.92] },
  'h-hide': { coat: '#1f1a18', bare: '#54463c', wear: 0.55, rust: 0, relief: 0.9, metal: [0, 0], rough: [0.62, 0.5] },
  'h-bone': { coat: '#b9b2a4', bare: '#e6e1d6', wear: 0.5, rust: 0.05, relief: 0.6, metal: [0, 0], rough: [0.55, 0.42] },
  'h-steel': { coat: '#7c828b', bare: '#d5dae0', wear: 0.9, rust: 0.08, relief: 0.2, metal: [1, 1], rough: [0.34, 0.2] },
  skin: { coat: '#c69a7d', bare: '#c69a7d', wear: 0, rust: 0, relief: 0.18, metal: [0, 0], rough: [0.6, 0.6] },
  hair: { coat: '#121115', bare: '#25232a', wear: 0.3, rust: 0, relief: 0.2, metal: [0, 0], rough: [0.66, 0.58] },
  'hair-ash': { coat: '#8f9099', bare: '#d9dbe2', wear: 0.5, rust: 0, relief: 0.3, metal: [0, 0], rough: [0.68, 0.6] },
}
/** The light in everything the hero commands. */
export const spirit = { value: new THREE.Color(EMBER) }
const NOISE3 = 'float h(vec3 q){return fract(sin(dot(q,vec3(12.99,78.23,37.72)))*43758.5);}float n(vec3 q){vec3 i=floor(q),k=fract(q);k=k*k*(3.-2.*k);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),k.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),k.x),k.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),k.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),k.x),k.y),k.z);}'
/** A body made of darkness: only its outline catches the light, and it frays into smoke towards the ground. */
function shade(lit: boolean) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: fire, uColor: spirit }, side: THREE.DoubleSide,
    vertexShader: 'attribute vec4 aux;varying vec3 w,nn,e;varying float ao;\n#include <skinning_pars_vertex>\nvoid main(){vec3 transformed=position,objectNormal=normal;\n#include <skinbase_vertex>\n#include <skinnormal_vertex>\n#include <skinning_vertex>\nvec4 p=modelMatrix*vec4(transformed,1.);w=p.xyz;nn=normalize(mat3(modelMatrix)*objectNormal);e=cameraPosition-p.xyz;ao=aux.x;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `varying vec3 w,nn,e;varying float ao;uniform float uTime;uniform vec3 uColor;${NOISE3}
void main(){float f=n(w*vec3(7.,4.,7.)-vec3(0.,uTime*.9,0.));if(w.y<.8)f=f*.6+n(w*17.-vec3(0.,uTime*1.7,0.))*.4;float gone=f-smoothstep(-.1,.75,w.y)*1.1;if(gone>.12)discard;
 ${lit ? 'gl_FragColor=vec4(mix(uColor,vec3(1.),.16)*2.6,1.);' : `float r=pow(clamp(1.-abs(dot(normalize(nn),normalize(e))),0.,1.),4.2);float burn=smoothstep(-.12,.12,gone);
 vec3 c=vec3(.0035,.004,.006)+uColor*(r*(.45+.9*f)*(.3+.7*ao)+burn*.75);gl_FragColor=vec4(c,1.);`}
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
  })
}
const made = new Map<string, THREE.Material>()
export function surface(name: string): THREE.Material {
  if (!made.has(name)) made.set(name, name === 'spirit' ? new THREE.ShaderMaterial({ uniforms: { uTime: fire, uColor: spirit }, vertexShader: 'varying float y;void main(){y=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float y;uniform float uTime;uniform vec3 uColor;void main(){float k=.75+.35*sin(y*26.-uTime*4.);gl_FragColor=vec4(mix(uColor,vec3(1.),.2)*1.7*k,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }) : name === 'shade' ? shade(false) : name === 'shade-eye' ? shade(true) : forged(LOOKS[name]))
  return made.get(name)!
}
