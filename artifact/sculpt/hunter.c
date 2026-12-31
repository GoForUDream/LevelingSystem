// The hero, the Ashbearer: a masked, lean fighter whose hair turns to ash as he grows, with two blades of iron and bone. Original design. Same bones and conventions as sculpt.c.
// Stage 0 is a poor fighter in worn cloth, 1 a seasoned one in lamellar, 2 the master in black plate with bone ribs.
#include "forge.h"
static inline float fold(V p, float f) { return .55f * sinf(p.x * f + 3 * sinf(p.y * f * .45f)) * .5f + (nz(p, f * .42f) - .5f); }
// a tapering curl from a over b to c
static float curl(V p, V a, V b, V c, float r, float e) {
  float d = 1e3f; V q = a; float rq = r;
  for (int i = 1; i <= 5; i++) { float t = i / 5.f, u = 1 - t; V n = v(u * u * a.x + 2 * u * t * b.x + t * t * c.x, u * u * a.y + 2 * u * t * b.y + t * t * c.y, u * u * a.z + 2 * u * t * b.z + t * t * c.z); float rn = mixf(r, e, t * t); d = mn(d, cap(p, q, n, rq, rn)); q = n; rq = rn; }
  return d;
}

// ---- head ----
static float face(V p) {
  V a = v(fabsf(p.x), p.y, p.z); float d = ell(at(p, 0, .152f, -.012f), .073f, .096f, .09f);
  d = smin(d, cap(p, v(0, .098f, .018f), v(0, .05f, .052f), .052f, .021f), .045f); d = smin(d, cap(a, v(.058f, .1f, -.005f), v(.018f, .052f, .045f), .016f, .012f), .035f);
  d = smin(d, ell(at(a, .046f, .117f, .047f), .024f, .02f, .024f), .025f); d = smin(d, cap(a, v(.01f, .17f, .075f), v(.046f, .171f, .055f), .009f, .009f), .018f);
  d = smax(d, -ell(at(a, .031f, .148f, .094f), .021f, .011f, .02f), .01f);
  return smin(d, cap(p, v(0, .16f, .077f), v(0, .119f, .097f), .0058f, .0068f), .016f);
}
static void head(V p, int s, float *o) {
  V a = v(fabsf(p.x), p.y, p.z); float f = face(p);
  float skin = smin(f, cyl(p, v(0, -.09f, -.012f), v(0, .08f, -.012f), .047f, .01f), .03f); skin = mn(skin, smax(ell(at(ry(at(a, .074f, .14f, -.012f), .35f), 0, 0, 0), .008f, .028f, .017f), -ell(at(a, .083f, .143f, -.004f), .005f, .015f, .009f), .003f)); PUT(SKIN, skin);
  // eyes: narrow, the upper lid heavy, the outer corner a little higher
  float tilt = p.y - .1475f - .12f * (a.x - .031f); PUT(BONE, mx(ell(at(a, .031f, .1475f, .0715f), .0155f, .0135f, .0145f), fabsf(tilt) - .0053f)); PUT(SUIT, mx(ell(at(a, .0302f, .1488f, .0835f), .0078f, .0078f, .0044f), fabsf(tilt) - .0053f));
  PUT(SKIN, mx(fabsf(ell(at(a, .031f, .1475f, .0715f), .0172f, .0155f, .0165f)) - .0018f, .0036f - tilt)); PUT(HAIR, mx(fabsf(ell(at(a, .031f, .1475f, .0715f), .0182f, .0165f, .0175f)) - .0014f, fabsf(tilt - .0044f) - .0016f));
  PUT(HAIR, cap(a, v(.013f, .1645f, .0875f), v(.034f, .1725f, .083f), .0031f, .0029f)); PUT(HAIR, cap(a, v(.034f, .1725f, .083f), v(.055f, .1705f, .063f), .0029f, .001f));
  if (s < 2) { // scarf drawn over nose and mouth
    float m = f - .0055f - .0022f * sinf(p.y * 210 + 9 * a.x + 2 * sinf(p.x * 50)); m = smin(m, cyl(p, v(0, -.05f, -.008f), v(0, .06f, -.008f), .058f, .01f), .03f) ; PUT(CLOTH, mx(fabsf(m) - .003f, mx(p.y - .1285f - .02f * ss(.03f, .0f, a.x) + .18f * mx(0, a.x - .035f), -.05f - p.y)));
  } else { // half mask of black iron
    float m = f - .006f; m = carve(m, mx(line(a.x - .02f - .25f * (.11f - p.y), .0014f), p.y - .1f), .004f); m = carve(m, mx(line(p.y - .083f - .35f * a.x, .0014f), .018f - a.x), .004f);
    PUT(ARM, mx(m, mx(p.y - .1255f - .014f * ss(.028f, .0f, a.x) + .3f * mx(0, a.x - .03f), .012f - p.z))); PUT(BONE, mx(mx(fabsf(f - .008f) - .003f, fabsf(p.y - .121f - .014f * ss(.028f, .0f, a.x) + .3f * mx(0, a.x - .03f)) - .0032f), .02f - p.z));
    PUT(CLOTH, mx(fabsf(cyl(p, v(0, -.07f, -.01f), v(0, .055f, -.01f), .056f, .01f)) - .003f, p.y - .05f));
  }
  // hair: worn loose to the shoulders, parted far to one side; the long fringe falls across the left eye, one lock of it gone white
  float cp = ell(at(p, 0, .157f, -.018f), .083f, .101f, .099f), front = .213f - .1f * ss(.03f, -.02f, p.z) - .06f * ss(-.02f, -.07f, p.z), part = p.x + .026f;
  float comb = part / (.02f + mx(0, .262f - p.y) + .35f * mx(0, p.z + .12f)); cp += .0016f * sinf(comb * 34) + .0008f * sinf(comb * 83); PUT(HAIR, mx(cp, front - p.y));
  static const float F[16][8] = { // root x, y, z; tip x, y, z; bulge, width
    {-.022f, .243f, .046f, .004f, .176f, .103f, .024f, .0125f}, {-.02f, .245f, .044f, .017f, .142f, .107f, .028f, .0135f}, {-.016f, .247f, .04f, .046f, .104f, .102f, .03f, .0145f}, {-.012f, .248f, .036f, .06f, .078f, .09f, .032f, .0145f},
    {-.006f, .248f, .03f, .076f, .05f, .07f, .032f, .0145f}, {0, .247f, .022f, .088f, .012f, .046f, .032f, .0145f}, {.01f, .245f, .012f, .094f, -.02f, .024f, .03f, .015f}, {.02f, .242f, 0, .099f, -.04f, .0f, .026f, .0155f},
    {-.03f, .243f, .044f, -.045f, .19f, .094f, .018f, .0105f}, {-.032f, .243f, .04f, -.064f, .165f, .08f, .02f, .0115f}, {-.034f, .243f, .034f, -.08f, .118f, .06f, .024f, .0125f}, {-.036f, .242f, .026f, -.09f, .07f, .042f, .026f, .0135f},
    {-.038f, .24f, .016f, -.095f, .018f, .026f, .026f, .0145f}, {-.04f, .238f, .004f, -.099f, -.03f, .004f, .024f, .0155f}, {.005f, .254f, .01f, .074f, .168f, .05f, .036f, .011f}, {-.032f, .252f, .01f, -.084f, .172f, .042f, .034f, .0105f}};
  float h = 1e3f;
  for (int i = 0; i < 16; i++) { const float *q = F[i]; V r = v(q[0], q[1], q[2]), c = v(q[3], q[4], q[5]), b = v(mixf(r.x, c.x, .6f) * 1.3f, r.y + .004f, mixf(r.z, c.z, .62f) + q[6]); h = smin(h, curl(p, r, b, c, q[7], .0006f), .0035f); }
  for (int layer = 0; layer < 2; layer++) for (int i = 0; i < 11; i++) { // the back, in two uneven layers
    float t = (i - 5) / 5.f, a = 3.1416f + t * 1.5f, w = sinf(i * 2.3f + layer * 1.7f), r0 = layer ? .118f : .108f; V tip = v(sinf(a) * r0 + .012f * w, (layer ? .07f : -.035f) - .028f * fabsf(w) - .012f * s * (1 - layer), cosf(a) * r0 - .02f - .012f * w);
    h = smin(h, curl(p, v(-.012f + .05f * sinf(a), .245f - .02f * layer, -.03f + .045f * cosf(a)), v(sinf(a) * .128f, .2f, cosf(a) * .124f - .02f), tip, layer ? .0165f : .0185f, .0008f), .005f); }
  PUT(HAIR, h + .0007f * sinf(p.x * 420 + 30 * p.y));
  PUT(BONE, curl(p, v(-.019f, .249f, .044f), v(.052f, .254f, .112f), v(.031f, .112f, .1125f), .0088f, .0006f));
}

