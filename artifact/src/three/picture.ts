// From the lit scene to the screen, as cheaply as it can be done: a glow built from small copies of the picture,
// one pass for tone and colour, one that smooths edges. It replaces 4x multisampling on large float buffers.
import * as THREE from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

const LEVELS = 5
const VERTEX = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}'
const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, extra: Partial<THREE.ShaderMaterialParameters> = {}) =>
  new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra }))
/** Bright colours in 32 bits a pixel, half of what half floats take. */
export const lightBuffer = (depthBuffer: boolean) => new THREE.WebGLRenderTarget(4, 4, { format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type, depthBuffer })

export class Picture {
  readonly scene = lightBuffer(true)
  private small = Array.from({ length: LEVELS }, () => lightBuffer(false))
  private flat = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false })
  private px = new THREE.Vector2()
  glow = true
  strength = 0.3

  private down = pass(`varying vec2 v;uniform sampler2D t;uniform vec2 px;uniform float cut;
void main(){vec3 c=texture2D(t,v).rgb*4.+texture2D(t,v+px).rgb+texture2D(t,v-px).rgb+texture2D(t,v+vec2(px.x,-px.y)).rgb+texture2D(t,v+vec2(-px.x,px.y)).rgb;c*=.125;
 if(cut>0.){c=min(c,vec3(24.));c*=smoothstep(cut,cut+.25,dot(c,vec3(.2126,.7152,.0722)));}gl_FragColor=vec4(c,1.);}`, { t: { value: null }, px: { value: this.px }, cut: { value: 0 } })
  private up = pass(`varying vec2 v;uniform sampler2D t;uniform vec2 px;
void main(){vec3 c=texture2D(t,v+vec2(-px.x*2.,0.)).rgb+texture2D(t,v+vec2(px.x*2.,0.)).rgb+texture2D(t,v+vec2(0.,px.y*2.)).rgb+texture2D(t,v-vec2(0.,px.y*2.)).rgb;
 c+=2.*(texture2D(t,v+px).rgb+texture2D(t,v-px).rgb+texture2D(t,v+vec2(px.x,-px.y)).rgb+texture2D(t,v+vec2(-px.x,px.y)).rgb);gl_FragColor=vec4(c/12.,1.);}`, { t: { value: null }, px: { value: this.px } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor })
  private grade = pass(`varying vec2 v;uniform sampler2D t,g;uniform float glow;
#include <tonemapping_pars_fragment>
void main(){vec3 c=texture2D(t,v).rgb+texture2D(g,v).rgb*glow;c=ACESFilmicToneMapping(c);c=mix(pow(c,vec3(.41666))*1.055-.055,c*12.92,vec3(lessThanEqual(c,vec3(.0031308))));gl_FragColor=vec4(c,dot(c,vec3(.299,.587,.114)));}`, { t: { value: null }, g: { value: null }, glow: { value: 0 }, toneMappingExposure: { value: 1 } })
  // Edge smoothing after FXAA's idea: find the direction of an edge from brightness, blur along it only.
  private smooth = pass(`varying vec2 v;uniform sampler2D t;uniform vec2 px;
void main(){vec4 m=texture2D(t,v);float a=texture2D(t,v+vec2(-px.x,-px.y)).a,b=texture2D(t,v+vec2(px.x,-px.y)).a,c=texture2D(t,v+vec2(-px.x,px.y)).a,d=texture2D(t,v+px).a;
 float lo=min(m.a,min(min(a,b),min(c,d))),hi=max(m.a,max(max(a,b),max(c,d)));
 if(hi-lo<max(.03,hi*.1)){gl_FragColor=vec4(m.rgb,1.);return;}
 vec2 e=vec2(-((a+b)-(c+d)),(a+c)-(b+d));float r=max((a+b+c+d)*.03125,.0078);e=clamp(e/(min(abs(e.x),abs(e.y))+r),-8.,8.)*px;
 vec4 n=.5*(texture2D(t,v+e*(1./3.-.5))+texture2D(t,v+e*(2./3.-.5)));vec4 w=n*.5+.25*(texture2D(t,v-e*.5)+texture2D(t,v+e*.5));
 gl_FragColor=vec4(w.a<lo||w.a>hi?n.rgb:w.rgb,1.);}`, { t: { value: null }, px: { value: this.px } })

  setSize(w: number, h: number) {
    this.scene.setSize(w, h)
    this.flat.setSize(w, h)
    this.small.forEach((s, i) => s.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))))
  }

  private draw(renderer: THREE.WebGLRenderer, p: FullScreenQuad, from: THREE.WebGLRenderTarget, to: THREE.WebGLRenderTarget | null) {
    const u = (p.material as THREE.ShaderMaterial).uniforms
    u.t.value = from.texture
    this.px.set(1 / from.width, 1 / from.height)
    renderer.setRenderTarget(to)
    p.render(renderer)
  }

  /** Call once the scene has been drawn into `scene`. */
  present(renderer: THREE.WebGLRenderer) {
    const { small } = this, keep = renderer.autoClear, u = (this.grade.material as THREE.ShaderMaterial).uniforms
    renderer.autoClear = false
    if (this.glow) {
      const cut = (this.down.material as THREE.ShaderMaterial).uniforms.cut
      small.forEach((s, i) => { cut.value = i ? 0 : 0.9; this.draw(renderer, this.down, i ? small[i - 1] : this.scene, s) })
      for (let i = LEVELS - 1; i > 0; i--) this.draw(renderer, this.up, small[i], small[i - 1])
    }
    u.g.value = small[0].texture
    u.glow.value = this.glow ? this.strength : 0
    u.toneMappingExposure.value = renderer.toneMappingExposure
    this.draw(renderer, this.grade, this.scene, this.flat)
    this.draw(renderer, this.smooth, this.flat, null)
    renderer.autoClear = keep
  }

  dispose() {
    for (const t of [this.scene, this.flat, ...this.small]) t.dispose()
    for (const p of [this.down, this.up, this.grade, this.smooth]) { (p.material as THREE.Material).dispose(); p.dispose() }
  }
}
