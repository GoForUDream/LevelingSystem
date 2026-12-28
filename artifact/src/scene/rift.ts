// The soft part of the backdrop (sky, cloud, rift, fog), drawn by the GPU at reduced size.
const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'
const FRAG = `precision highp float;
uniform vec2 R,M,P;uniform float T,E;uniform vec3 A,B;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return v;}
void main(){
  vec2 uv=gl_FragCoord.xy/R;float asp=R.x/R.y;
  vec2 q=vec2((uv.x-P.x)*min(asp,1.6),uv.y-P.y)+M*.012;
  float dist=length(q*vec2(1.,.62));
  vec3 col=mix(vec3(.026,.03,.04),vec3(.005,.006,.009),smoothstep(0.,.9,uv.y));

  vec2 c=vec2(uv.x*asp*1.5+T*.01,uv.y*2.8);
  float cloud=fbm(c+1.4*fbm(c*1.3-T*.012));
  float glow=exp(-dist*3.1)*(1.+E);
  float star=step(.9975,h(floor(gl_FragCoord.xy/1.5)))*smoothstep(.45,.95,uv.y)*(1.-smoothstep(.35,.6,cloud));
  col+=star*.08;
  col+=smoothstep(.32,.85,cloud)*(A*glow*glow*.3+B*glow*.3+vec3(.016,.018,.024));
  col+=B*glow*.3;

  float ang=atan(q.x,q.y+.001);
  float ray=pow(n(vec2(ang*7.,T*.16)),3.)*exp(-dist*2.4);
  col+=A*ray*(.12+E*.8);

  // The gate: an upright oval of turning smoke with a frayed, burning rim
  vec2 g=q/vec2(.115,.29);float r=length(g);
  float d=r+(fbm(g*3.2+vec2(T*.13,-T*.3))-.5)*.34;
  float inside=smoothstep(1.,.95,d);
  float w=2.7*log(r+.16)+T*.32;vec2 s=mat2(cos(w),-sin(w),sin(w),cos(w))*g;
  float flow=fbm(s*vec2(2.1,3.4)+fbm(s*3.1-T*.12)*.9);
  vec3 core=(B*smoothstep(.3,.7,flow)*.9+A*pow(smoothstep(.46,.86,flow),2.)*1.3)*smoothstep(.08,.7,r)+A*smoothstep(.62,1.,d)*.3;
  col=mix(col,core,inside);
  col+=mix(A,vec3(1.),.45)*exp(-abs(d-.985)*26.)*(1.1+E);
  col+=A*exp(-max(d-1.,0.)*2.4)*(.16+E*.3)*(1.-inside);

  float fog=fbm(vec2(uv.x*asp*2.2-T*.035,uv.y*5.+T*.01));
  col+=fog*smoothstep(.5,0.,uv.y)*(A*(.02+glow*.22)+vec3(.03,.033,.04));
  col=col/(1.+.32*col);
  col+=(h(gl_FragCoord.xy+T)-.5)/140.;
  gl_FragColor=vec4(col,1.);
}`

export interface RiftFrame { time: number; energy: number; mouse: [number, number]; at: [number, number]; a: number[]; b: number[] }

/** Returns a draw function, or null where WebGL is not available. */
export function createRift(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' })
  if (!gl) return null
  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    return shader
  }
  const program = gl.createProgram()!
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VERT))
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAG))
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(program)); return null }
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.bindAttribLocation(program, 0, 'a')
  gl.vertexAttribPointer(gl.getAttribLocation(program, 'a'), 2, gl.FLOAT, false, 0, 0)
  const u = Object.fromEntries(['R', 'M', 'P', 'T', 'E', 'A', 'B'].map((k) => [k, gl.getUniformLocation(program, k)]))
  return (f: RiftFrame) => {
    if (gl.isContextLost()) return
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.uniform2f(u.R, canvas.width, canvas.height)
    gl.uniform2f(u.M, ...f.mouse)
    gl.uniform2f(u.P, ...f.at)
    gl.uniform1f(u.T, f.time)
    gl.uniform1f(u.E, f.energy)
    gl.uniform3fv(u.A, f.a)
    gl.uniform3fv(u.B, f.b)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
}
