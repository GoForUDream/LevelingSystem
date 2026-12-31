// Thins the baked meshes, keeping shape, shading and wear.
//   node sculpt/pack.mjs hunter  -> src/three/hunter.bin  (the hero, from hunter.c)
//   node sculpt/pack.mjs shade   -> src/three/shade.bin   (the armour worn by the darkness, from sculpt.c; only outlines show, so it is thinned hard)
import fs from 'node:fs'
import { MeshoptSimplifier as S } from 'meshoptimizer'
await S.ready
const src = process.argv[2] ?? 'hunter', dir = '/tmp/bake-hunter/', ARMOUR = '/tmp/bake/', NAMES = ['armour', 'suit', 'trim', 'glow', 'steel', 'cloth', 'hide', 'bone', 'skin', 'hair'], err = Number(process.argv[3] ?? (src === 'shade' ? 0.0042 : 0.0007))
/** Pieces worn by the pikemen, wardens and the reaper: see SUITS in gear.ts. */
const WORN = [2, 3, 4, 12, 13, 22, 23, 24, 32, 33, 34, 41, 52, 53, 61, 72, 73, 82, 83, 92, 93, 101, 102, 112, 122]
const list = (from, keep) => fs.readdirSync(from).filter((f) => f.endsWith('.bin') && keep(parseInt(f))).map((f) => from + f)
const files = src === 'shade' ? [...list(ARMOUR, (id) => WORN.includes(id)), ...list(dir, (id) => id >= 130)] : list(dir, (id) => id < 130 && id !== 61)
const base = (f) => f.split('/').pop()
const parts = [], blobs = []
let offset = 0, tris = 0
const push = (a) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), at = offset; blobs.push(b); offset += b.length; const pad = (4 - (offset % 4)) % 4; if (pad) { blobs.push(Buffer.alloc(pad)); offset += pad } return at }
for (const path of files.sort((a, b) => parseInt(base(a)) - parseInt(base(b)) || base(a).localeCompare(base(b)))) {
  const [, id, name] = /^(\d+)_(\w+)\.bin$/.exec(base(path)), raw = fs.readFileSync(path), buf = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length), [n, t] = new Uint32Array(buf, 0, 2)
  const pos = new Float32Array(buf, 8, n * 3), nor = new Float32Array(buf, 8 + n * 12, n * 3), aux = new Float32Array(buf, 8 + n * 24, n * 2), idx = new Uint32Array(buf, 8 + n * 32, t * 3)
  const attr = new Float32Array(n * 5)
  for (let i = 0; i < n; i++) attr.set([nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2], aux[i * 2], aux[i * 2 + 1]], i * 5)
  const soft = name === 'suit' || name === 'cloth' || name === 'hide' ? 1.7 : 1
  const [out] = S.simplifyWithAttributes(idx, pos, 3, attr, 5, [0.0035, 0.0035, 0.0035, 0.004, 0.0022].map((w) => w * (src === 'shade' ? 0.9 : 0.55)), null, 0, err * soft, ['ErrorAbsolute', 'Prune'])
  if (!out.length) continue
  const map = new Map(), index = new Uint32Array(out.length)
  out.forEach((v, i) => { if (!map.has(v)) map.set(v, map.size); index[i] = map.get(v) })
  const count = map.size, P = new Int16Array(count * 4), N = new Int8Array(count * 4), A = new Uint8Array(count * 4), scale = 32767 / 1.6
  for (const [from, to] of map) {
    for (let k = 0; k < 3; k++) { P[to * 4 + k] = Math.round(pos[from * 3 + k] * scale); N[to * 4 + k] = Math.round(Math.max(-1, Math.min(1, nor[from * 3 + k])) * 127) }
    A[to * 4] = Math.round(aux[from * 2] * 255); A[to * 4 + 1] = Math.round((aux[from * 2 + 1] * 0.5 + 0.5) * 255)
  }
  tris += index.length / 3
  parts.push({ id: +id, m: NAMES.indexOf(name), n: count, i: index.length, p: push(P), r: push(N), a: push(A), x: push(count < 65536 ? Uint16Array.from(index) : index), wide: count >= 65536 || undefined })
}
const head = Buffer.from(JSON.stringify(parts)), pad = Buffer.alloc((4 - ((head.length + 4) % 4)) % 4, 32), size = Buffer.alloc(4)
size.writeUInt32LE(head.length + pad.length)

fs.writeFileSync(`src/three/${src}.bin`, Buffer.concat([size, head, pad, ...blobs]))
const by = {}
for (const q of parts) by[q.id] = (by[q.id] ?? 0) + q.i / 3
console.log('triangles', tris, 'KB', (offset / 1024) | 0, JSON.stringify(by))
