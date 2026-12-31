// Evaluates part() on grids and finishes the surface. Include last.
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
