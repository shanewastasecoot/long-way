// country.js — grows the country, then lays the railway through it. Run once, offline:
//   node tools/country.js          writes docs/country.js and a map to look at (tools/map.png)
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const T0 = Date.now(), log = (...a) => console.log(((Date.now() - T0) / 1000).toFixed(1) + 's', ...a);
const SIZE = 65536, SEED = +(process.argv[2] || 7);

// ---------- noise ----------
const hash = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s + SEED * 131, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const noise = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  return (hash(i, j, s) * (1 - u) + hash(i + 1, j, s) * u) * (1 - v) + (hash(i, j + 1, s) * (1 - u) + hash(i + 1, j + 1, s) * u) * v; };
const fbm = (x, y, s, o) => { let a = 0.5, t = 0, n = 0; for (let k = 0; k < o; k++) { t += a * noise(x, y, s + k * 17); n += a; a *= 0.5; x = x * 2.03 + 11.3; y = y * 2.03 + 5.7; } return t / n * 2 - 1; };
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const segDist = (px, py, L) => { let d = 9; for (let i = 1; i < L.length; i++) { const [ax, ay] = L[i - 1], [bx, by] = L[i], t = clamp(((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2), 0, 1); d = Math.min(d, Math.hypot(px - ax - t * (bx - ax), py - ay - t * (by - ay))); } return d; };

// ---------- where the land is pushed up, and where the lake is ----------
const RIDGE = [[0.10, 0.16], [0.30, 0.10], [0.52, 0.17], [0.72, 0.20], [0.86, 0.38], [0.88, 0.62], [0.80, 0.80]];
const HEART = [[0.44, 0.44], [0.56, 0.52]];
function uplift(u, v) {
  const wu = u + 0.045 * fbm(u * 6, v * 6, 1, 4), wv = v + 0.045 * fbm(u * 6 + 40, v * 6, 2, 4);
  const r = segDist(wu, wv, RIDGE), h = segDist(wu, wv, HEART);
  return 0.028 + 1.0 * Math.exp(-((r / 0.105) ** 2)) + 0.34 * Math.exp(-((h / 0.085) ** 2)) + 0.05 * smooth(0.1, 0.8, fbm(u * 9, v * 9, 5, 3));
}
function lake(u, v) {
  const f = Math.hypot((u - 0.17) / 0.2, (v - 0.80) / 0.17) + 0.8 * fbm(u * 7, v * 7, 9, 6), arm = segDist(u + 0.02 * fbm(u * 14, v * 14, 12, 3), v, [[0.2, 0.75], [0.27, 0.62], [0.26, 0.5]]) / 0.022 + 0.3 * fbm(u * 18, v * 18, 13, 3);
  return Math.min(f, arm) < 1;
}

// ---------- river erosion: the stream power law, solved implicitly from the outlets up ----------
function heap(n) { const key = new Float64Array(n + 1), val = new Int32Array(n + 1); let c = 0;
  return { get size() { return c; }, push(k, v) { let i = ++c; while (i > 1 && key[i >> 1] > k) { key[i] = key[i >> 1]; val[i] = val[i >> 1]; i >>= 1; } key[i] = k; val[i] = v; },
    pop() { const r = val[1], k = key[c], v = val[c--]; let i = 1; for (;;) { let j = i * 2; if (j > c) break; if (j < c && key[j + 1] < key[j]) j++; if (key[j] >= k) break; key[i] = key[j]; val[i] = val[j]; i = j; } key[i] = k; val[i] = v; return r; }, top() { return key[1]; } }; }
function drainage(h, N, out) {
  const M = N * N, rcv = new Int32Array(M).fill(-1), order = new Int32Array(M), seen = new Uint8Array(M), H = heap(M), len = new Float32Array(M); let n = 0;
  for (let i = 0; i < M; i++) if (out[i]) { seen[i] = 1; H.push(h[i], i); }
  while (H.size) { const k = H.top(), c = H.pop(); order[n++] = c; const x = c % N, y = (c / N) | 0;
    for (let d = 0; d < 9; d++) { if (d === 4) continue; const X = x + d % 3 - 1, Y = y + ((d / 3) | 0) - 1; if (X < 0 || Y < 0 || X >= N || Y >= N) continue; const q = Y * N + X; if (seen[q]) continue; seen[q] = 1; rcv[q] = c; H.push(Math.max(h[q], k + 1e-4), q); } }
  for (let i = 0; i < M; i++) { if (out[i]) continue; const x = i % N, y = (i / N) | 0; let best = 0;
    for (let d = 0; d < 9; d++) { if (d === 4) continue; const X = x + d % 3 - 1, Y = y + ((d / 3) | 0) - 1; if (X < 0 || Y < 0 || X >= N || Y >= N) continue; const q = Y * N + X, s = (h[i] - h[q]) / (d & 1 ? 1 : 1.4142); if (s > best) { best = s; rcv[i] = q; } }
    const r = rcv[i]; len[i] = (r % N !== x && ((r / N) | 0) !== y) ? 1.4142 : 1; }
  const area = new Float64Array(M).fill(1); for (let k = M - 1; k >= 0; k--) { const c = order[k]; if (rcv[c] >= 0) area[rcv[c]] += area[c]; }
  return { rcv, order, area, len };
}
function grow() {
  let h = null, N = 128;
  for (const steps of [160, 90, 45, 18]) {
    N *= 2; if (N > 1024 * 1) break;
    const cell = SIZE / N, U = new Float32Array(N * N), out = new Uint8Array(N * N), g = new Float32Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, u = (i + 0.5) / N, v = (j + 0.5) / N; U[k] = uplift(u, v); out[k] = lake(u, v) ? 1 : 0; if (i === 0 || j === 0 || i === N - 1 || j === N - 1) out[k] = 2;
      g[k] = h ? sample(h, N / 2, u * N / 2 - 0.5, v * N / 2 - 0.5) + 6 * noise(i, j, 77) : 20 * noise(i / 4, j / 4, 3) + 30 * noise(i, j, 4); if (out[k] === 1) g[k] = 0; else if (out[k] === 2) g[k] = 40 * U[k]; }
    h = g; const K = +(process.env.K || 0.034), dt = 1, tan = Math.tan(37 * Math.PI / 180);
    for (let s = 0; s < steps; s++) {
      const D = drainage(h, N, out);
      for (let k = 0; k < N * N; k++) { const c = D.order[k]; if (out[c]) continue; const r = D.rcv[c], dx = D.len[c] * cell, F = K * Math.sqrt(D.area[c] * cell * cell) * dt / dx * 2.2;
        h[c] = (h[c] + U[c] * 19 * dt + F * h[r]) / (1 + F); if (h[c] - h[r] > tan * dx) h[c] = h[r] + tan * dx; }
      const q = h.slice(), kd = Math.min(0.16, 260 / (cell * cell) * 1); for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const c = j * N + i; if (!out[c]) h[c] += kd * (q[c - 1] + q[c + 1] + q[c - N] + q[c + N] - 4 * q[c]); }
    }
    log('erosion at', N, 'highest', Math.max(...Array.from({ length: N }, (_, j) => h.subarray(j * N, j * N + N).reduce((a, b) => Math.max(a, b), 0))).toFixed(0) + ' m');
    if (N === 1024) return { h, N, cell, out, D: drainage(h, N, out) };
  }
}
function sample(h, N, x, y) { x = clamp(x, 0, N - 1.001); y = clamp(y, 0, N - 1.001); const i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * N + i; return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + N] * (1 - u) + h[k + N + 1] * u) * v; }

