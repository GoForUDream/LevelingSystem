// The warrior, carved out of distance functions. Every piece is written in the space of the bone it hangs on:
// metres, y up, facing +z, limbs running down -y. Limb pieces are carved for the right side (outside = -x) and mirrored in the app.
// Build: see bake.py
#include <math.h>
#include <string.h>
typedef struct { float x, y, z; } V;
enum { ARM, SUIT, TRIM, GLOW, STEEL, CLOTH, HIDE, BONE, M };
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

// ---- trunk ----
static float suitTorso(V p) {
  float d = ell(at(p, 0, .2f, -.005f), .19f, .21f, .118f);
  float ab = ell(at(p, 0, -.05f, 0), .142f, .21f, .1f) + .0035f * sinf(p.y * 190) * ss(.08f, .02f, p.y);
  d = smin(d, ab, .05f);
  d = smin(d, cap(v(fabsf(p.x), p.y, p.z), v(.05f, .33f, -.01f), v(.235f, .325f, 0), .07f, .066f), .05f);
  return smin(d, cyl(p, v(0, .3f, -.005f), v(0, .47f, .01f), .06f, .01f) + .002f * sinf(p.y * 260), .03f);
}
static float cuirass(V p) {
  float k = 1 - .95f * cl(.2f - p.y, 0, .3f); V q = v(p.x / k, p.y - .195f, p.z + .01f), a = v(fabsf(p.x), p.y, p.z);
  float d = cb(q, .232f, .162f, .2f, .05f);
  d = mx(d, dot(a, v(.42f, .1f, .9f)) - .172f); d = mx(d, dot(a, v(.12f, .72f, .68f)) - .322f); d = mx(d, dot(a, v(.05f, -.58f, .81f)) - .105f);
  d = mx(d, dot(a, v(.5f, .15f, -.85f)) - .188f);
  d = smax(d, -ell(at(a, .3f, .315f, 0), .1f, .115f, .125f), .015f);
  return smax(d, -cyl(p, v(0, .3f, 0), v(0, .6f, 0), .088f, 0), .012f);
}
static float gorget(V p, float grow, float *rim) {
  float r = sqrtf(p.x * p.x + 1.15f * p.z * p.z), w = (r - .112f - .5f * (p.y - .34f)) * .9f, top = .452f - .055f * ss(0, .13f, p.z) + .02f * ss(.0f, -.1f, p.z), d = fabsf(w) - .01f;
  *rim = mx(fabsf(w) - .0155f, fabsf(p.y - top) - .009f);
  return mx(mx(d - grow, p.y - top), .325f - p.y);
}
static void torso(V p, int s, float *o) {
  V a = v(fabsf(p.x), p.y, p.z); float su = suitTorso(p);
  PUT(SUIT, su);
  if (s == 0) { // a conscript's rags
    float fold = .006f * sinf(p.x * 46 + p.y * 18) + .008f * (nz(p, 16) - .5f), sh = fabsf(su - .012f - fold) - .0055f;
    float cut = mx(p.y - .37f, -(p.y + .16f + .03f * nz(p, 34))); cut = mx(cut, -mx(-p.z, ell(at(p, 0, .4f, .12f), .06f, .16f, .1f)));
    PUT(CLOTH, mx(sh, mx(cut, a.x - .235f)));
  }
  if (s <= 1) {
    float strap = mx(mx(fabsf(a.x - .1f + .1f * (p.y - .2f)) - .02f, su - .026f), -(su - .008f)); PUT(HIDE, mx(strap, -(p.y + .04f)));
    float band = mx(mx(fabsf(p.y - .06f) - .02f, su - .027f), -(su - .008f)); PUT(HIDE, band);
    PUT(STEEL, cb(at(a, .092f, .27f, .117f), .026f, .012f, .012f, .006f));
    PUT(HIDE, cb(ry(at(p, -.115f, .05f, .115f), -.45f), .035f, .042f, .024f, .012f)); PUT(HIDE, cb(ry(at(p, .125f, .05f, .105f), .55f), .03f, .036f, .024f, .012f));
  }
  if (s == 1) {
    V q = rx(at(p, 0, .205f, .125f), .06f); float d = cb(v(q.x, q.y, q.z + q.x * q.x * 1.6f), .135f, .115f, .02f, .035f);
    d = carve(d, line(q.y - .035f, .0025f), .007f); d = carve(d, line(q.y + .035f, .0025f), .007f); d = carve(d, cb(at(a, .0f, .165f, .15f), .05f, .018f, .06f, .004f), .012f);
    PUT(ARM, d); PUT(ARM, cb(v(p.x, p.y - .2f, p.z + .125f), .13f, .13f, .022f, .03f));
    for (int i = 0; i < 2; i++) PUT(STEEL, rivet(a, .112f, i ? .29f : .12f, .124f, .0085f));
    float rim; PUT(HIDE, gorget(v(p.x, p.y + .02f, p.z), 0, &rim));
  }
  if (s >= 2) {
    float c = cuirass(p), d = c;
    d = carve(d, mx(line(p.y - .115f - .12f * a.x, .003f), .05f - a.x), .008f); d = carve(d, mx(line(a.x - .148f + .25f * (p.y - .2f), .003f), p.y - .5f), .008f);
    d = carve(d, mx(line(p.y - .285f, .003f), .148f - a.x), .008f);
    for (int i = 0; i < 3; i++) d = carve(d, cb(at(rz(at(a, .185f, .17f, .1f), .2f), 0, .02f * (i - 1), 0), .022f, .0045f, .08f, .002f), .016f); // side vents
    d = mn(d, cb(at(p, 0, .235f, -.155f), .15f, .115f, .05f, .03f));
    V w = at(p, 0, .178f, .168f); // the furnace in the chest, behind bars
    float slope = w.z + .115f * w.y, hole = mx(cb2(w.x, w.y, .056f, .074f, .018f), -slope - .046f);
    d = mx(d, -hole);
    float fr = mx(mx(cb2(w.x, w.y, .071f, .089f, .022f), -cb2(w.x, w.y, .056f, .074f, .018f)), fabsf(slope) - .014f);
    PUT(s >= 3 ? TRIM : ARM, fr);
    for (int i = -1; i <= 1; i++) PUT(STEEL, cb(v(w.x - i * .029f, w.y, slope + .006f), .0072f, .08f, .0085f, .006f));
    PUT(STEEL, cb(v(w.x, w.y - .028f, slope + .012f), .06f, .006f, .006f, .003f));
    PUT(GLOW, mx(cb2(w.x, w.y, .055f, .073f, .018f), fabsf(slope + .034f - .006f * nz(p, 70)) - .005f));
    PUT(ARM, d);
    for (int i = 0; i < 4; i++) PUT(STEEL, mx(stud(c, a.x - .082f - i * .03f, p.y - .098f - .012f * i, .0085f), -p.z));
    for (int i = 0; i < 3; i++) PUT(STEEL, mx(stud(c, a.x - .1f - i * .035f, p.y - .304f + .006f * i, .0075f), -p.z));
    for (int i = 0; i < 3; i++) { // belly plates
      float y = p.y + .012f + .043f * i - .22f * a.x * (p.z > 0), e = (sqrtf(p.x * p.x / (.166f * .166f) + p.z * p.z / (.126f * .126f)) - 1) * .13f + .004f * i, g = fabsf(y) - .025f;
      PUT(ARM, mx(mx(fabsf(e) - .011f, g), (fabsf(e) - .011f + g + .006f) * .7071f));
    }
    PUT(SUIT, hose(a, v(.135f, .05f, .085f), v(.158f, -.13f, .055f), .0125f)); PUT(SUIT, hose(a, v(.16f, .05f, .055f), v(.172f, -.13f, .015f), .0125f));
    float rim, g = gorget(p, s >= 3 ? .002f : 0, &rim); PUT(ARM, g); PUT(s >= 3 ? TRIM : ARM, rim);
    for (int i = 0; i < 5; i++) { float an = atan2f(p.x, p.z * 1.07f) - (-1.1f + i * .55f); PUT(STEEL, mx(stud(g + .001f, an * .14f, p.y - .378f, .0075f), .02f - p.z)); }
    if (s >= 3) for (int i = 0; i < 2; i++) { V q = at(a, .125f, .232f + i * .034f, 0); q.z = p.z - (.172f - .42f * a.x - .1f * p.y) / .9f; PUT(TRIM, cb(q, .03f - .006f * i, .0065f, .008f, .004f)); }
    if (s >= 4) { V q = v(fabsf(p.x), p.y - .3f, p.z - .118f); q = rx(q, .75f); PUT(BONE, smin(ell(at(q, 0, .0f, 0), .03f, .034f, .026f), cb(at(q, 0, -.032f, .004f), .017f, .014f, .014f, .006f), .012f) ); PUT(SUIT, ell(at(q, .012f, -.004f, .022f), .0085f, .009f, .009f)); }
  }
}
static void hips(V p, int s, float *o) {
  V a = v(fabsf(p.x), p.y, p.z); float su = smin(ell(p, .152f, .115f, .112f), cap(a, v(.1f, -.02f, 0), v(.115f, -.12f, 0), .085f, .08f), .04f);
  PUT(SUIT, su);
  float e = (sqrtf(p.x * p.x / (.168f * .168f) + p.z * p.z / (.13f * .13f)) - 1) * .14f, g = fabsf(p.y - .085f) - .026f;
  PUT(HIDE, carve(mx(fabsf(e) - .013f, g), line(p.y - .085f, .002f), .004f));
  const float hex[6][2] = {{-.05f, 0}, {-.028f, .037f}, {.028f, .037f}, {.05f, 0}, {.028f, -.037f}, {-.028f, -.037f}};
  V b = at(p, 0, .085f, .144f); float h = poly(hex, 6, b.x, b.y);
  PUT(s >= 2 ? TRIM : STEEL, mx(ext(h, b.z, .015f, .008f), -mx(h + .014f, .004f - b.z)));
  // cloth between the legs, stiff with dirt
  float t = cl(-(p.y - .06f) / .4f, 0, 1), w = .062f + .022f * t, z = .132f + .03f * t + (.009f * sinf(p.x * 75) + .012f * (nz(p, 13) - .5f)) * t, low = -.33f - .05f * nz(v(p.x, 0, 0), 48) - .02f * nz(v(p.x, 1, 0), 120);
  if (s >= 1) { float hole = nz(v(p.x, p.y, 3), 38) - .82f + .2f * (1 - t); PUT(CLOTH, mx(mx(mx(fabsf(p.z - z) - .0045f, fabsf(p.x) - w), mx(p.y - .07f, low - p.y)), hole * .02f)); }
  if (s == 0) { // torn skirt
    float r = sqrtf(p.x * p.x + 1.4f * p.z * p.z), f = r - (.165f + .22f * cl(.05f - p.y, 0, .3f) + .008f * sinf(atan2f(p.x, p.z) * 13)); PUT(CLOTH, mx(mx(fabsf(f) - .0055f, p.y - .07f), -.15f - .09f * nz(v(p.x, 0, p.z), 26) - p.y));
  }
  if (s >= 2) {
    const float kite[6][2] = {{-.058f, .075f}, {.058f, .075f}, {.078f, -.04f}, {.045f, -.115f}, {-.012f, -.14f}, {-.066f, -.06f}};
    for (int i = 0; i < 3; i++) { // front, side, rear
      V q = i == 0 ? rx(ry(at(a, .118f, -.05f, .118f), -.52f), .2f) : i == 1 ? rx(ry(at(a, .188f, -.055f, -.005f), -1.5f), .2f) : rx(ry(at(a, .1f, -.05f, -.125f), -2.65f), .18f);
      q.z += q.x * q.x * 1.8f; float k = poly(kite, 6, q.x, q.y), d = ext(k, q.z, .0105f, .007f);
      d = carve(d, mx(line(q.y - .02f, .0025f), k + .012f), .005f); PUT(ARM, d);
      PUT(s >= 3 ? TRIM : ARM, mx(ext(k, q.z, .0145f, .006f), -(k + .013f)));
      if (s >= 3) PUT(ARM, ext(k + .03f, q.z, .0165f, .006f));
      PUT(STEEL, rivet(q, 0, .055f, .012f, .0085f));
    }
    PUT(SUIT, hose(a, v(.14f, .06f, .09f), v(.16f, -.1f, .09f), .01f));
  }
  if (s >= 3) { V q = at(p, 0, .088f, .168f); q.x = fabsf(q.x); PUT(BONE, mx(smin(ell(at(q, 0, .008f, -.004f), .031f, .033f, .027f), cb(at(q, 0, -.026f, .002f), .018f, .014f, .016f, .007f), .012f), -ell(at(q, .0125f, .002f, .024f), .0088f, .0095f, .013f))); }
}

