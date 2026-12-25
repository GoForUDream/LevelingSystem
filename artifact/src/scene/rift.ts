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
  vec3 col=mix(vec3(.035,.055,.11),vec3(.008,.014,.034),smoothstep(0.,.9,uv.y));

  vec2 c=vec2(uv.x*asp*1.5+T*.01,uv.y*2.8);
  float cloud=fbm(c+1.4*fbm(c*1.3-T*.012));
  float glow=exp(-dist*3.1)*(1.+E);
  float star=step(.9975,h(floor(gl_FragCoord.xy/1.5)))*smoothstep(.45,.95,uv.y)*(1.-smoothstep(.35,.6,cloud));
  col+=star*(.35+.35*sin(T*1.5+uv.x*90.));
  col+=smoothstep(.32,.85,cloud)*(A*glow*1.15+B*.075);
  col+=mix(B,A,.4)*glow*.42;

  float ang=atan(q.x,q.y+.001);
  float ray=pow(n(vec2(ang*7.,T*.16)),3.)*exp(-dist*2.4);
  col+=A*ray*(.5+E*1.2);

  // A tall crystal-shaped tear with a frayed, burning edge
  float fray=fbm(q*9.+vec2(0.,-T*.35));
  float d=abs(q.x)/.105+abs(q.y)/.29+(fray-.5)*.55;
  float inside=smoothstep(1.03,.93,d);
  vec2 s=q*vec2(9.,4.5);
  s+=1.7*vec2(fbm(s+T*.22),fbm(s-T*.19+7.3));
  float flow=fbm(s+vec2(0.,T*.4));
  vec3 core=mix(B*.22,A*1.05,smoothstep(.34,.78,flow))*(.28+.85*smoothstep(0.,.95,d));
  core+=vec3(1.)*pow(smoothstep(.6,.86,flow),3.)*.8;
  col=mix(col,core,inside);
  col+=mix(A,vec3(1.),.55)*exp(-abs(d-1.)*10.)*(1.25+E*1.6);
  col+=A*exp(-max(d-1.,0.)*1.9)*(.34+E*.5);

  float fog=fbm(vec2(uv.x*asp*2.2-T*.035,uv.y*5.+T*.01));
  col+=fog*smoothstep(.5,0.,uv.y)*(A*(.1+glow*.5)+B*.09);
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