// Growing takes half a minute, so keep the result until this recipe changes.
function kept() {
  const src = fs.readFileSync(__filename, 'utf8').split('// ---------- pictures')[0] + SEED, id = require('crypto').createHash('sha1').update(src).digest('hex').slice(0, 12), f = path.join(require('os').tmpdir(), 'country-' + id + '.bin'), M = 1024 * 1024;
  if (!fs.existsSync(f)) { const g = grow(); fs.writeFileSync(f, Buffer.concat([Buffer.from(g.h.buffer), Buffer.from(g.out.buffer)])); }
  const b = fs.readFileSync(f), h = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + M * 4)), out = new Uint8Array(b.buffer.slice(b.byteOffset + M * 4, b.byteOffset + M * 5));
  return { h, N: 1024, cell: 64, out, D: drainage(h, 1024, out) };
}
const land = kept(), { h, N, cell, out, D } = land;
const at = (x, z) => sample(h, N, x / cell - 0.5, z / cell - 0.5);           // metres from the north-west corner
const isLake = (x, z) => out[clamp((z / cell) | 0, 0, N - 1) * N + clamp((x / cell) | 0, 0, N - 1)] === 1;
module.exports = { SIZE, SEED, N, cell, h, out, D, at, isLake, noise, fbm, hash, clamp, smooth, heap, log, lake, uplift };

// ---------- pictures ----------
function png(file, w, ht, rgb) { const raw = Buffer.alloc((w * 3 + 1) * ht); for (let y = 0; y < ht; y++) { rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3); }
  const T = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }), crc = (b) => { let c = ~0; for (const v of b) c = T[(c ^ v) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), o = Buffer.alloc(b.length + 8); o.writeUInt32BE(d.length, 0); b.copy(o, 4); o.writeUInt32BE(crc(b), b.length + 4); return o; };
  const I = Buffer.alloc(13); I.writeUInt32BE(w, 0); I.writeUInt32BE(ht, 4); I[8] = 8; I[9] = 2; fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', I), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])); }
module.exports.png = png;
module.exports.shade = function () { const b = Buffer.alloc(N * N * 3); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, l = h[j * N + Math.max(0, i - 1)], r = h[j * N + Math.min(N - 1, i + 1)], u = h[Math.max(0, j - 1) * N + i], d = h[Math.min(N - 1, j + 1) * N + i], nx = (l - r) / (2 * cell), nz = (u - d) / (2 * cell), s = clamp((0.75 - nx * 1.1 - nz * 1.1) / Math.sqrt(1 + nx * nx + nz * nz), 0, 1.25), e = clamp(h[k] / 1800, 0, 1);
    let c = [150 + 90 * e, 165 + 75 * e, 150 + 100 * e].map((v) => v * s); if (out[k] === 1) c = [70, 105, 140]; else if (D.area[k] * cell * cell > 1.2e7) c = [80, 130, 185]; for (let q = 0; q < 3; q++) b[k * 3 + q] = clamp(c[q], 0, 255); } return b; };
if (require.main === module) {
  const rail = path.join(__dirname, 'railway.js');
  if (fs.existsSync(rail)) require(rail)(module.exports); else { png(path.join(__dirname, 'map.png'), N, N, module.exports.shade()); log('map only'); }
}