// ---- head ----
static float helm(V p) {
  V a = v(fabsf(p.x), p.y, p.z); float d = cb(at(p, 0, .135f, -.012f), .1f, .13f, .135f, .045f);
  d = mx(d, dot(a, v(.5f, .02f, .866f)) - .118f); d = mx(d, dot(a, v(.55f, .82f, .15f)) - .216f); d = mx(d, dot(a, v(.05f, .8f, .6f)) - .246f);
  d = mx(d, dot(a, v(.62f, -.62f, .48f)) - .052f); d = mx(d, dot(a, v(.45f, .1f, -.89f)) - .138f); d = mx(d, dot(a, v(.1f, .75f, -.65f)) - .236f);
  return d;
}
static void goggles(V a, float *o) {
  PUT(STEEL, mx(cyl(a, v(.036f, .145f, .07f), v(.039f, .145f, .117f), .028f, .006f), -cyl(a, v(.036f, .145f, .106f), v(.039f, .145f, .13f), .02f, 0)));
  PUT(GLOW, ell(at(a, .038f, .145f, .103f), .02f, .02f, .008f));
  PUT(ARM, cb(at(a, 0, .083f, .1f), .036f, .036f, .034f, .016f)); PUT(STEEL, cyl(a, v(0, .08f, .12f), v(0, .078f, .146f), .02f, .005f));
  float can = cyl(a, v(.04f, .072f, .098f), v(.084f, .05f, .125f), .0235f, .006f); PUT(ARM, can + .0016f * (sinf(a.x * 700) > 0));
}
static void head(V p, int s, float *o) {
  V a = v(fabsf(p.x), p.y, p.z);
  if (s <= 1) {
    PUT(SUIT, ell(at(p, 0, .125f, .008f), .086f, .11f, .094f)); goggles(a, o);
    float f = .005f * sinf(p.y * 60 + p.x * 40) + .008f * (nz(p, 18) - .5f), h = smin(ell(at(p, 0, .145f, -.012f), .116f, .138f, .13f), cap(p, v(0, .2f, -.05f), v(0, .235f, -.13f), .07f, .025f), .05f);
    float drape = (sqrtf(p.x * p.x + 1.2f * p.z * p.z) - (.115f + .85f * cl(.05f - p.y, 0, .2f))) * .78f; h = smin(h, mx(drape, mx(p.y - .1f, -.1f - .03f * nz(p, 30) - p.y)), .03f) + f;
    float sh = fabsf(h) - .0062f; sh = mx(sh, -ell(at(p, 0, .115f, .14f), .082f, .105f, .115f)); sh = mx(sh, -(p.y + .1f + .03f * nz(p, 30)));
    PUT(CLOTH, sh);
  }
  if (s == 1) {
    float d = ell(at(p, 0, .15f, -.008f), .122f, .14f, .14f); float k = mx(fabsf(d) - .009f, .178f - .05f * ss(.02f, -.06f, p.z) - p.y);
    k = carve(k, line(p.x, .0025f), .005f); PUT(ARM, k); PUT(ARM, mx(fabsf(d - .006f) - .012f, fabsf(p.y - .186f + .05f * ss(.02f, -.06f, p.z)) - .01f));
    PUT(ARM, mx(mx(fabsf(d - .002f) - .009f, fabsf(p.y - .125f) - .06f), mx(.075f - a.x, fabsf(p.z - .01f) - .05f)));
    PUT(STEEL, cb(at(p, 0, .29f, -.01f), .007f, .014f, .09f, .006f)); PUT(STEEL, rivet(a, .124f, .16f, .0f, .013f));
  }
  if (s >= 2) {
    float c = helm(p), d = c, tilt = p.y - .152f - .2f * a.x, slit = mx(mx(fabsf(tilt) - .0095f, a.x - .075f), .03f - p.z);
    float win = mx(mx(a.x - .053f + .25f * cl(.1f - p.y, 0, .1f), fabsf(p.y - .082f) - .046f), .03f - p.z);
    d = mx(d, -mx(slit, -(c + .03f))); d = carve(d, win, .017f);
    d = carve(d, mx(line(p.z + .012f + .3f * (p.y - .1f), .0025f), p.y - .2f), .006f); d = carve(d, mx(line(a.x - .03f, .0025f), .2f - p.y), .005f);
    for (int i = 0; i < 3; i++) d = carve(d, cb(at(a, .1f, .06f + i * .017f, -.055f), .05f, .0045f, .022f, .002f), .01f);
    PUT(ARM, d); PUT(SUIT, mx(c + .015f, win - .002f)); PUT(GLOW, mx(c + .02f, slit));
    for (int i = 0; i < 3; i++) { // portcullis: bars with points
      float x = i * .0205f, y = .03f + .008f * i, w = .0062f * cl((p.y - y) / .02f + .15f, 0, 1); PUT(STEEL, mx(mx(fabsf(a.x - x) - w, fabsf(c + .004f) - .0075f), mx(mx(p.y - .13f, y - p.y), .02f - p.z)) * .85f);
    }
    PUT(STEEL, mx(mx(fabsf(p.y - .1f) - .0045f, fabsf(c + .006f) - .006f), mx(a.x - .053f, .02f - p.z)));
    PUT(s >= 3 ? TRIM : ARM, mx(mx(fabsf(p.y - .178f - .3f * a.x) - .0105f, fabsf(c + .001f) - .0125f), mx(-p.z - .01f, a.x - .1f)));
    PUT(STEEL, cyl(a, v(.09f, .135f, -.01f), v(.114f, .135f, -.01f), .027f, .007f)); PUT(ARM, cyl(a, v(.09f, .135f, -.01f), v(.119f, .135f, -.01f), .013f, .004f));
    for (int i = 0; i < 2; i++) { float r = sqrtf(p.x * p.x + p.z * p.z) - (.108f + .016f * i) - .35f * (.03f - p.y); PUT(ARM, mx(mx(fabsf(r) - .008f, fabsf(p.y - .022f + i * .03f) - .02f), p.z - .01f)); }
    PUT(SUIT, hose(a, v(.066f, .045f, .075f), v(.098f, -.045f, .07f), .0125f));
    PUT(SUIT, cyl(p, v(0, -.05f, 0), v(0, .06f, 0), .07f, .01f));
  }
  if (s == 3) { // a blade along the skull
    const float fin[7][2] = {{.118f, .212f}, {.128f, .25f}, {.05f, .318f}, {-.1f, .345f}, {-.185f, .3f}, {-.13f, .285f}, {-.12f, .2f}}; float k = poly(fin, 7, p.z, p.y);
    PUT(STEEL, ext(k, p.x, .0095f, .008f)); PUT(TRIM, mx(ext(k - .001f, p.x, .0135f, .005f), p.y - .262f - .25f * -p.z));
  }
  if (s == 4) { // the crown of the gate
    float c = helm(p); PUT(TRIM, mx(fabsf(c + .001f) - .011f, fabsf(p.y - .218f) - .013f));
    for (int i = -5; i <= 5; i++) { float an = i * .53f, l = i == 0 ? .15f : i % 2 ? .075f : .11f, r = .098f, z = i == 0 ? .012f : 0; V b = v(sinf(an) * r * .92f, .2f, cosf(an) * r - .014f + z), t = v(sinf(an) * (r + .03f), .22f + l, cosf(an) * (r + .025f) - .02f); PUT(STEEL, cap(p, b, t, .0165f, .0012f)); }
  }
}

