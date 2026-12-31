"""Turns sculpt.c into meshes: python3 bake.py [cell size in mm] [ids...], then node pack.mjs."""
import ctypes, os, subprocess, sys, numpy as np
from skimage.measure import marching_cubes
here = os.path.dirname(os.path.abspath(__file__)); os.chdir(here)
SRC = os.environ.get('SRC', 'sculpt'); OUT = '/tmp/bake/' if SRC == 'sculpt' else f'/tmp/bake-{SRC}/'
subprocess.check_call('gcc -O3 -march=native -ffast-math -fopenmp -shared -fPIC ' + SRC + '.c -o /tmp/sculpt.so -lm', shell=True)
lib = ctypes.CDLL('/tmp/sculpt.so'); F = ctypes.POINTER(ctypes.c_float); f = lambda a: a.ctypes.data_as(F)
lib.field.argtypes = [ctypes.c_int, ctypes.c_int, F, ctypes.c_float, ctypes.c_int, ctypes.c_int, ctypes.c_int, F]; lib.finish.argtypes = [ctypes.c_int] * 3 + [F] * 3
NAMES = ['armour', 'suit', 'trim', 'glow', 'steel', 'cloth', 'hide', 'bone', 'skin', 'hair']
BOX = {0: (-.33, -.22, -.24, .33, .56, .24), 1: (-.27, -.42, -.24, .27, .18, .26), 2: (-.24, -.16, -.24, .24, .42, .2), 3: (-.32, -.22, -.26, .19, .45, .26), 4: (-.1, -.35, -.1, .1, .09, .1), 5: (-.11, -.29, -.1, .1, .09, .15), 6: (-.08, -.08, -.1, .08, .09, .09), 7: (-.13, -.5, -.12, .13, .11, .13), 8: (-.14, -.5, -.17, .14, .13, .2), 9: (-.1, -.11, -.13, .1, .07, .22), 10: (-.24, .02, -.44, .24, .7, -.09), 11: (-.24, -.5, -.06, .24, 1.42, .06), 12: (-.29, -.54, -.12, .29, .4, .22)}
STAGES = {0: 5, 1: 4, 2: 5, 3: range(1, 5), 4: 2, 5: 4, 6: 2, 7: 4, 8: 4, 9: 4, 10: range(1, 3), 11: 4, 12: range(1, 3)}
cell = float(sys.argv[1]) / 1000 if len(sys.argv) > 1 else .003
if SRC == 'hunter':
    BOX = {0: (-.26, -.24, -.24, .26, .54, .24), 1: (-.24, -.26, -.24, .24, .2, .24), 2: (-.2, -.32, -.34, .2, .42, .2), 3: (-.3, -.3, -.2, .16, .32, .2), 4: (-.1, -.33, -.1, .1, .09, .1), 5: (-.12, -.3, -.12, .1, .08, .12), 6: (-.08, -.2, -.09, .08, .09, .09), 7: (-.26, -.62, -.24, .17, .14, .26), 8: (-.12, -.47, -.12, .12, .12, .15), 9: (-.08, -.11, -.11, .08, .07, .2), 11: (-.1, -.16, -.05, .15, .66, .05), 12: (-.1, -.16, -.05, .18, .66, .05), 13: (-.32, -1.0, -.06, .32, 1.5, .06)}
    STAGES = {k: 3 for k in (0, 1, 2, 3, 4, 5, 7, 8, 9, 11, 12)} | {6: 2, 13: 2}
ids = [int(i) for i in sys.argv[2:]] or [k * 10 + s for k, n in STAGES.items() for s in (n if isinstance(n, range) else range(n))]
os.makedirs(OUT, exist_ok=True)
for id in ids:
    box = np.array(BOX[id // 10], np.float32)
    for m, name in enumerate(NAMES):
        path = f'{OUT}{id}_{name}.bin'
        if os.path.exists(path): os.remove(path)
        # A coarse look first: skip empty materials and shrink the box to what is there.
        c = .012; n = np.ceil((box[3:] - box[:3]) / c).astype(int) + 1; vol = np.empty(n, np.float32); org = box[:3].copy(); lib.field(id, m, f(org), c, *map(int, n), f(vol)); near = np.argwhere(vol < c * 1.8)
        if not len(near): continue
        h = min(cell, .0022) if name in ('glow', 'bone', 'skin', 'hair') or id // 10 in (2, 6) else cell
        lo = org + near.min(0) * c - c * 1.2; n = np.ceil((near.max(0) - near.min(0)) * c / h + 2.4 * c / h).astype(int) + 1; vol = np.empty(n, np.float32); lo = lo.astype(np.float32); lib.field(id, m, f(lo), h, *map(int, n), f(vol))
        if vol.min() >= 0 or vol.max() <= 0: continue
        v, t, _, _ = marching_cubes(np.pad(vol, 1, constant_values=1), 0); v = ((v - 1) * h + lo).astype(np.float32).copy(order='C'); nor = np.empty_like(v); aux = np.empty((len(v), 2), np.float32)
        lib.finish(id, m, len(v), f(v), f(nor), f(aux))
        # triangles must face outwards
        a = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); 
        if (a * nor[t[:, 0]]).sum() < 0: t = t[:, ::-1]
        with open(f'{OUT}{id}_{name}.bin', 'wb') as o: np.array([len(v), len(t)], np.uint32).tofile(o); v.tofile(o); nor.astype(np.float32).tofile(o); aux.tofile(o); t.astype(np.uint32).tofile(o)
    print(id, end=' ', flush=True)
print()
