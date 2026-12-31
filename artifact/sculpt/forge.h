// Tools for carving with distance functions, shared by sculpt.c (armour) and hunter.c (the hero).
#include <math.h>
#include <string.h>
typedef struct { float x, y, z; } V;
enum { ARM, SUIT, TRIM, GLOW, STEEL, CLOTH, HIDE, BONE, SKIN, HAIR, M };
static inline V v(float x, float y, float z) { V r = {x, y, z}; return r; }
static inline V sub(V a, V b) { return v(a.x - b.x, a.y - b.y, a.z - b.z); }
static inline V at(V p, float x, float y, float z) { return v(p.x - x, p.y - y, p.z - z); }
static inline float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline float len(V a) { return sqrtf(dot(a, a)); }
static inline float mx(float a, float b) { return a > b ? a : b; }
static inline float mn(float a, float b) { return a < b ? a : b; }
static inline float cl(float a, float l, float h) { return mx(l, mn(h, a)); }
static inline float ss(float a, float b, float t) { t = cl((t - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
static inline float mixf(float a, float b, float t) { return a + (b - a) * t; }
static inline V rx(V p, float a) { float c = cosf(a), s = sinf(a); return v(p.x, c * p.y - s * p.z, s * p.y + c * p.z); }
static inline V ry(V p, float a) { float c = cosf(a), s = sinf(a); return v(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); }
static inline V rz(V p, float a) { float c = cosf(a), s = sinf(a); return v(c * p.x - s * p.y, s * p.x + c * p.y, p.z); }
static inline float smin(float a, float b, float k) { float h = mx(k - fabsf(a - b), 0) / k; return mn(a, b) - h * h * k * .25f; }
static inline float smax(float a, float b, float k) { return -smin(-a, -b, k); }
// box with chamfered edges
static inline float cb(V p, float x, float y, float z, float c) {
  float a = fabsf(p.x) - x, b = fabsf(p.y) - y, d = fabsf(p.z) - z;
  return mx(mx(a, mx(b, d)), mx(a + b + c, mx(b + d + c, a + d + c)) * .7071f);
}
static inline float cb2(float x, float z, float hx, float hz, float c) { float a = fabsf(x) - hx, b = fabsf(z) - hz; return mx(mx(a, b), (a + b + c) * .7071f); }
static inline float ell(V p, float x, float y, float z) { float a = len(v(p.x / x, p.y / y, p.z / z)), b = len(v(p.x / (x * x), p.y / (y * y), p.z / (z * z))); return b < 1e-6f ? -mn(x, mn(y, z)) : a * (a - 1) / b; }
static inline float cap(V p, V a, V b, float r, float s) { V pa = sub(p, a), ba = sub(b, a); float h = cl(dot(pa, ba) / dot(ba, ba), 0, 1); return len(v(pa.x - ba.x * h, pa.y - ba.y * h, pa.z - ba.z * h)) - mixf(r, s, h); }
static inline float cyl(V p, V a, V b, float r, float c) { V pa = sub(p, a), ba = sub(b, a); float l = len(ba), t = dot(pa, ba) / l, q = sqrtf(mx(dot(pa, pa) - t * t, 0)) - r, e = fabsf(t - l * .5f) - l * .5f; return mx(mx(q, e), (q + e + c) * .7071f); }
static inline float hose(V p, V a, V b, float r) { V ba = sub(b, a); float l = len(ba), t = dot(sub(p, a), ba) / l; return cap(p, a, b, r, r) + .0022f * sinf(t * 520); }
static float poly(const float (*q)[2], int n, float x, float y) {
  float d = 1e9f; int in = 0;
  for (int i = 0, j = n - 1; i < n; j = i++) {
    float ex = q[j][0] - q[i][0], ey = q[j][1] - q[i][1], wx = x - q[i][0], wy = y - q[i][1], t = cl((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1);
    float bx = wx - ex * t, by = wy - ey * t; d = mn(d, bx * bx + by * by);
    if ((q[i][1] > y) != (q[j][1] > y) && x < ex * (y - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) in = !in;
  }
  return in ? -sqrtf(d) : sqrtf(d);
}
static inline float ext(float d, float z, float h, float c) { float e = fabsf(z) - h; return mx(mx(d, e), (d + e + c) * .7071f); }
static inline float carve(float d, float g, float depth) { return mx(d, -mx(g, -(d + depth))); } // cut the region g<0 into a surface
static inline float line(float a, float w) { return fabsf(a) - w; }
static inline float hash(int x, int y, int z) { unsigned h = x * 374761393u + y * 668265263u + z * 2147483647u * 3u + 1274126177u; h = (h ^ (h >> 13)) * 1274126177u; h ^= h >> 16; return (h & 0xffff) / 65535.f; }
static float noise(V p) {
  int x = floorf(p.x), y = floorf(p.y), z = floorf(p.z); float a = p.x - x, b = p.y - y, c = p.z - z; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c);
#define H(i, j, k) hash(x + i, y + j, z + k)
  return mixf(mixf(mixf(H(0,0,0), H(1,0,0), a), mixf(H(0,1,0), H(1,1,0), a), b), mixf(mixf(H(0,0,1), H(1,0,1), a), mixf(H(0,1,1), H(1,1,1), a), b), c);
}
static inline float nz(V p, float f) { return noise(v(p.x * f + 40, p.y * f + 40, p.z * f + 40)); }
#define PUT(m, e) do { float _d = (e); if (_d < o[m]) o[m] = _d; } while (0)
static inline float rivet(V p, float x, float y, float z, float r) { return ell(at(p, x, y, z), r, r, r); }

// a stud sitting on the surface d, at (dx, dy) from its middle
static inline float stud(float d, float dx, float dy, float r) { float q = sqrtf(dx * dx + dy * dy); return mx(q - r, fabsf(d) - .006f + q * .35f); }