// ---- arms ---- (u points outwards)
static float pauldron(float u, float y, float z) {
  const float q[7][2] = {{-.115f, .055f}, {-.05f, .15f}, {.075f, .165f}, {.165f, .112f}, {.21f, -.01f}, {.188f, -.055f}, {-.115f, -.01f}};
  float d = poly(q, 7, u, y), a = fabsf(z), e = a - .178f + .28f * mx(0, u - .03f);
  d = mx(mx(d, e), (d + e + .05f) * .7071f); d = mx(d, y * .62f + a * .785f - .178f); return mx(d, u * .6f + a * .8f - .212f);
}
static void shoulder(V p, int s, float *o) {
  if (s >= 2) { const float g = 1 / 1.2f; p = v(p.x * g, (p.y - .012f) * g, p.z * g); } // massive
  float u = -p.x, y = p.y, z = p.z;
  if (s == 1) {
    float d = ell(v(u - .005f, y, z), .105f, .1f, .108f); for (int i = 0; i < 3; i++) { float e = d + .006f * i, lo = -.005f - .04f * i - (i == 0 ? 0 : .0f); PUT(ARM, mx(mx(fabsf(e) - .008f, lo - y), mx(i ? y - lo - .045f : -1, -.055f - u))); }
    PUT(STEEL, rivet(v(u, y, z), .06f, .082f, .0f, .009f)); PUT(HIDE, mx(mx(fabsf(d + .012f) - .006f, fabsf(z) - .018f), -.13f - y));
    return;
  }
  float c = pauldron(u, y, z), in = pauldron(u, y + .04f, z) + .02f, d = mx(c, -in), lowe = -.01f - .15f * cl(u + .115f, 0, .35f);
  d = carve(d, mx(line(u - .062f, .003f), .05f - y), .007f); d = carve(d, mx(line(fabsf(z) - .085f, .003f), .062f - u), .007f);
  PUT(ARM, d);
  PUT(s >= 3 ? TRIM : ARM, mx(mx(c - .0065f, y - lowe - .024f), -in));
  for (int i = 0; i < 2; i++) { float e = ell(v(u - .015f, y + .02f, z), .162f - .016f * i, .15f, .15f - .012f * i), hi = -.028f - .042f * i; PUT(ARM, mx(mx(fabsf(e) - .0085f, mx(y - hi, hi - .052f - y)), -.03f - u)); }
  for (int i = -2; i <= 2; i++) PUT(STEEL, mx(stud(c, z - i * .052f, y - .028f, .0095f), .08f - u));
  if (s >= 3) for (int i = -1; i <= 1; i++) { V q = rz(v(u - .176f, y - .078f, z - i * .034f), -.42f); PUT(TRIM, cb(q, .011f, .036f - .007f * (i != 0), .0085f, .006f)); }
  if (s >= 4) for (int i = -1; i <= 1; i++) PUT(STEEL, cap(v(u, y, z), v(.085f, .13f, i * .085f), v(.165f + .02f * (i == 0), .285f + .05f * (i == 0), i * .1f - .02f), .027f, .0015f));
}
static void upper(V p, int s, float *o) {
  float an = atan2f(p.x, p.z); PUT(SUIT, cap(p, v(0, 0, 0), v(0, -.29f, 0), .064f, .05f) + .003f * sinf(an * 9 + p.y * 14));
  if (s >= 1) { float w = .066f + .02f * p.y, d = mx(cb2(p.x, p.z, w, w, .034f), fabsf(p.y + .165f) - .062f); d = carve(d, line(p.y + .165f, .003f), .006f); d = carve(d, line(p.x, .0025f) , .005f); PUT(ARM, d); }
}
static void fore(V p, int s, float *o) {
  float l = -p.y; PUT(SUIT, cap(p, v(0, 0, 0), v(0, -.27f, 0), .05f, .036f) + .0025f * sinf(p.y * 200));
  if (s == 0) { float c = cap(p, v(0, -.05f, 0), v(0, -.25f, 0), .05f, .042f); PUT(CLOTH, mx(c - .004f * fabsf(sinf(p.y * 95 + p.x * 16 + p.z * 9)), fabsf(p.y + .15f) - .11f)); PUT(HIDE, mx(c - .008f, fabsf(p.y + .1f) - .014f)); return; }
  float w = .05f + .024f * ss(0, .09f, l) - .02f * ss(.13f, .25f, l), d = mx(cb2(p.x, p.z, w, w * 1.04f, w * .62f), fabsf(l - .135f) - .112f);
  d = carve(d, line(l - .085f, .003f), .006f); d = carve(d, mx(line(p.x, .003f), -p.z), .005f);
  if (s >= 2) { d = mn(d, cb(at(p, -.066f, -.125f, 0), .016f, .066f, .03f, .012f)); for (int i = 0; i < 3; i++) d = carve(d, cb(at(p, -.08f, -.1f - .024f * i, 0), .02f, .005f, .022f, .002f), .009f); PUT(SUIT, hose(p, v(-.03f, -.03f, -.062f), v(-.02f, -.225f, -.05f), .01f)); PUT(SUIT, hose(p, v(.0f, -.03f, -.064f), v(.0f, -.225f, -.05f), .01f)); }
  PUT(ARM, d);
  float cu = mx(cb2(p.x, p.z, .061f, .061f, .034f), fabsf(l - .232f) - .015f); PUT(s >= 3 ? TRIM : ARM, cu);
  PUT(ARM, mx(ell(at(p, 0, .004f, .026f), .058f, .062f, .05f), -p.z - .005f)); PUT(STEEL, s >= 2 ? cap(p, v(0, .004f, .06f), v(0, .025f, .125f), .02f, .002f) : rivet(p, 0, .004f, .074f, .013f));
}
static void hand(V p, int s, float *o) {
  float d = cb(at(p, 0, 0, .012f), .037f, .046f, .038f, .016f); for (int i = -1; i <= 1; i++) d = carve(d, mx(line(p.y - i * .0225f, .0022f), -p.z), .008f);
  float th = cap(p, v(.03f, .035f, -.004f), v(.012f, .05f, .05f), .015f, .012f);
  PUT(s ? SUIT : HIDE, mn(d, th)); PUT(s ? SUIT : HIDE, cap(p, v(0, 0, 0), v(0, 0, -.055f), .034f, .034f));
  if (s) {
    for (int i = 0; i < 4; i++) { float y = -.0338f + i * .0225f; PUT(ARM, cb(at(p, 0, y, .05f), .033f, .0098f, .0085f, .005f)); PUT(ARM, cb(at(p, -.037f, y, .022f), .0085f, .0098f, .025f, .005f)); }
    PUT(ARM, cb(at(p, -.034f, 0, -.016f), .016f, .046f, .02f, .009f)); PUT(ARM, mx(cb2(p.x, p.y, .052f, .052f, .024f), fabsf(p.z + .045f) - .017f)); PUT(ARM, cb(at(p, .012f, .058f, .03f), .013f, .009f, .02f, .005f));
  }
}