// ---- trunk ----
static float torsoBody(V p) {
  V a = v(fabsf(p.x), p.y, p.z); float d = ell(at(p, 0, .215f, -.004f), .15f, .19f, .098f); d = smin(d, ell(at(p, 0, -.03f, 0), .112f, .2f, .084f), .07f); d = smin(d, cap(a, v(.04f, .345f, -.012f), v(.17f, .325f, -.004f), .052f, .054f), .06f);
  d = smin(d, ell(at(a, .065f, .24f, .045f), .075f, .055f, .05f), .03f); return smin(d, ell(at(a, .085f, .2f, -.06f), .06f, .1f, .04f), .04f);
}
static void scarf(V p, int s, float *o) {
  float r = sqrtf(p.x * p.x + p.z * p.z * 1.1f), y = p.y - .385f + .25f * p.z, d = sqrtf((r - .083f) * (r - .083f) + y * y * .62f) - .03f - .0045f * sinf(y * 190 + 3 * sinf(atan2f(p.x, p.z) * 3)) - .006f * fold(p, 40); PUT(CLOTH, d * .8f);
}
static void torso(V p, int s, float *o) {
  V a = v(fabsf(p.x), p.y, p.z); float b = torsoBody(p), low = -.18f - p.y; PUT(SKIN, cyl(p, v(0, .3f, -.01f), v(0, .5f, -.004f), .048f, .01f));
  if (s == 0) { // a wrapped tunic, washed thin
    float c = b - .009f - .007f * fold(p, 34) * ss(.34f, .2f, p.y), edge = p.x * .62f + (p.y - .2f) * .5f; PUT(SKIN, mx(b, .2f - p.y)); c = mx(c, -mx(mx(-p.z, .24f - p.y), a.x - .23f * (p.y - .24f))); PUT(CLOTH, mx(c, low)); PUT(SUIT, mx(mx(fabsf(b - .013f) - .005f, fabsf(edge) - .011f), mx(-p.z, p.y - .33f)));
    PUT(HIDE, mx(mx(fabsf(b - .016f) - .005f, fabsf(p.x * .8f - (p.y - .16f) * .6f) - .015f), low)); PUT(STEEL, cb(at(p, .05f, .23f, .125f), .02f, .013f, .008f, .005f));
  } else if (s == 1) { // coat with a chest of small plates
    float c = b - .011f - .0035f * fold(p, 30); c = carve(c, mx(line(a.x - .1f - .1f * (p.y - .1f), .0016f), p.y - .3f), .003f); PUT(SUIT, mx(c, low));
    float row = (p.y + .06f) / .037f, ri = floorf(row), fx = p.x + (((int)ri & 1) ? .016f : 0), cx = fx - .032f * floorf(fx / .032f + .5f), cy = (row - ri) * .037f - .0185f, pl = cb2(cx, cy, .0148f, .02f, .005f), sh = b - .021f - .13f * (.02f - cy) * .25f;
    float area = mx(a.x - .118f + .12f * mx(0, .1f - p.y), mx(p.y - .315f + .5f * mx(0, .06f - a.x), -.06f - p.y)); PUT(ARM, mx(mx(mx(sh, -(b - .012f)), pl), mx(area, -p.z)));
    PUT(HIDE, mx(mx(fabsf(b - .022f) - .005f, fabsf(p.x * .8f - (p.y - .16f) * .6f) - .013f), low)); PUT(HIDE, mx(mx(fabsf(b - .02f) - .005f, fabsf(p.y + .085f) - .014f), -1)); PUT(BONE, cb(at(p, .062f, .25f, .13f), .013f, .021f, .008f, .006f));
  } else { // black plate closed around the ribs
    float c = b - .016f; c = mx(c, dot(a, v(.36f, .1f, .925f)) - .128f); c = carve(c, mx(line(p.y - .15f - .3f * a.x, .0018f), .012f - a.x), .005f); c = carve(c, mx(line(a.x - .012f, .0016f), -p.z), .006f); c = carve(c, mx(line(p.y + .03f - .3f * a.x, .0016f), -1), .005f); PUT(ARM, mx(c, low)); PUT(SUIT, mx(b - .009f, low));
    for (int i = 0; i < 4; i++) { float y = .275f - i * .052f, w = .0105f * ss(.165f - .012f * i, .05f, a.x) + .001f; PUT(BONE, mx(mx(fabsf(c - .005f) - .0065f, fabsf(p.y - y - .42f * a.x + 1.7f * a.x * a.x) - w), mx(.019f - a.x, a.x - .16f + .012f * i))); }
    PUT(GLOW, mx(mx(fabsf(c + .002f) - .003f, a.x - .0042f), mx(-p.z, fabsf(p.y - .15f) - .13f)));
    for (int i = 0; i < 6; i++) PUT(BONE, cap(p, v(0, .3f - i * .062f, -.112f + .008f * abs(i - 1)), v(0, .275f - i * .062f, -.15f + .006f * i), .012f, .0015f));
    float r = sqrtf(p.x * p.x + 1.1f * p.z * p.z), w = fabsf(r - .088f - .42f * (p.y - .33f)) - .006f, top = .455f - .11f * ss(.02f, .1f, p.z); PUT(ARM, mx(mx(w, p.y - top), .32f - p.y));
  }
  if (s < 2) scarf(p, s, o);
}
static void hips(V p, int s, float *o) {
  V a = v(fabsf(p.x), p.y, p.z); float b = smin(ell(at(p, 0, .01f, 0), .118f, .13f, .092f), cap(a, v(.08f, -.03f, 0), v(.09f, -.1f, 0), .075f, .07f), .04f); PUT(SUIT, b);
  float e = (sqrtf(p.x * p.x / (.135f * .135f) + p.z * p.z / (.108f * .108f)) - 1) * .115f; PUT(CLOTH, mx(fabsf(e) - .012f - .003f * sinf(p.y * 170 + p.x * 14), fabsf(p.y - .1f) - .045f)); PUT(HIDE, mx(fabsf(e - .012f) - .006f, fabsf(p.y - .1f - .1f * p.x) - .014f)); PUT(s == 2 ? BONE : STEEL, cb(at(p, 0, .1f, .126f), .02f, .02f, .008f, .007f));
  float t = cl((.09f - p.y) / .4f, 0, 1); PUT(CLOTH, mx(mx(fabsf(p.z - .118f - .05f * t - .008f * sinf(p.x * 110) * t) - .004f, fabsf(p.x + .055f + .03f * t) - .024f), mx(p.y - .1f, -.2f - .03f * nz(p, 60) - p.y)));
  PUT(HIDE, cb(ry(at(p, .125f, .06f, .055f), 1.f), .03f, .035f, .02f, .01f));
}
static void shoulder(V p, int s, float *o) {
  float u = -p.x; int n = s == 0 ? 2 : s == 1 ? 5 : 5; float r = s == 0 ? .07f : s == 1 ? .086f : .092f;
  for (int i = 0; i < n; i++) { // overlapping bands, hanging free of the arm
    float dy = .036f * i, e = ell(v(u - .008f - .011f * i, p.y + dy * .55f, p.z), r + .004f * i, r * .92f, r * 1.02f + .003f * i), hi = i == 0 ? .062f : .02f - dy + .012f, lo = .0f - dy - .02f, hole = .052f - sqrtf((u - .008f - .011f * i) * (u - .008f - .011f * i) + p.z * p.z) - (p.y > lo + .03f); float d = mx(mx(mx(fabsf(e) - .0045f, mx(p.y - hi, lo - p.y)), -.03f - u - .02f * (i == 0)), hole); PUT(ARM, d); PUT(s == 2 ? BONE : HIDE, mx(mx(fabsf(e) - .0065f, fabsf(p.y - lo - .003f) - .0038f), mx(hole, -.03f - u)));
    if (i && s) for (int k = -2; k <= 2; k++) PUT(HIDE, mx(mx(fabsf(e - .004f) - .003f, fabsf(p.z - k * .034f) - .0035f), mx(p.y - lo - .03f, lo + .006f - p.y)) + (u < 0 ? .1f : 0));
  }
  if (s == 2) { V q = v(u, p.y, p.z); const float w[6][2] = {{-.03f, .085f}, {.055f, .085f}, {.12f, .125f}, {.185f, .235f}, {.1f, .175f}, {.02f, .135f}}; PUT(BONE, mx(ext(poly(w, 6, q.x, q.y), q.z + .012f, .0055f, .004f), -1)); const float w2[5][2] = {{.03f, .05f}, {.09f, .045f}, {.15f, .075f}, {.205f, .145f}, {.11f, .1f}}; PUT(BONE, ext(poly(w2, 5, q.x, q.y), q.z - .05f, .0045f, .003f)); PUT(BONE, ext(poly(w2, 5, q.x, q.y), q.z + .07f, .0045f, .003f)); }
}

