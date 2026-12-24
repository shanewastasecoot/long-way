// land.js — builds the ground beside the line in strips as the train comes to it, and plants the trees.
(function (g) {
  'use strict';
  const A = g.Land = {}, W = World, { hash, smooth, mix, clamp } = W, V = 13;          // floats per ground vertex: place 3, normal 3, water, wood, |d|, town, wild, d, s
  A.LEN = 64; A.MID = 512; A.count = Math.round(W.length / A.LEN); A.len = W.length / A.count;
  const NEAR = [-34, -26, -19, -13, -8.4, -5.2, -4.1, -2.6, 0, 2.6, 4.1, 4.7, 5.4, 6.3, 7.4, 8.8, 10.6, 12.8, 15.5, 18.8, 22.8, 27.6, 33.4, 40.5, 49, 57], FAR = [55, 66, 78, 92, 109, 129, 152, 180, 213, 252, 298, 352, 415, 424];
  A.EDGE = 415;

  // A sheet of ground: rows along the line, columns out to the side.
  function* sheet(s0, cols, rows, step, ox, oz, sink) {
    const R = rows + 3, C = cols.length, P = new Float64Array(R * (C + 2) * 3), out = new Float32Array((rows + 1) * C * V), t = {}, extra = new Float32Array(R * (C + 2) * 3), D = [cols[0] - 2, ...cols, cols[C - 1] + 12];
    for (let r = 0; r < R; r++) { const s = s0 + (r - 1) * step; W.track(s, t); const kind = W.kindAt(W.wrap(s)); for (let c = 0; c < C + 2; c++) { const d = D[c], x = t.x - t.fz * d, z = t.z + t.fx * d, k = (r * (C + 2) + c) * 3; const rv = W.river(x, z), wl = rv && rv.d < 30 ? rv.y - 1.15 : -99; let y = W.ground(x, z, s, d, t.y, kind); extra[k] = Math.max(wl, 0) - y; extra[k + 1] = y; if (extra[k] > 0) y = Math.max(wl, 0); P[k] = x; P[k + 1] = y; P[k + 2] = z; } if (r % 8 === 7) yield; }
    for (let r = 0; r <= rows; r++) for (let c = 0; c < C; c++) { const i = ((r + 1) * (C + 2) + c + 1) * 3, a = i - 3, b = i + 3, u = i - (C + 2) * 3, v = i + (C + 2) * 3, x1 = P[b] - P[a], y1 = P[b + 1] - P[a + 1], z1 = P[b + 2] - P[a + 2], x2 = P[v] - P[u], y2 = P[v + 1] - P[u + 1], z2 = P[v + 2] - P[u + 2]; let nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2; const l = Math.hypot(nx, ny, nz) * (ny < 0 ? -1 : 1), x = P[i], z = P[i + 2], k = (r * C + c) * V;
      out[k] = x - ox; out[k + 1] = P[i + 1] - (sink && c >= C - sink ? 9 : 0); out[k + 2] = z - oz; out[k + 3] = nx / l; out[k + 4] = ny / l; out[k + 5] = nz / l; out[k + 6] = extra[i]; out[k + 7] = W.forest(x, z, P[i + 1]); out[k + 8] = Math.abs(cols[c]); out[k + 9] = W.town(x, z); out[k + 10] = W.wild(x, z); out[k + 11] = cols[c]; out[k + 12] = (r * step); if (c === C - 1 && r % 12 === 11) yield; }
    return out;
  }
  const knit = (R, C, flip) => { const q = new Uint16Array(R * (C - 1) * 6); let k = 0; for (let r = 0; r < R; r++) for (let c = 0; c < C - 1; c++) { const a = r * C + c, b = a + C; q.set(flip ? [a, a + 1, b, a + 1, b + 1, b] : [a, b, a + 1, a + 1, b, b + 1], k); k += 6; } return q; };
  A.nearIndex = knit(32, NEAR.length); A.farIndex = knit(8, FAR.length);

  // ---------- trees: [x, y, z, height, kind, turn, seed, lean] ----------
  A.T = 8; const KINDS = 6;                  // 0-2 spruce, 3 pine, 4 birch, 5 scrub
  function plant(list, x, y, z, w, f, r1, r2, r3, bigger) { const high = smooth(420, 900, y); let k, h; if (f > 0.4) { k = r1 < 0.1 && high < 0.5 ? 4 : r1 < 0.24 ? 3 : (r1 * 97 | 0) % 3; h = mix(9, 21, r2 * r2 * 0.7 + r3 * 0.3) * (1 - 0.45 * high) * (bigger || 1); } else { k = r1 < 0.5 ? 4 : 5; h = k === 4 ? mix(7, 15, r2) : mix(1.2, 3, r2); } if (k === 4) h *= 0.85; list.push(x, y - 0.25, z, h, k, r3 * 6.283, r1, r2); }
  function trees(s0, len, d0, d1, gap, near, ox, oz) {
    const list = [], t = {}, ns = Math.round(len / gap), a = Math.round(d0 / gap), b = Math.round(d1 / gap), base = Math.round(s0 / gap);
    for (let i = 0; i < ns; i++) for (let j = a; j < b; j++) { const r1 = hash(base + i, j, 301), r2 = hash(base + i, j, 302), r3 = hash(base + i, j, 303), s = s0 + (i + 0.1 + 0.8 * hash(base + i, j, 304)) * gap, d = (j + 0.1 + 0.8 * hash(base + i, j, 305)) * gap, ad = Math.abs(d); if (ad < 10.5) continue; W.track(s, t); const x = t.x - t.fz * d, z = t.z + t.fx * d, h0 = W.base(x, z), f = W.forest(x, z, h0) * smooth(9, 17, ad), dens = f > 0.02 ? f * f * 0.85 : 0, single = 0.012 * (1 - f) * (1 - W.town(x, z)) + (W.river(x, z) && W.river(x, z).d < 14 ? 0.16 : 0); if (r3 > dens + single) continue; const kind = W.kindAt(W.wrap(s)); if (kind === 2 && ad < 26) continue; const y = W.ground(x, z, s, d, t.y, kind); if (y < 1.2) continue; const rv = W.river(x, z); if (rv && rv.d < 2.5) continue; plant(list, x - ox, y, z - oz, 0, r3 < dens ? 1 : 0, r1, r2, hash(base + i, j, 306)); }
    return new Float32Array(list);
  }
  // One strip of country, 64 m of line. Yields between steps so the picture never stutters.
  A.strip = function* (i) {
    const c = { i, s: i * A.len }, t = W.track(c.s + A.len / 2); c.ox = t.x; c.oz = t.z; const L = A.len;
    c.near = yield* sheet(c.s, NEAR, 32, L / 32, c.ox, c.oz, 0); yield; c.far = yield* sheet(c.s, FAR, 8, L / 8, c.ox, c.oz, 1); yield;
    c.t0 = trees(c.s, L, 0, 45, 5, true, c.ox, c.oz); yield; c.tl = trees(c.s, L, -110, 0, 5.5, false, c.ox, c.oz); yield; c.t1a = trees(c.s, L, 45, 109.2, 5.2, false, c.ox, c.oz); yield; c.t1 = trees(c.s, L, 109.2, 160, 5.2, false, c.ox, c.oz); yield; c.t2 = trees(c.s, L, 160, 290, 6.5, false, c.ox, c.oz); yield; const t3 = trees(c.s, L, 290, 416, 7.5, false, c.ox, c.oz); const j = new Float32Array(c.t1.length + c.t2.length + t3.length); j.set(c.t1); j.set(c.t2, c.t1.length); j.set(t3, c.t1.length + c.t2.length); c.t1 = j; c.t2 = null; return c;
  };
  // A square of the middle distance, 512 m across.
  A.tile = function* (tx, tz) {
    const n = 32, M = A.MID, st = M / n, x0 = tx * M, z0 = tz * M, R = n + 3, P = new Float32Array(R * R), wet = new Float32Array(R * R), lat = new Float32Array(R * R).fill(1e4), sl = new Float32Array(R * R), out = new Float32Array((n + 1) * (n + 1) * V), nearLine = W.nearest(x0 + M / 2, z0 + M / 2, 1100);
    for (let j = 0; j < R; j++) { for (let i = 0; i < R; i++) { const x = x0 + (i - 1) * st, z = z0 + (j - 1) * st, k = j * R + i; let y; const q = nearLine ? W.nearest(x, z, 640) : null; if (q) { lat[k] = q.d; sl[k] = W.gap(q.s, nearLine.s); y = Math.abs(q.d) < 90 ? W.ground(x, z, q.s, q.d, q.y, W.kindAt(q.s)) : W.land(x, z); if (W.kindAt(q.s) !== 2 && Math.abs(q.d) < 14) y -= 1.2; } else y = W.land(x, z); const rv = W.river(x, z), wl = rv && rv.d < 10 ? Math.max(0, rv.y - 1.15) : 0; wet[k] = wl - y; P[k] = Math.max(y, wl); } if (j % 6 === 5) yield; }
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const k = (j + 1) * R + i + 1, nx = P[k - 1] - P[k + 1], nz = P[k - R] - P[k + R], ny = 2 * st, l = Math.hypot(nx, ny, nz), o = (j * (n + 1) + i) * V, x = x0 + i * st, z = z0 + j * st; out[o] = i * st; out[o + 1] = P[k]; out[o + 2] = j * st; out[o + 3] = nx / l; out[o + 4] = ny / l; out[o + 5] = nz / l; out[o + 6] = wet[k]; out[o + 7] = W.forest(x, z, P[k]); out[o + 8] = 1e3; out[o + 9] = W.town(x, z); out[o + 10] = W.wild(x, z); out[o + 11] = lat[k]; out[o + 12] = sl[k]; }
    yield; const list = [], gap = 12.8, m = M / gap; for (let j = 0; j < m; j++) { for (let i = 0; i < m; i++) { const I = tx * m + i, J = tz * m + j, r1 = hash(I, J, 401), r2 = hash(I, J, 402), r3 = hash(I, J, 403), x = x0 + (i + r1) * gap, z = z0 + (j + r2) * gap, f = W.forest(x, z, W.base(x, z)), dens = f * f * 0.97, single = 0.016 * (1 - f) * (1 - W.town(x, z)); if (r3 > dens + single) continue; if (nearLine) { const q = W.nearest(x, z, 440); if (q && Math.abs(q.d) < (q.d > 0 ? 418 : 40)) continue; } const u = (x - x0) / st + 1, v = (z - z0) / st + 1, a = u | 0, b = v | 0, fu = u - a, fv = v - b, k = b * R + a; if (wet[k] > -0.6) continue; const y = mix(mix(P[k], P[k + 1], fu), mix(P[k + R], P[k + R + 1], fu), fv); if (y < 1) continue; plant(list, x - x0, y - 0.4, z - z0, 0, r3 < dens ? 1 : 0, hash(I, J, 404), hash(I, J, 405), hash(I, J, 406), 1.12); } if (j % 8 === 7) yield; }
    return { tx, tz, x: x0, z: z0, mesh: out, trees: new Float32Array(list), s: nearLine ? nearLine.s : 0 };
  };
  A.midIndex = knit(32, 33, true); A.V = V;
})(typeof globalThis !== 'undefined' ? globalThis : window);