// ---- legs ----
static void thigh(V p, int s, float *o) {
  float l = -p.y, an = atan2f(p.x, p.z); PUT(SUIT, cap(p, v(0, 0, 0), v(0, -.43f, 0), .09f, .062f) + .003f * sinf(an * 11 + p.y * 9));
  if (s == 0) { PUT(HIDE, mx(cap(p, v(0, 0, 0), v(0, -.43f, 0), .097f, .069f), fabsf(l - .2f) - .016f)); return; }
  float w = .098f - .07f * l, d = mx(cb2(p.x, p.z, w, w * 1.04f, w * .62f), fabsf(l - .235f) - .115f); d = mx(d, .6f * fabsf(p.x) + .8f * p.z - w * .93f);
  if (s == 1) d = mx(d, -p.z - .01f);
  d = carve(d, line(l - .285f, .003f), .007f); d = carve(d, mx(line(fabsf(p.x) - .032f, .0028f), -p.z), .006f);
  PUT(ARM, d); if (s == 1) { PUT(HIDE, mx(cap(p, v(0, 0, 0), v(0, -.43f, 0), .1f, .072f), fabsf(l - .2f) - .014f)); return; }
  PUT(ARM, cb(at(p, -.088f, -.215f, 0), .014f, .07f, .036f, .012f)); PUT(s >= 3 ? TRIM : ARM, mx(cb2(p.x, p.z, .081f, .083f, .045f), fabsf(l - .343f) - .013f));
  for (int i = -1; i <= 1; i += 2) PUT(STEEL, rivet(p, -.103f, -.215f + i * .052f, 0, .0085f));
}
static void shin(V p, int s, float *o) {
  float l = -p.y; PUT(SUIT, cap(p, v(0, 0, 0), v(0, -.43f, 0), .064f, .048f) + .0025f * sinf(p.y * 180));
  if (s == 0) { float c = cap(p, v(0, -.06f, 0), v(0, -.42f, 0), .067f, .053f); PUT(CLOTH, mx(c - .004f * fabsf(sinf(p.y * 80 + p.x * 20)), fabsf(l - .25f) - .17f)); PUT(HIDE, mx(c - .008f, mn(fabsf(l - .14f), fabsf(l - .3f)) - .011f)); return; }
  const float kn[6][2] = {{0, .098f}, {.058f, .055f}, {.064f, -.03f}, {0, -.1f}, {-.064f, -.03f}, {-.058f, .055f}};
  V q = rx(at(p, 0, .008f, s == 1 ? .07f : .084f), -.1f); q.z += q.x * q.x * 3.2f; float k = poly(kn, 6, q.x, q.y);
  PUT(ARM, ext(k, q.z, .014f, .009f)); PUT(s >= 3 ? TRIM : ARM, mx(ext(k, q.z, .019f, .007f), -(k + .014f))); PUT(ARM, ext(k + .034f, q.z, .021f, .008f));
  PUT(SUIT, cyl(p, v(-.066f, 0, 0), v(.066f, 0, 0), .046f, .01f));
  if (s == 1) { float d = mx(cb2(p.x, p.z, .072f, .078f, .046f), fabsf(l - .235f) - .165f); d = mx(mx(d, .55f * fabsf(p.x) + .835f * p.z - .071f), -p.z - .012f); d = carve(d, line(l - .3f, .003f), .006f); PUT(ARM, d); PUT(HIDE, mx(cap(p, v(0, 0, 0), v(0, -.43f, 0), .072f, .058f), mn(fabsf(l - .15f), fabsf(l - .33f)) - .013f)); return; }
  float w = .076f + .036f * ss(.08f, .4f, l), d = mx(cb2(p.x, p.z + .004f, w, w * 1.08f, w * .6f), fabsf(l - .245f) - .178f); d = mx(d, .55f * fabsf(p.x) + .835f * p.z - w * .98f);
  d = mx(d, -cb(at(p, 0, -.45f, .1f), .05f, .045f, .1f, .02f));
  d = carve(d, mx(line(l - .13f - .25f * p.z, .003f), -1), .007f); d = carve(d, mx(line(fabsf(p.x) - .034f - .06f * (l - .2f), .003f), mx(-p.z, .13f - l)), .007f);
  for (int i = 0; i < 4; i++) d = carve(d, cb(at(p, -.1f, -.22f - .026f * i, -.012f), .05f, .0055f, .032f, .002f), .013f);
  PUT(ARM, d);
  V b = v(fabsf(p.x), p.y, p.z); PUT(STEEL, cyl(b, v(.036f, -.05f, -.092f), v(.036f, -.24f, -.112f), .0125f, .003f)); PUT(ARM, cyl(b, v(.036f, -.2f, -.108f), v(.036f, -.37f, -.122f), .02f, .005f));
  PUT(s >= 3 ? TRIM : ARM, mx(mx(cb2(p.x, p.z + .004f, w + .007f, w * 1.08f + .007f, w * .6f), -cb(at(p, 0, -.45f, .1f), .05f, .045f, .1f, .02f)), fabsf(l - .408f) - .014f));
  if (s >= 3) PUT(STEEL, cap(p, v(0, .03f, .09f), v(0, .1f, .16f), .02f, .002f));
}
static void foot(V p, int s, float *o) {
  PUT(SUIT, ell(at(p, 0, -.01f, 0), .055f, .06f, .058f));
  if (s <= 1) {
    float d = smin(ell(at(p, 0, -.038f, -.012f), .052f, .056f, .066f), ell(at(p, 0, -.058f, .08f), .05f, .036f, .098f), .03f); d = mx(d, -.08f - p.y); PUT(HIDE, d + .0015f * sinf(p.z * 90));
    PUT(SUIT, cb(at(p, 0, -.082f, .045f), .05f, .009f, .13f, .006f)); if (s) { PUT(ARM, mx(ell(at(p, 0, -.056f, .085f), .056f, .042f, .102f), .092f - p.z)); PUT(HIDE, mx(d - .007f, fabsf(p.z - .035f) - .012f)); } return;
  }
  float d = cb(at(p, 0, -.036f, -.03f), .064f, .046f, .072f, .022f), t = cb(at(p, 0, -.052f, .088f), .074f, .034f, .1f, .022f); t = mx(t, p.y * .87f + p.z * .5f - .022f); t = mx(t, fabsf(p.x) * .75f + p.z * .66f - .148f);
  d = smin(d, t, .012f); for (int i = 0; i < 3; i++) d = carve(d, line(p.z - .035f - .042f * i + .1f * fabsf(p.x), .0032f), .009f);
  PUT(ARM, d); PUT(s >= 3 ? TRIM : STEEL, mx(mx(t - .006f, .152f - p.z), -.07f - p.y));
  float so = cb(at(p, 0, -.079f, .045f), .07f, .012f, .145f, .008f); so = mx(so, fabsf(p.x) * .75f + p.z * .66f - .15f); PUT(SUIT, carve(so, sinf(p.z * 210) * .01f - .002f, .006f));
  PUT(STEEL, cyl(p, v(-.075f, -.005f, 0), v(.075f, -.005f, 0), .02f, .005f));
}