// ---- limbs ----
static void upper(V p, int s, float *o) { float c = cap(p, v(0, 0, 0), v(0, -.29f, 0), .052f, .04f); c = smin(c, ell(at(p, 0, -.11f, 0), .047f, .085f, .05f), .03f); if (s == 0) { PUT(SKIN, c); PUT(CLOTH, mx(c - .011f - .009f * fold(p, 45), -.17f - .02f * nz(p, 60) - p.y)); } else { PUT(SUIT, c - .004f - .003f * fold(p, 60)); if (s == 2) PUT(ARM, mx(mx(c - .012f, fabsf(p.y + .19f) - .045f), -p.z - .025f)); PUT(HIDE, mx(c - .01f, fabsf(p.y + .15f) - .008f)); } }
static void fore(V p, int s, float *o) {
  float l = -p.y, c = cap(p, v(0, 0, 0), v(0, -.27f, 0), .042f, .029f); c = smin(c, ell(at(p, 0, -.075f, 0), .043f, .075f, .043f), .03f); c = smin(c, ell(at(p, 0, .004f, 0), .043f, .045f, .043f), .02f); PUT(s ? SUIT : SKIN, c);
  if (s == 0) { PUT(CLOTH, mx(c - .0055f - .0028f * fabsf(sinf(p.y * 110 + p.x * 22 + p.z * 14)), fabsf(l - .17f) - .09f)); return; }
  float g = c - .009f; g = carve(g, line(l - .13f, .0014f), .004f); PUT(HIDE, mx(g, fabsf(l - .15f) - .1f));
  float an = atan2f(p.x, p.z); if (s == 1) { float k = an - .52f * floorf(an / .52f + .5f); PUT(ARM, mx(mx(c - .0155f, fabsf(l - .15f) - .085f), fabsf(k) * .05f - .0085f)); PUT(HIDE, mx(c - .018f, mn(fabsf(l - .1f), fabsf(l - .2f)) - .006f)); }
  else { float d = mx(cb2(p.x, p.z, .053f - .07f * l + .008f, .055f - .07f * l + .008f, .03f), fabsf(l - .145f) - .11f); d = carve(d, line(l - .09f - .2f * p.z, .0016f), .005f); d = carve(d, line(l - .17f - .2f * p.z, .0016f), .005f); PUT(ARM, d); const float w[5][2] = {{.04f, -.21f}, {.045f, -.05f}, {.095f, .055f}, {.085f, -.04f}, {.06f, -.16f}}; PUT(BONE, ext(poly(w, 5, p.z, p.y), p.x, .0045f, .003f)); PUT(GLOW, mx(mx(fabsf(d - .0005f) - .002f, fabsf(p.x) - .0022f), mx(p.z, fabsf(l - .15f) - .07f))); }
}
static void hand(V p, int s, float *o) { // 0 fist round the hilt, 1 open, fingers along -y
  if (s == 0) { float d = cb(at(p, 0, 0, .008f), .029f, .04f, .03f, .014f); for (int i = -1; i <= 1; i++) d = carve(d, mx(line(p.y - i * .0195f, .0015f), -p.z), .007f); PUT(HIDE, mn(d, cap(p, v(.025f, .03f, -.002f), v(.01f, .042f, .04f), .0125f, .0105f))); PUT(HIDE, cap(p, v(0, 0, 0), v(0, 0, -.05f), .028f, .03f)); for (int i = 0; i < 4; i++) PUT(ARM, cb(at(p, 0, -.029f + i * .0195f, .038f), .02f, .008f, .005f, .003f)); return; }
  float d = cb(at(p, 0, -.045f, 0), .036f, .042f, .0145f, .012f); static const float L[4] = {.068f, .08f, .076f, .06f};
  for (int i = 0; i < 4; i++) { float x = -.0275f + i * .0183f; V a = v(x, -.08f, 0), b = v(x * 1.12f, -.08f - L[i] * .55f, .008f), c = v(x * 1.15f, -.08f - L[i], .028f); d = smin(d, mn(cap(p, a, b, .0095f, .0085f), cap(p, b, c, .0085f, .0068f)), .006f); }
  V m = v(.05f, -.07f, .02f); d = smin(d, mn(cap(p, v(.026f, -.02f, .004f), m, .0125f, .0105f), cap(p, m, v(.052f, -.102f, .03f), .0105f, .008f)), .01f); PUT(HIDE, mn(d, cap(p, v(0, .03f, 0), v(0, -.02f, 0), .03f, .028f))); PUT(ARM, cb(at(p, 0, -.05f, -.014f), .026f, .03f, .006f, .005f));
}
static void thigh(V p, int s, float *o) { // outside = -x; carries its half of the split coat
  float l = -p.y, c = cap(p, v(0, 0, 0), v(0, -.43f, 0), .078f, .052f); c = smin(c, ell(at(p, 0, -.14f, .012f), .072f, .14f, .072f), .04f); PUT(SUIT, c - .006f - .006f * fold(p, 36));
  PUT(HIDE, mx(c - .014f, fabsf(l - .24f + .15f * p.x) - .011f));
  float an = atan2f(-p.x, p.z), r = sqrtf(p.x * p.x + p.z * p.z), t = cl((l + .09f) / .55f, 0, 1), R = .1f + .085f * t + .014f * t * sinf(an * 8 + 2 * sinf(l * 9)) + .01f * (nz(p, 15) - .5f), hem = (s == 0 ? .2f : s == 1 ? .46f : .53f) + .035f * sinf(an * 5) + .05f * nz(v(an * 2.2f, 0, 0), 5) + .025f * nz(v(an * 9, 0, 0), 5);
  float side = mx(-.75f - .15f * t - an, an - 2.75f) * .1f; PUT(CLOTH, mx(mx(fabsf(r - R) - .0045f, side), mx(l - hem, -.085f - l)) * .85f);
  if (s) for (int i = 0; i < (s == 1 ? 4 : 5); i++) { float y0 = -.05f + .047f * i, R2 = R + .012f - .06f * (l - y0), k = an - 1.2f; PUT(ARM, mx(mx(fabsf(r - R2) - .0045f, fabsf(l - y0 - .012f) - .026f), fabsf(k) * .12f - .085f + .006f * i)); PUT(s == 2 ? BONE : HIDE, mx(mx(fabsf(r - R2 - .001f) - .0062f, fabsf(l - y0 - .035f) - .0035f), fabsf(k) * .12f - .085f + .006f * i)); }
}
static void shin(V p, int s, float *o) {
  float l = -p.y, c = cap(p, v(0, 0, 0), v(0, -.43f, 0), .053f, .035f); c = smin(c, ell(at(p, 0, -.13f, -.018f), .046f, .11f, .046f), .03f); PUT(SUIT, c - .004f);
  if (s == 0) { PUT(CLOTH, mx(c - .009f - .0035f * fabsf(sinf(p.y * 85 + p.x * 24)), fabsf(l - .27f) - .16f)); PUT(HIDE, mx(c - .016f, mn(fabsf(l - .17f), fabsf(l - .33f)) - .007f)); return; }
  PUT(HIDE, mx(c - .011f - .003f * fold(p, 50), .1f - l)); for (int i = 0; i < 3; i++) PUT(HIDE, mx(c - .017f, fabsf(l - .16f - .09f * i) - .008f));
  float d = mx(mx(c - .02f, .6f * fabsf(p.x) + .8f * p.z - .058f + .05f * l), mx(-p.z + .006f, fabsf(l - .22f) - .17f)); d = carve(d, mx(line(fabsf(p.x) - .014f, .0016f), -1), .004f); PUT(ARM, d);
  const float k[6][2] = {{0, .085f}, {.04f, .03f}, {.034f, -.035f}, {0, -.07f}, {-.034f, -.035f}, {-.04f, .03f}}; V q = at(p, 0, .004f, .062f); q.z += q.x * q.x * 4; PUT(ARM, ext(poly(k, 6, q.x, q.y), q.z, .008f, .006f)); if (s == 2) { PUT(BONE, mx(ext(poly(k, 6, q.x, q.y), q.z, .012f, .004f), -(poly(k, 6, q.x, q.y) + .007f))); const float w[4][2] = {{.05f, -.36f}, {.062f, -.1f}, {.09f, -.02f}, {.072f, -.2f}}; PUT(BONE, ext(poly(w, 4, p.z, p.y), p.x, .004f, .003f)); }
}
static void foot(V p, int s, float *o) {
  PUT(s ? HIDE : SUIT, ell(at(p, 0, -.005f, -.004f), .042f, .06f, .046f)); float d = smin(ell(at(p, 0, -.042f, -.014f), .04f, .044f, .052f), ell(at(p, 0, -.058f, .072f), .041f, .03f, .09f), .035f); PUT(HIDE, mx(d, -.08f - p.y)); PUT(SUIT, mx(mx(d - .004f, -.088f - p.y), p.y + .07f));
  if (s) { float t = mx(d - .006f, .02f - p.z); for (int i = 0; i < 3; i++) t = carve(t, line(p.z - .05f - .03f * i, .0016f), .005f); PUT(ARM, mx(t, -.07f - p.y)); } if (s == 2) PUT(BONE, cap(p, v(0, -.055f, .13f), v(0, -.045f, .178f), .014f, .002f));
}

