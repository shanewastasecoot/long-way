// railway.js — the surveyor. Finds a loop through the country the way real lines were laid:
// follow the valleys, keep the grade gentle, and pay for bridges and tunnels only when it's worth it.
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
module.exports = function (C) {
  const { SIZE, N, cell, h, out, D, at, isLake, clamp, heap, log, fbm, hash } = C;
  // [u, v, name if it has a station, height to aim for]
  const WAY = [[0.365, 0.715, 'Ostermere'], [0.385, 0.80], [0.47, 0.90, 'Quillby'], [0.63, 0.87, 'Barrowmill'], [0.70, 0.66, 'Skarrow'], [0.665, 0.36, 'Fenholt'], [0.62, 0.235, 'Winterhope', 620], [0.43, 0.245, 'Upper Larch'], [0.27, 0.36, 'Tarnby'], [0.13, 0.47, 'Mossgate'], [0.265, 0.455], [0.325, 0.585, 'Lanternby']];
  const G = 256, gc = SIZE / G, gh = (i, j) => at((i + 0.5) * gc, (j + 0.5) * gc);
  const wet = (x, z) => { const i = clamp((z / cell) | 0, 0, N - 1) * N + clamp((x / cell) | 0, 0, N - 1); return out[i] === 1; };
  const steps = []; const gcd = (a, b) => b ? gcd(b, a % b) : Math.abs(a);
  for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if ((x || y) && gcd(x, y) === 1) steps.push([x, y]);
  for (const k of [6, 9, 13]) for (const [x, y] of [[1, 0], [2, 1], [1, 1], [1, 2], [0, 1], [-1, 2], [-1, 1], [-2, 1]]) { const m = Math.round(k / Math.hypot(x, y)); steps.push([x * m, y * m], [-x * m, -y * m]); }
  // Send each waypoint to the flattest dry spot nearby (or one near the height it wants).
  const spot = ([u, v, , want]) => { let best = 1e9, r = null; for (let j = -9; j <= 9; j++) for (let i = -9; i <= 9; i++) { const a = Math.round(u * G) + i, b = Math.round(v * G) + j, x = (a + 0.5) * gc, z = (b + 0.5) * gc; let lo = 1e9, hi = -1e9, w = 0; for (let q = -2; q <= 2; q++) for (let p = -2; p <= 2; p++) { const y = at(x + p * 200, z + q * 200); lo = Math.min(lo, y); hi = Math.max(hi, y); w += wet(x + p * 200, z + q * 200) ? 1 : 0; }
    const c = (hi - lo) * 1.5 + Math.hypot(i, j) * 6 + w * 500 + (want ? Math.abs(gh(a, b) - want) : gh(a, b) * 0.3); if (c < best) { best = c; r = b * G + a; } } return r; };
  const nodes = WAY.map(spot);
  // Somebody on the board liked a view: ground along the lake shore counts as cheaper.
  const shoreG = new Uint8Array(G * G); for (let j = 3; j < G - 3; j++) for (let i = 3; i < G - 3; i++) { const x = (i + 0.5) * gc, z = (j + 0.5) * gc; if (wet(x, z)) continue; for (let a = 0; a < 12; a++) if (wet(x + Math.cos(a * 0.524) * 330, z + Math.sin(a * 0.524) * 330)) shoreG[j * G + i] = 1; }
  function leg(a, b, used) {
    const dist = new Float64Array(G * G).fill(Infinity), from = new Int32Array(G * G).fill(-1), done = new Uint8Array(G * G), H = heap(G * G * 60); dist[a] = 0; H.push(0, a);
    while (H.size) { const c = H.pop(); if (done[c]) continue; done[c] = 1; if (c === b) break; const cx = c % G, cy = (c / G) | 0, h0 = gh(cx, cy);
      for (const [dx, dy] of steps) { const X = cx + dx, Y = cy + dy; if (X < 3 || Y < 3 || X >= G - 3 || Y >= G - 3) continue; const q = Y * G + X; if (done[q]) continue;
        const L = Math.hypot(dx, dy) * gc, h1 = gh(X, Y), g = Math.abs(h1 - h0) / L; if (g > 0.03) continue; const x1 = (X + 0.5) * gc, z1 = (Y + 0.5) * gc; if (wet(x1, z1)) continue;
        const n = Math.max(4, Math.round(L / 130)); let c2 = L * (1 + 900 * Math.max(0, g - 0.012)), bad = false;
        for (let k = 1; k <= n; k++) { const t = k / (n + 1), x = (cx + 0.5 + dx * t) * gc, z = (cy + 0.5 + dy * t) * gc, d = at(x, z) - h0 - (h1 - h0) * t, l = L / n; if (wet(x, z)) c2 += l * 7; else if (d > 20) c2 += l * 7; else if (d < -15) c2 += l * (3 + (-d) * 0.06); else c2 += l * Math.abs(d) * 0.05; if (used) { const w = used[((z / gc) | 0) * G + ((x / gc) | 0)]; if (w) c2 += l * 25; } }
        if (bad) continue; if (shoreG[q]) c2 *= shoreG[c] ? 0.45 : 0.8; const nd = dist[c] + c2; if (nd < dist[q]) { dist[q] = nd; from[q] = c; H.push(nd, q); } } }
    const p = []; for (let c = b; c >= 0; c = from[c]) p.push(c); return p.reverse();
  }
  const used = new Uint8Array(G * G); let P = [];
  nodes.forEach((a, i) => { const b = nodes[(i + 1) % nodes.length], near = (c, d) => Math.hypot(c % G - d % G, ((c / G) | 0) - ((d / G) | 0)) < 9;
    const u2 = used.map((v, k) => v && !near(k, a) && !near(k, b) ? 1 : 0), p = leg(a, b, u2); P = P.concat(p.slice(0, -1).map((c) => [(c % G + 0.5) * gc, (((c / G) | 0) + 0.5) * gc]));
    for (let k = 1; k < p.length; k++) { const A = p[k - 1], B = p[k], m = 20; for (let q = 0; q <= m; q++) { const x = A % G + (B % G - A % G) * q / m, y = ((A / G) | 0) + (((B / G) | 0) - ((A / G) | 0)) * q / m; for (let e = -5; e <= 5; e++) for (let f = -5; f <= 5; f++) { const I = Math.round(y + e) * G + Math.round(x + f); if (I >= 0 && I < G * G) used[I] = 1; } } } });
  log('route found,', P.length, 'surveyor pegs');

  // ----- pegs to a smooth line with real railway curves -----
  const resample = (p, step) => { const L = [0]; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; L.push(L[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); } const T = L[p.length], n = Math.round(T / step), r = []; let k = 0; for (let i = 0; i < n; i++) { const s = i * T / n; while (L[k + 1] <= s) k++; const a = p[k], b = p[(k + 1) % p.length], t = (s - L[k]) / (L[k + 1] - L[k]); r.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } return { r, T }; };
  const STEP = 50; let line = resample(P, STEP).r;
  const curv = (p) => { const n = p.length, w = 3; return p.map((b, i) => { const a = p[(i - w + n) % n], c = p[(i + w) % n], x1 = b[0] - a[0], y1 = b[1] - a[1], x2 = c[0] - b[0], y2 = c[1] - b[1]; return Math.atan2(x1 * y2 - y1 * x2, x1 * x2 + y1 * y2) / (Math.hypot(x1, y1) / 2 + Math.hypot(x2, y2) / 2); }); };
  const pull = (p, w) => p.map((b, i) => { const n = p.length, a = p[(i - 1 + n) % n], c = p[(i + 1) % n]; return [b[0] + w[i] * ((a[0] + c[0]) / 2 - b[0]), b[1] + w[i] * ((a[1] + c[1]) / 2 - b[1])]; });
  for (let k = 0; k < 60; k++) line = pull(line, line.map(() => 0.9));
  for (let round = 0; round < 400; round++) { const c = curv(line), n = line.length, bad = c.map((v) => Math.abs(v) > 1 / 620 ? 1 : 0); if (!bad.some((v) => v)) break; const w = line.map((_, i) => { let m = 0; for (let d = -14; d <= 14; d++) if (bad[(i + d + n) % n]) m = Math.max(m, 1 - Math.abs(d) / 15); return m * 0.95; }); for (let k = 0; k < 12; k++) line = pull(line, w); if (round % 20 === 19) line = resample(line, STEP).r; }
  for (let k = 0; k < 40; k++) line = pull(line, line.map(() => 0.9));
  const R = resample(line, 20), n = R.r.length, L = R.T, ds = L / n; line = R.r;

  // ----- stations: the point of the line nearest each named waypoint, on the straightest bit -----
  const K = (() => { const c = curv(line), o = new Float64Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let d = -4; d <= 4; d++) s += c[(i + d + n) % n]; o[i] = s / 9; } return o; })();
  const stations = WAY.map((w, i) => ({ name: w[2], x: (nodes[i] % G + 0.5) * gc, z: (((nodes[i] / G) | 0) + 0.5) * gc })).filter((s) => s.name).map((s) => { let b = 1e18, k = 0; for (let i = 0; i < n; i++) { const d = Math.hypot(line[i][0] - s.x, line[i][1] - s.z); if (d > 2600) continue; let c = 0; for (let q = -8; q <= 8; q++) c += Math.abs(K[(i + q + n) % n]); const y0 = at(...line[i]); let ro = 0; for (let q = -12; q <= 12; q += 4) ro += Math.abs(at(...line[(i + q + n) % n]) - y0); const v = d * 0.05 + c * 60000 + ro * 6 + (wet(...line[i]) ? 1e6 : 0); if (v < b) { b = v; k = i; } } return { name: s.name, i: k }; }).sort((a, b) => a.i - b.i);

  // ----- the grade: as close to the ground as 2.2% allows, level at stations -----
  const survey = () => line.map(([x, z]) => Math.max(at(x, z), wet(x, z) ? 0 : -9)), gr = new Float64Array(n).fill(0.022);
  for (const s of stations) for (let d = -16; d <= 16; d++) gr[(s.i + d + n) % n] = 0.001;
  const blur = (a, r) => { const o = new Float64Array(n); let s = 0; for (let d = -r; d <= r; d++) s += a[(d + n) % n]; for (let i = 0; i < n; i++) { o[i] = s / (2 * r + 1); s += a[(i + r + 1) % n] - a[(i - r + n) % n]; } return o; };
  const lip = (y) => { const lo = Float64Array.from(y), hi = Float64Array.from(y); for (let p = 0; p < 2; p++) { for (let i = 1; i <= n; i++) { const a = i % n, b = i - 1; lo[a] = Math.min(lo[a], lo[b] + gr[a] * ds); hi[a] = Math.max(hi[a], hi[b] - gr[a] * ds); } for (let i = n - 1; i >= 0; i--) { const b = (i + 1) % n; lo[i] = Math.min(lo[i], lo[b] + gr[i] * ds); hi[i] = Math.max(hi[i], hi[b] - gr[i] * ds); } } return lo.map((v, i) => v * 0.55 + hi[i] * 0.45); };
  const grade = (g) => { let y = lip(blur(blur(g, 14), 10)); for (let k = 0; k < 4; k++) y = lip(blur(y, 6)); y = blur(blur(y, 5), 4); y = y.map((v, i) => Math.max(v + 0.6, wet(...line[i]) ? 6 : 2.5)); return blur(blur(y, 4), 3); };
  // Where the line would float over a whole valley, or bore under a whole hill, ease the land
  // towards it over a kilometre or two. Short dips and spurs stay, and those get the bridges and tunnels.
  let y = grade(survey());
  for (let pass = 0; pass < 3; pass++) {
    const g = survey(), off = blur(blur(y.map((v, i) => clamp(v - g[i], -90, 90)), 22), 14), sum = new Float32Array(N * N), near = new Float32Array(N * N).fill(1e9), reach = 26;
    for (let i = 0; i < n; i += 3) { const cx = line[i][0] / cell - 0.5, cz = line[i][1] / cell - 0.5; for (let b = Math.ceil(cz - reach); b <= cz + reach; b++) for (let a = Math.ceil(cx - reach); a <= cx + reach; a++) { if (a < 0 || b < 0 || a >= N || b >= N) continue; const d = Math.hypot(a - cx, b - cz), k = b * N + a; if (d < near[k]) { near[k] = d; sum[k] = off[i]; } } }
    for (let q = 0; q < 6; q++) { const o = sum.slice(); for (let k = N + 1; k < N * N - N - 1; k++) if (near[k] < reach) sum[k] = (o[k] * 2 + o[k - 1] + o[k + 1] + o[k - N] + o[k + N]) / 6; }
    for (let k = 0; k < N * N; k++) if (near[k] < reach && out[k] !== 1) h[k] = Math.max(0.8, h[k] + sum[k] * Math.exp(-((near[k] / 13) ** 2)));
    y = grade(survey());
  }

  // ----- what the line needs at each point: 0 plain, 1 bridge, 2 tunnel -----
  const flow = (x, z) => { let a = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const k = clamp(((z / cell) | 0) + j, 0, N - 1) * N + clamp(((x / cell) | 0) + i, 0, N - 1); if (out[k] !== 1) a = Math.max(a, D.area[k] * cell * cell); } return a; };
  const raw = line.map(([x, z], i) => at(x, z) - y[i] > 24 ? 2 : (wet(x, z) || y[i] - at(x, z) > 14) ? 1 : 0), kind = raw.slice();
  const runs = (v) => { const r = []; for (let i = 0; i < n; i++) if (kind[i] === v && kind[(i - 1 + n) % n] !== v) { let l = 0; while (kind[(i + l) % n] === v && l < n) l++; r.push([i, l]); } return r; };
  for (const [i, l] of runs(0)) if (l < 7) { const v = kind[(i - 1 + n) % n]; if (v === kind[(i + l) % n]) for (let k = 0; k < l; k++) kind[(i + k) % n] = v; }
  for (const v of [1, 2]) for (const [i, l] of runs(v)) if (l < (v === 2 ? 7 : 2)) for (let k = 0; k < l; k++) kind[(i + k) % n] = 0;
  for (const s of stations) for (let d = -14; d <= 14; d++) kind[(s.i + d + n) % n] = 0;

  // ----- rivers near the line, as smooth ribbons running downhill -----
  const TH = 7e6 / (cell * cell), nearT = new Uint8Array(256 * 256); for (const [x, z] of line) for (let j = -14; j <= 14; j++) for (let i = -14; i <= 14; i++) { const X = ((x / 256) | 0) + i, Y = ((z / 256) | 0) + j; if (X >= 0 && Y >= 0 && X < 256 && Y < 256) nearT[Y * 256 + X] = 1; }
  const isR = (k) => D.area[k] > TH && out[k] !== 1, kids = new Uint8Array(N * N); for (let k = 0; k < N * N; k++) if (isR(k) && D.rcv[k] >= 0) kids[D.rcv[k]]++;
  const rivers = []; for (let k = 0; k < N * N; k++) { if (!isR(k) || kids[k] === 1) continue; let c = k, r = []; for (;;) { const x = (c % N + 0.5) * cell, z = (((c / N) | 0) + 0.5) * cell; r.push([x, z, h[c], Math.sqrt(D.area[c] * cell * cell) * 0.0021]); if (out[c] || D.rcv[c] < 0) break; c = D.rcv[c]; if (kids[c] !== 1 || !isR(c)) { r.push([(c % N + 0.5) * cell, (((c / N) | 0) + 0.5) * cell, h[c], Math.sqrt(D.area[c] * cell * cell) * 0.0021]); break; } }
    if (r.length < 4 || !r.some((p) => nearT[((p[1] / 256) | 0) * 256 + ((p[0] / 256) | 0)])) continue; for (let q = 0; q < 3; q++) r = r.map((p, i) => i && i < r.length - 1 ? [0, 1, 2, 3].map((e) => (r[i - 1][e] + 2 * p[e] + r[i + 1][e]) / 4) : p); for (let i = 1; i < r.length; i++) r[i][2] = Math.min(r[i][2], r[i - 1][2]); rivers.push(r.filter((_, i) => i % 2 === 0 || i === r.length - 1)); }
  // A river under the line gets a bridge.
  for (const r of rivers) for (let i = 1; i < r.length; i++) { const [ax, az] = r[i - 1], [bx, bz] = r[i]; for (let k = 0; k < n; k++) { const p = line[k], q = line[(k + 1) % n]; if (Math.abs(p[0] - ax) > 260 || Math.abs(p[1] - az) > 260) continue; const d = (bx - ax) * (q[1] - p[1]) - (bz - az) * (q[0] - p[0]); if (!d) continue; const t = ((p[0] - ax) * (q[1] - p[1]) - (p[1] - az) * (q[0] - p[0])) / d, u = ((p[0] - ax) * (bz - az) - (p[1] - az) * (bx - ax)) / d; if (t < 0 || t > 1 || u < 0 || u > 1 || kind[k] === 2) continue; const w = Math.ceil((r[i][3] * 1.6 + 8) / ds); for (let e = -w; e <= w; e++) if (!kind[(k + e + n) % n]) kind[(k + e + n) % n] = 1; } }

  // ----- villages: gentle, dry ground beside the line, away from stations -----
  const villages = []; let last = -1e9; for (let i = 0; i < n; i += 5) { if (i - last < 150 || stations.some((s) => Math.min(Math.abs(s.i - i), n - Math.abs(s.i - i)) < 130)) continue; const [x, z] = line[i]; let ro = 0, ok = 1; for (let a = 0; a < 8; a++) { const X = x + Math.cos(a) * 420, Z = z + Math.sin(a) * 420; ro += Math.abs(at(X, Z) - y[i]); if (wet(X, Z)) ok = 0; } if (!ok || ro / 8 > 22 || y[i] > 700) continue; let bad = false; for (let d = -12; d <= 12; d++) if (kind[(i + d + n) % n] === 2) bad = true; if (bad) continue; if (hash(i, 3, 5) < 0.16) { villages.push(i); last = i; } }

  // ----- report -----
  let close = 1e9; for (let i = 0; i < n; i += 5) for (let j = i + 300; j < n; j += 5) { if (n - j + i < 300) continue; close = Math.min(close, Math.hypot(line[i][0] - line[j][0], line[i][1] - line[j][1])); }
  const maxG = Math.max(...y.map((v, i) => Math.abs(y[(i + 1) % n] - v) / ds)), minR = 1 / Math.max(...K.map(Math.abs)), tot = (v) => (kind.filter((k) => k === v).length * ds / 1000).toFixed(1);
  log(`loop ${(L / 1000).toFixed(1)} km, height ${Math.min(...y).toFixed(0)} to ${Math.max(...y).toFixed(0)} m, steepest ${(maxG * 100).toFixed(2)}%, tightest curve ${minR.toFixed(0)} m, bridges ${runs(1).length} (${tot(1)} km), tunnels ${runs(2).length} (${tot(2)} km, longest ${(Math.max(0, ...runs(2).map((r) => r[1])) * ds / 1000).toFixed(1)}), closest it comes to itself ${close.toFixed(0)} m`);
  log(stations.map((s) => `${s.name} km ${(s.i * ds / 1000).toFixed(0)} at ${y[s.i].toFixed(0)} m`).join(', '), '|', villages.length, 'villages,', rivers.length, 'river reaches');

  // ----- write it out -----
  const shore = new Float32Array(N * N).fill(99); for (let k = 0; k < N * N; k++) if (out[k] !== 1) shore[k] = 0; for (let p = 0; p < 2; p++) { for (let k = N + 1; k < N * N; k++) shore[k] = Math.min(shore[k], shore[k - 1] + 1, shore[k - N] + 1, shore[k - N - 1] + 1.4); for (let k = N * N - N - 2; k >= 0; k--) shore[k] = Math.min(shore[k], shore[k + 1] + 1, shore[k + N] + 1, shore[k + N + 1] + 1.4); }
  const H = new Uint16Array(N * N); for (let k = 0; k < N * N; k++) H[k] = Math.round(((out[k] === 1 ? -Math.min(40, 1 + shore[k] * 4) : Math.max(h[k], 1.2)) + 50) * 25);
  const pack = (a) => { const M = a.length, b = Buffer.alloc(M * 2); let l = 0; for (let k = 0; k < M; k++) { const up = k >= N ? a[k - N] : 0, le = k % N ? a[k - 1] : up, ul = k % N && k >= N ? a[k - N - 1] : up, g = (a[k] - (le + up - ul)) & 65535, zz = g & 32768 ? ((65536 - g) << 1) - 1 : g << 1; b[k] = zz & 255; b[M + k] = (zz >> 8) & 255; l = a[k]; } return zlib.deflateRawSync(b, { level: 9 }).toString('base64'); };
  const half = SIZE / 2, q1 = (v) => Math.round(v * 10) / 10, data = { size: SIZE, n: N, length: L, line: line.flatMap(([x, z]) => [q1(x - half), q1(z - half)]), y: Array.from(y, (v) => Math.round(v * 100) / 100), kind: kind.join(''), stations: stations.map((s) => ({ name: s.name, s: Math.round(s.i * ds) })), villages: villages.map((i) => Math.round(i * ds)), rivers: rivers.map((r) => r.flatMap((p) => [Math.round(p[0] - half), Math.round(p[1] - half), q1(p[2]), q1(p[3])])) };
  const f = path.join(__dirname, '../docs/country.js'); fs.writeFileSync(f, '// country.js — made by tools/country.js: the lie of the land and the line through it. Don\'t edit by hand.\nvar COUNTRY = ' + JSON.stringify(data) + ';\nCOUNTRY.heights = "' + pack(H) + '";\n'); log('country.js', (fs.statSync(f).size / 1024).toFixed(0), 'KB');
  const b = C.shade(), dot = (x, z, c, r) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = ((x / cell) | 0) + i, Y = ((z / cell) | 0) + j; if (X >= 0 && Y >= 0 && X < N && Y < N) for (let q = 0; q < 3; q++) b[(Y * N + X) * 3 + q] = c[q]; } };
  line.forEach(([x, z], i) => dot(x, z, [[200, 20, 30], [255, 150, 0], [20, 20, 20]][kind[i]], 1)); villages.forEach((i) => dot(...line[i], [255, 240, 120], 3)); stations.forEach((s) => dot(...line[s.i], [255, 255, 255], 5)); C.png(path.join(__dirname, 'map.png'), N, N, b);
};