// ---- burden and weapons ----
static void stack(V a, V from, V to, float r, float *o, int trim) {
  V dir = sub(to, from); float l = len(dir); dir = v(dir.x / l, dir.y / l, dir.z / l); float t = dot(sub(a, from), dir), d = cyl(a, from, to, r, .004f);
  V in = v(to.x - dir.x * .07f, to.y - dir.y * .07f, to.z - dir.z * .07f), out = v(to.x + dir.x * .05f, to.y + dir.y * .05f, to.z + dir.z * .05f); d = mx(d, -cyl(a, in, out, r * .72f, 0)); d = mx(d, t + .9f * (a.z - from.z - dir.z * t) - l + .012f);
  PUT(STEEL, d); for (int i = 0; i < 2; i++) { float q = l * (.42f + .3f * i); PUT(trim ? TRIM : ARM, mx(cyl(a, from, to, r + .007f, .003f), fabsf(t - q) - .009f)); }
  V e = v(in.x + dir.x * .012f, in.y + dir.y * .012f, in.z + dir.z * .012f); PUT(GLOW, cyl(a, in, e, r * .74f, 0));
}
static void pack(V p, int s, float *o) {
  V a = v(fabsf(p.x), p.y, p.z); float d = cb(at(p, 0, .2f, -.245f), .155f, .15f, .065f, .035f); d = mx(d, .3f * p.y - .95f * p.z - .37f);
  for (int i = 0; i < 5; i++) d = carve(d, cb(at(p, 0, .1f + i * .034f, -.31f), .062f, .006f, .05f, .002f), .02f); d = carve(d, line(a.x - .085f, .003f), .008f);
  PUT(ARM, d); PUT(SUIT, cb(at(p, 0, .2f, -.16f), .1f, .11f, .05f, .01f));
  PUT(s > 1 ? TRIM : ARM, cb(at(p, 0, .345f, -.24f), .12f, .014f, .06f, .008f));
  PUT(STEEL, cyl(a, v(.165f, .09f, -.235f), v(.165f, .28f, -.235f), .038f, .012f)); PUT(HIDE, mx(cyl(a, v(.165f, .09f, -.235f), v(.165f, .28f, -.235f), .042f, .0f), fabsf(fabsf(p.y - .185f) - .05f) - .01f));
  PUT(SUIT, hose(a, v(.165f, .28f, -.235f), v(.1f, .38f, -.16f), .014f));
  stack(a, v(.1f, .3f, -.262f), v(.15f, .58f + .06f * (s > 1), -.345f), .034f, o, s > 1); if (s > 1) stack(a, v(.038f, .3f, -.27f), v(.055f, .53f, -.35f), .026f, o, 1);
}
static float nick(V p) { return .009f * ss(.74f, .84f, nz(v(0, p.y, 0), 27)) + .0016f * nz(v(0, p.y, 0), 90); }
static void sword(V p, int s, float *o) {
  float ax = fabsf(p.x);
  if (s == 0) {
    const float q[7][2] = {{-.02f, .04f}, {.022f, .04f}, {.03f, .5f}, {.052f, .64f}, {.045f, .73f}, {.005f, .79f}, {-.02f, .7f}}; float k = poly(q, 7, p.x, p.y) + nick(p) * (p.x > 0) * .8f;
    PUT(STEEL, mx(ext(k, p.z, .006f, .003f), (k + 4.2f * fabsf(p.z) - .002f) * .23f)); PUT(CLOTH, cap(p, v(0, .045f, 0), v(0, -.11f, 0), .0165f, .0175f) - .002f * sinf(p.y * 260 + p.x * 90)); return;
  }
  if (s == 1) {
    const float q[8][2] = {{-.04f, .08f}, {.042f, .08f}, {.05f, .3f}, {.062f, .62f}, {.066f, .8f}, {.02f, .92f}, {-.034f, .86f}, {-.04f, .5f}}; float k = poly(q, 8, p.x, p.y) + nick(p) * (p.x > 0);
    float d = mx(ext(k, p.z, .009f, .004f), (k + 3.2f * fabsf(p.z) - .002f) * .3f); for (int i = 0; i < 3; i++) d = mx(d, -(sqrtf((p.x + .014f) * (p.x + .014f) + (p.y - .2f - i * .075f) * (p.y - .2f - i * .075f)) - .012f)); PUT(STEEL, d);
    PUT(ARM, cb(at(p, 0, .068f, 0), .075f, .018f, .022f, .01f));
  } else if (s == 2) {
    const float q[7][2] = {{-.05f, .1f}, {.05f, .1f}, {.062f, .55f}, {.07f, .82f}, {.0f, .97f}, {-.05f, .84f}, {-.046f, .5f}}; float k = poly(q, 7, p.x, p.y) + nick(p) + .012f * (p.x < 0) * mx(0, sinf(p.y * 70)) * ss(.2f, .3f, p.y);
    float d = mx(ext(k, p.z, .012f, .005f), (k + 2.7f * fabsf(p.z) - .002f) * .35f), ch = mx(ax - .0105f, fabsf(p.y - .4f) - .24f); d = mx(d, -mx(ch, .0045f - fabsf(p.z))); PUT(STEEL, d); PUT(GLOW, mx(ch - .001f, fabsf(p.z) - .005f));
    float g = cb(at(p, 0, .075f, 0), .105f, .03f, .034f, .014f); g = carve(g, line(ax - .06f, .003f), .006f); PUT(ARM, g); PUT(STEEL, cap(v(ax, p.y, p.z), v(.095f, .08f, 0), v(.135f, .135f, 0), .017f, .002f));
  } else {
    const float q[9][2] = {{-.07f, .16f}, {.07f, .16f}, {.082f, .4f}, {.092f, .95f}, {.102f, 1.18f}, {.03f, 1.38f}, {-.03f, 1.3f}, {-.085f, 1.1f}, {-.075f, .5f}}; float k = poly(q, 9, p.x, p.y) + nick(p) * 1.3f;
    float d = mx(ext(k, p.z, .016f, .006f), (k + 2.4f * fabsf(p.z) - .002f) * .38f); PUT(STEEL, d);
    float sp = cb(at(p, 0, .5f, 0), .038f, .4f, .025f, .016f); sp = mx(sp, ax + .35f * (p.y - .9f) * (p.y > .8f) - .038f); for (int i = 0; i < 9; i++) { V w = rz(at(p, 0, .24f + i * .072f, 0), .45f); float sl = cb2(w.x, w.y, .021f, .009f, .004f); sp = mx(sp, -mx(sl, .014f - fabsf(p.z))); PUT(GLOW, mx(sl - .001f, fabsf(p.z) - .0155f)); } PUT(ARM, sp);
    float g = cb(at(p, 0, .115f, 0), .15f, .042f, .046f, .02f); g = carve(g, line(ax - .085f, .003f), .008f); for (int i = -1; i <= 1; i++) g = carve(g, cb(at(p, 0, .115f + i * .02f, 0), .06f, .0045f, .1f, .002f), .012f); PUT(ARM, g); PUT(TRIM, cb(at(p, 0, .163f, 0), .085f, .011f, .038f, .007f));
    V b = v(ax, p.y, p.z); PUT(STEEL, cap(b, v(.14f, .11f, 0), v(.215f, .2f, 0), .025f, .002f)); PUT(STEEL, cap(b, v(.14f, .11f, 0), v(.2f, .06f, 0), .02f, .002f));
  }
  float gl = s == 3 ? .36f : .1f; PUT(HIDE, cyl(p, v(0, .07f, 0), v(0, -gl, 0), .0175f, .002f) - .0022f * sinf(p.y * 230 + atan2f(p.x, p.z))); PUT(s == 3 ? TRIM : ARM, cb(at(p, 0, -gl - .014f, 0), .026f, .02f, .026f, .012f)); if (s == 3) PUT(STEEL, cap(p, v(0, -gl - .02f, 0), v(0, -gl - .1f, 0), .018f, .001f));
}
static void shield(V p, int s, float *o) {
  p = at(p, 0, 0, .075f); float ax = fabsf(p.x);
  PUT(HIDE, cap(p, v(-.06f, 0, -.06f), v(.06f, 0, -.06f), .012f, .012f)); PUT(SUIT, cap(v(ax, p.y, p.z), v(.06f, 0, -.06f), v(.075f, 0, .0f), .011f, .011f));
  if (s == 1) { // a car door's worth of scrap
    const float q[7][2] = {{-.2f, .27f}, {.13f, .31f}, {.21f, .22f}, {.2f, -.2f}, {.09f, -.33f}, {-.15f, -.3f}, {-.215f, -.12f}}; float z = p.z + p.x * p.x * .9f, k = poly(q, 7, p.x, p.y) + .006f * nz(p, 30); PUT(ARM, ext(k, z + .004f * nz(p, 9), .009f, .005f));
    V w = rz(at(p, .02f, .09f, 0), .12f); PUT(STEEL, cb(v(w.x, w.y, z - .014f), .19f, .021f, .008f, .005f)); w = rz(at(p, -.02f, -.13f, 0), -.09f); PUT(STEEL, cb(v(w.x, w.y, z - .014f), .19f, .021f, .008f, .005f));
    w = rz(at(p, -.09f, -.02f, 0), .3f); PUT(ARM, cb(v(w.x, w.y, z - .011f), .075f, .06f, .007f, .006f)); for (int i = 0; i < 3; i++) for (int j = 0; j < 2; j++) PUT(STEEL, rivet(v(p.x, p.y, z), -.15f + i * .15f, j ? .09f - .018f * (1 - i) : -.13f + .012f * (1 - i), .024f, .01f)); return;
  }
  const float q[7][2] = {{-.21f, .36f}, {.21f, .36f}, {.255f, .22f}, {.225f, -.2f}, {0, -.5f}, {-.225f, -.2f}, {-.255f, .22f}}; float z = p.z + p.x * p.x * 1.5f, k = poly(q, 7, p.x, p.y);
  float d = ext(k, z, .011f, .006f); d = carve(d, mx(line(p.y - .2f, .003f), k + .03f), .006f); PUT(ARM, d); PUT(TRIM, mx(ext(k, z, .021f, .01f), -(k + .026f)));
  for (int i = 0; i < 3; i++) { float x = i * .066f, lo = -.32f + .075f * i, w = .0125f * cl((p.y - lo) / .055f + .08f, 0, 1); PUT(STEEL, mx(mx(fabsf(ax - x) - w, fabsf(z - .017f) - .011f), mx(p.y - .3f, lo - p.y)) * .9f); }
  for (int i = 0; i < 2; i++) PUT(STEEL, cb(v(p.x, p.y - .17f + i * .22f, z - .014f), .18f - .02f * i, .011f, .009f, .005f)); PUT(ARM, mx(ell(v(p.x, p.y - .06f, z - .02f), .062f, .062f, .045f), -z)); PUT(STEEL, cap(v(p.x, p.y, z), v(0, .06f, .05f), v(0, .06f, .115f), .02f, .002f));
}