// ---- weapons ----
/** The twin blades, edge towards +x: the black one is broad with a notched heel, the pale one is slim and hooks forward. */
static void dagger(V p, int s, int pale, float *o) {
  static const float A[12][2] = {{-.013f, 0}, {.013f, 0}, {.024f, .09f}, {.022f, .15f}, {.01f, .19f}, {.02f, .27f}, {.031f, .45f}, {.034f, .62f}, {.027f, .8f}, {-.006f, 1}, {-.015f, .72f}, {-.01f, .38f}};
  static const float B[11][2] = {{-.011f, 0}, {.011f, 0}, {.013f, .25f}, {.017f, .5f}, {.028f, .72f}, {.047f, .89f}, {.074f, 1}, {.03f, .95f}, {.005f, .8f}, {-.008f, .55f}, {-.013f, .25f}};
  float L = s == 0 ? .27f : s == 1 ? .33f : .39f, W = s == 0 ? 1.1f : s == 1 ? 1.4f : 1.65f, q[12][2]; int n = pale ? 11 : 12;
  for (int i = 0; i < n; i++) { q[i][0] = (pale ? B : A)[i][0] * W; q[i][1] = .055f + (pale ? B : A)[i][1] * L; }
  float e = poly(q, n, p.x, p.y), h = fabsf(p.z), t = (p.y - .055f) / L; if (s == 0) e += .0025f * ss(.68f, .85f, nz(v(0, p.y, 3 * pale), 34));
  float d = mx(mx(e, h - .0058f), e * .36f + h * .93f - .0007f), mid = pale ? W * .062f * t * t * t : W * .009f * t, slot = mx(fabsf(p.x - mid + .002f) - .0024f, fabsf(t - .42f) - .27f); d = mx(d, -mx(slot, .0034f - h));
  PUT(pale ? BONE : ARM, d); if (!pale) PUT(STEEL, mx(d - .0003f, -e - .0062f)); if (s == 2) PUT(GLOW, mx(slot + .0002f, h - .0042f)); // honed edge; light in the groove
  PUT(HIDE, cap(p, v(0, .045f, 0), v(0, -.075f, 0), .0135f, .0125f)); float wr = fabsf(sinf(p.y * 110 + p.x * 60)) + fabsf(sinf(p.y * 110 - p.x * 60)); PUT(CLOTH, mx(cap(p, v(0, .04f, 0), v(0, -.068f, 0), .0155f, .0145f), (wr - 1.25f) * .008f));
  if (pale) { V r = at(p, 0, -.098f, 0); float a = sqrtf(r.x * r.x + r.y * r.y) - .019f; PUT(STEEL, sqrtf(a * a + r.z * r.z) - .0048f); PUT(STEEL, cb(at(p, .004f, .051f, 0), .025f, .006f, .013f, .004f)); }
  else { PUT(ARM, cap(p, v(0, -.078f, 0), v(0, -.108f, 0), .0165f, .004f)); PUT(ARM, cap(p, v(-.03f - .006f * s, .064f, 0), v(.034f + .006f * s, .046f, 0), .0085f, .006f)); }
}
static void polearm(V p, int s, float *o) { // for the shadows: 0 barbed pike, 1 reaper's axe
  PUT(HIDE, cap(p, v(0, -.9f, 0), v(0, 1.0f, 0), .014f, .014f)); float ax = fabsf(p.x);
  if (s == 0) { const float q[8][2] = {{0, 1.46f}, {.034f, 1.2f}, {.014f, 1.1f}, {.1f, 1.14f}, {.05f, 1.02f}, {.016f, 1.0f}, {.016f, .94f}, {0, .94f}}; PUT(STEEL, ext(poly(q, 8, ax, p.y), p.z, .008f, .006f)); }
  else { const float q[9][2] = {{.01f, .98f}, {.13f, 1.12f}, {.27f, 1.12f}, {.3f, .98f}, {.26f, .78f}, {.17f, .66f}, {.17f, .8f}, {.1f, .86f}, {.01f, .84f}}; PUT(STEEL, ext(poly(q, 9, p.x, p.y), p.z, .01f, .008f)); PUT(STEEL, cap(p, v(0, .92f, 0), v(-.14f, .98f, 0), .024f, .001f)); PUT(STEEL, cap(p, v(0, 1.0f, 0), v(0, 1.2f, 0), .018f, .001f)); }
}
static void part(int id, V p, float *o) {
  for (int i = 0; i < M; i++) o[i] = 1e3f;
  int k = id / 10, s = id % 10;
  switch (k) { case 0: torso(p, s, o); break; case 1: hips(p, s, o); break; case 2: head(p, s, o); break; case 3: shoulder(p, s, o); break; case 4: upper(p, s, o); break; case 5: fore(p, s, o); break; case 6: hand(p, s, o); break; case 7: thigh(p, s, o); break; case 8: shin(p, s, o); break; case 9: foot(p, s, o); break; case 11: dagger(p, s, 0, o); break; case 12: dagger(p, s, 1, o); break; case 13: polearm(p, s, o); break; }
  float n = nz(p, 30) - .5f; o[ARM] += .0009f * n; if (k != 11 && k != 12) o[STEEL] += .0006f * n; o[HIDE] += .0016f * n; o[BONE] += k == 2 || k == 12 ? 0 : .001f * n;
}
#include "tools.h"