static void part(int id, V p, float *o) {
  for (int i = 0; i < M; i++) o[i] = 1e3f;
  int k = id / 10, s = id % 10;
  switch (k) {
    case 0: torso(p, s, o); break; case 1: hips(p, s, o); break; case 2: head(p, s, o); break; case 3: shoulder(p, s, o); break; case 4: upper(p, s, o); break; case 5: fore(p, s, o); break;
    case 6: hand(p, s, o); break; case 7: thigh(p, s, o); break; case 8: shin(p, s, o); break; case 9: foot(p, s, o); break; case 10: pack(p, s, o); break; case 11: sword(p, s, o); break; case 12: shield(p, s, o); break;
  }
  // years of blows: shallow dents and chipped edges
  float n = nz(p, 24) - .5f, c = ss(.7f, .85f, nz(p, 62));
  o[ARM] += .0017f * n + .0013f * c; if (k != 11) o[STEEL] += .0008f * n; o[TRIM] += .0008f * n; o[HIDE] += .003f * n; o[BONE] += .002f * n;
}
void field(int id, int m, const float *org, float h, int nx, int ny, int nz_, float *out) {
#pragma omp parallel for schedule(dynamic)
  for (int i = 0; i < nx; i++) for (int j = 0; j < ny; j++) for (int k = 0; k < nz_; k++) { float o[M]; part(id, v(org[0] + i * h, org[1] + j * h, org[2] + k * h), o); out[((long)i * ny + j) * nz_ + k] = o[m]; }
}
static float dm(int id, int m, V p) { float o[M]; part(id, p, o); return m >= 0 ? o[m] : mn(mn(mn(o[0], o[1]), mn(o[2], o[4])), mn(mn(o[5], o[6]), mn(o[7], o[3]))); }
/** Snap points to the surface; write normals, occlusion and edge wear (-1 hollow .. 1 sharp edge). */
void finish(int id, int m, int n, float *pos, float *nor, float *aux) {
#pragma omp parallel for schedule(dynamic, 64)
  for (int i = 0; i < n; i++) {
    V p = v(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]), g = v(0, 1, 0); const float e = .0009f;
    for (int k = 0; k < 3; k++) {
      g = v(dm(id, m, v(p.x + e, p.y, p.z)) - dm(id, m, v(p.x - e, p.y, p.z)), dm(id, m, v(p.x, p.y + e, p.z)) - dm(id, m, v(p.x, p.y - e, p.z)), dm(id, m, v(p.x, p.y, p.z + e)) - dm(id, m, v(p.x, p.y, p.z - e)));
      float l = len(g); if (l < 1e-9f) break; float slope = l / (2 * e); g = v(g.x / l, g.y / l, g.z / l); if (k == 2) break; float d = cl(dm(id, m, p) / mx(slope, .4f), -.0015f, .0015f); p = v(p.x - g.x * d, p.y - g.y * d, p.z - g.z * d);
    }
    V t = fabsf(g.y) < .9f ? v(g.z, 0, -g.x) : v(0, -g.z, g.y); float tl = len(t); t = v(t.x / tl, t.y / tl, t.z / tl); V b = v(g.y * t.z - g.z * t.y, g.z * t.x - g.x * t.z, g.x * t.y - g.y * t.x);
    float ao = 0, wsum = 0, ed = 0;
    for (int r = 0; r < 14; r++) {
      float a = r * 2.39996f, c = 1 - (r + .5f) / 14 * .85f, sn = sqrtf(1 - c * c); V d = v(g.x * c + (t.x * cosf(a) + b.x * sinf(a)) * sn, g.y * c + (t.y * cosf(a) + b.y * sinf(a)) * sn, g.z * c + (t.z * cosf(a) + b.z * sinf(a)) * sn);
      float open = 1, s = .004f; for (int k = 0; k < 9 && s < .12f; k++) { float q = dm(id, -1, v(p.x + g.x * .0015f + d.x * s, p.y + g.y * .0015f + d.y * s, p.z + g.z * .0015f + d.z * s)); open = mn(open, mx(0, 3.2f * q / s + s * 2.2f)); s += mx(q, .005f); if (open <= .01f) break; }
      ao += cl(open, 0, 1) * c; wsum += c;
    }
    for (int r = 0; r < 8; r++) { float a = r * .7854f, h = r % 2 ? .0045f : .008f; ed += dm(id, m, v(p.x + (t.x * cosf(a) + b.x * sinf(a)) * h, p.y + (t.y * cosf(a) + b.y * sinf(a)) * h, p.z + (t.z * cosf(a) + b.z * sinf(a)) * h)) / h; }
    pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; nor[i * 3] = g.x; nor[i * 3 + 1] = g.y; nor[i * 3 + 2] = g.z; aux[i * 2] = ao / wsum; aux[i * 2 + 1] = cl(ed / 8 * 2.6f, -1, 1);
  }
}
