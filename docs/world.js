// world.js — the country, the line and the timetable. No drawing here, and nothing random:
// everything is worked out from where you are and what time it is, so it's the same for everybody.
(function (g) {
  'use strict';
  const W = g.World = {}, C = g.COUNTRY, half = C.size / 2, N = C.n, cell = C.size / N;
  const clamp = W.clamp = (x, a, b) => x < a ? a : x > b ? b : x, smooth = W.smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, mix = W.mix = (a, b, t) => a + (b - a) * t;

  // ---------- noise ----------
  const hash = W.hash = (x, y, s) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const noise = W.noise = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = hash(i, j, s), b = hash(i + 1, j, s), c = hash(i, j + 1, s), d = hash(i + 1, j + 1, s); return a + (b - a) * u + (c - a + (a - b - c + d) * u) * v; };
  W.rng = (s) => () => { s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0; let t = Math.imul(s ^ (s >>> 13), 3266489917); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };

  // ---------- the lie of the land ----------
  // The height map comes packed small: unpack it (the browser and Node both know how).
  W.load = async function () {
    const raw = Uint8Array.from(atob(C.heights), (c) => c.charCodeAt(0)), out = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    const M = N * N, a = new Uint16Array(M), H = W.heights = new Float32Array(M); C.heights = null;
    for (let k = 0; k < M; k++) { const z = out[k] | out[M + k] << 8, d = z & 1 ? -((z + 1) >> 1) : z >> 1, up = k >= N ? a[k - N] : 0, le = k % N ? a[k - 1] : up, ul = k % N && k >= N ? a[k - N - 1] : up; a[k] = le + up - ul + d; H[k] = a[k] / 25 - 50; }
  };
  // Height of the wide landscape (64 m cells, smoothly joined).
  const cub = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  const base = W.base = function (x, z) {
    x = clamp((x + half) / cell - 0.5, 1, N - 2.001); z = clamp((z + half) / cell - 0.5, 1, N - 2.001);
    const i = x | 0, j = z | 0, u = x - i, v = z - j, H = W.heights; let k = (j - 1) * N + i;
    const a = cub(H[k - 1], H[k], H[k + 1], H[k + 2], u); k += N; const b = cub(H[k - 1], H[k], H[k + 1], H[k + 2], u); k += N; const c = cub(H[k - 1], H[k], H[k + 1], H[k + 2], u); k += N;
    return cub(a, b, c, cub(H[k - 1], H[k], H[k + 1], H[k + 2], u), v);
  };

  // ---------- the line ----------
  const L = W.length = C.length, P = C.line, n = P.length / 2, ds = W.step = L / n, wrap = (i) => ((i % n) + n) % n;
  W.wrap = (s) => ((s % L) + L) % L;
  W.gap = (a, b) => { let d = W.wrap(a - b); return d > L / 2 ? d - L : d; };   // signed distance along the line
  // Smooth position on the line at s metres: [x, y, z], heading (0 = east, clockwise from above), curve and grade.
  const spline = (a, b, c, d, t) => { const t2 = t * t, t3 = t2 * t; return (a * (1 - 3 * t + 3 * t2 - t3) + b * (4 - 6 * t2 + 3 * t3) + c * (1 + 3 * t + 3 * t2 - 3 * t3) + d * t3) / 6; };
  const slope = (a, b, c, d, t) => { const t2 = t * t; return (a * (-1 + 2 * t - t2) + b * (-4 * t + 3 * t2) + c * (1 + 2 * t - 3 * t2) + d * t2) / 2; };
  const bend = (a, b, c, d, t) => a * (1 - t) + b * (3 * t - 2) + c * (1 - 3 * t) + d * t;
  W.track = function (s, o) {
    o = o || {}; const q = W.wrap(s) / ds, i = Math.floor(q), t = q - i, a = wrap(i - 1), b = wrap(i), c = wrap(i + 1), d = wrap(i + 2), Y = C.y;
    o.x = spline(P[a * 2], P[b * 2], P[c * 2], P[d * 2], t); o.z = spline(P[a * 2 + 1], P[b * 2 + 1], P[c * 2 + 1], P[d * 2 + 1], t); o.y = spline(Y[a], Y[b], Y[c], Y[d], t);
    const dx = slope(P[a * 2], P[b * 2], P[c * 2], P[d * 2], t), dz = slope(P[a * 2 + 1], P[b * 2 + 1], P[c * 2 + 1], P[d * 2 + 1], t), l = Math.hypot(dx, dz);
    o.fx = dx / l; o.fz = dz / l; o.heading = Math.atan2(dz, dx); o.grade = slope(Y[a], Y[b], Y[c], Y[d], t) / ds;
    o.curve = (dx * bend(P[a * 2 + 1], P[b * 2 + 1], P[c * 2 + 1], P[d * 2 + 1], t) - dz * bend(P[a * 2], P[b * 2], P[c * 2], P[d * 2], t)) / (l * l * l);
    o.kind = +C.kind[t < 0.5 ? b : c]; return o;
  };
  // Which bit of line is nearest? Points are kept in 512 m squares for looking up.
  const grid = new Map(), Q = 512, key = (i, j) => i * 4096 + j;
  for (let i = 0; i < n; i++) { const k = key(Math.floor((P[i * 2] + half) / Q), Math.floor((P[i * 2 + 1] + half) / Q)); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); }
  const near = {}; W.nearest = function (x, z, reach) {
    let best = reach * reach, bi = -1; const r = Math.ceil(reach / Q), a = Math.floor((x + half) / Q), b = Math.floor((z + half) / Q);
    for (let i = a - r; i <= a + r; i++) for (let j = b - r; j <= b + r; j++) { const l = grid.get(key(i, j)); if (l) for (const k of l) { const d = (P[k * 2] - x) ** 2 + (P[k * 2 + 1] - z) ** 2; if (d < best) { best = d; bi = k; } } }
    if (bi < 0) return null;
    let s = bi * ds; const t = W.track(s, near); s += (x - t.x) * t.fx + (z - t.z) * t.fz; W.track(s, near);
    near.s = W.wrap(s); near.d = (x - near.x) * -near.fz + (z - near.z) * near.fx; return near;       // d > 0 is the right-hand side, the side with the window
  };

  // ---------- rivers ----------
  const rgrid = new Map(); C.rivers.forEach((r, ri) => { for (let i = 0; i + 7 < r.length; i += 4) { const x0 = Math.min(r[i], r[i + 4]) - 260, x1 = Math.max(r[i], r[i + 4]) + 260, z0 = Math.min(r[i + 1], r[i + 5]) - 260, z1 = Math.max(r[i + 1], r[i + 5]) + 260; for (let a = Math.floor((x0 + half) / Q); a <= Math.floor((x1 + half) / Q); a++) for (let b = Math.floor((z0 + half) / Q); b <= Math.floor((z1 + half) / Q); b++) { const k = key(a, b); if (!rgrid.has(k)) rgrid.set(k, []); rgrid.get(k).push([r, i]); } } });
  const riv = {}; W.river = function (x, z) {
    const l = rgrid.get(key(Math.floor((x + half) / Q), Math.floor((z + half) / Q))); if (!l) return null; let best = 1e9;
    const wx = x + 14 * (noise(x / 70, z / 70, 41) - 0.5) + 40 * (noise(x / 230, z / 230, 43) - 0.5), wz = z + 14 * (noise(x / 70, z / 70, 42) - 0.5) + 40 * (noise(x / 230, z / 230, 44) - 0.5);
    for (const [r, i] of l) { const ax = r[i], az = r[i + 1], bx = r[i + 4] - ax, bz = r[i + 5] - az, t = clamp(((wx - ax) * bx + (wz - az) * bz) / (bx * bx + bz * bz || 1), 0, 1), w = Math.max(3, mix(r[i + 3], r[i + 7], t)), d = Math.hypot(wx - ax - bx * t, wz - az - bz * t) - w / 2; if (d < best) { best = d; riv.d = d; riv.w = w; riv.y = mix(r[i + 2], r[i + 6], t); } }
    return best < 240 ? riv : null;
  };

  // ---------- fine ground: small bumps, river beds, and the railway's own earthworks ----------
  W.water = 0;
  const wild = W.wild = (x, z) => { const h = base(x, z), r = Math.abs(base(x + 90, z) - h) + Math.abs(base(x, z + 90) - h); return smooth(8, 70, r); };   // 0 flat fields, 1 steep country
  W.land = function (x, z) {      // the ground as nature left it
    let h = base(x, z); if (h < -3) return h;
    const w = wild(x, z), a = 0.35 + 5 * w;
    h += (noise(x / 47, z / 47, 1) - 0.5) * a * 2.2 + (noise(x / 21, z / 21, 2) - 0.5) * a + (noise(x / 9, z / 9, 3) - 0.5) * a * 0.42 + (noise(x / 3.7, z / 3.7, 4) - 0.5) * a * 0.12;
    const r = W.river(x, z); if (r) { const bank = smooth(-r.w * 0.35, 5 + 14 * w + r.w * 0.3, r.d); if (bank < 1) h = mix(Math.min(r.y - 1.6, h - 1), h, bank); r.water = r.y - 1.15; }
    return h;
  };
  const kindAt = (s) => +C.kind[wrap(Math.round(s / ds))];
  // d metres to the side of the line at s. The bed is 3.4 m either side, then a slope up or down to the land.
  let halts = null; const halt = (s) => { if (!halts) { halts = new Int16Array(Math.ceil(L / 100) + 1).fill(-1); W.stations.forEach((p, i) => { for (let d = -200; d <= 200; d += 50) halts[Math.floor(W.wrap(p.s + d) / 100)] = i; }); } const i = halts[Math.floor(W.wrap(s) / 100)]; return i < 0 ? 1e9 : Math.abs(W.gap(W.stations[i].s + 18, s)); };
  W.ground = function (x, z, s, d, y, kind) {
    let h = W.land(x, z); const a = Math.abs(d); if (kind === 2) return h;
    if (d > 4 && d < 130 && W.stations) { const k = 1 - smooth(55, 180, halt(s)); if (k > 0) { const yard = y + 0.12 + Math.max(0, d - 22) * 0.30 + Math.pow(Math.max(0, d - 60) / 30, 2) * 7; if (h > yard) h = mix(h, yard, k); } }      // a level yard in front of every station
    if (kind === 1) return Math.min(h, y - 4.5 + smooth(3, 40, a) * 60);
    const bed = y - 0.35, e = Math.max(0, a - 4.1), cut = 0.62 + 0.5 * wild(x, z), up = bed - (e > 0 ? Math.min(0.5, e * 0.5) : 0) + Math.max(0, e - 1.6) * cut, down = bed - e * 0.55;
    const v = h > bed ? Math.min(h, up) : Math.max(h, down); return a < 4.1 ? bed : v + (noise(x / 2.3, z / 2.3, 8) - 0.5) * 0.16 * smooth(5, 9, a);
  };
  W.groundAt = function (x, z) { const t = W.nearest(x, z, 130); return t ? W.ground(x, z, t.s, t.d, t.y, kindAt(t.s)) : W.land(x, z); };
  W.kindAt = kindAt;

  // ---------- what grows and who lives where ----------
  const spots = W.places = [...C.stations.map((p) => ({ name: p.name, s: p.s, station: true, r: 620 })), ...C.villages.map((s) => ({ s, station: false, r: 330 }))].map((p) => { const t = W.track(p.s), side = p.station ? 1 : (hash(p.s, 1, 2) < 0.72 ? 1 : -1), off = p.station ? 250 : 210 + hash(p.s, 2, 2) * 260; p.side = side; p.x = t.x - t.fz * off * side; p.z = t.z + t.fx * off * side; return p; }).sort((a, b) => a.s - b.s);
  W.stations = spots.filter((p) => p.station);
  W.town = function (x, z) { let v = 0; for (const p of spots) { const d = Math.hypot(p.x - x, p.z - z); if (d < p.r * 1.7) v = Math.max(v, 1 - smooth(p.r * 0.75, p.r * 1.6, d)); } return v; };
  W.forest = function (x, z, h) {   // 0 open, 1 deep wood
    if (h < 1.5) return 0; const w = wild(x, z), f = noise(x / 900, z / 900, 21) * 0.62 + noise(x / 260, z / 260, 22) * 0.38;
    return smooth(0.46, 0.6, f + 0.26 * w - 0.02) * (1 - smooth(980, 1180, h + 140 * noise(x / 300, z / 300, 23))) * (1 - W.town(x, z));
  };

  // ---------- the timetable ----------
  // Speed limits from curves, grades and stations, then a train heavy enough to need time to reach them.
  const top = 25, v = new Float64Array(n + 1), tmp = {};
  for (let i = 0; i < n; i++) { W.track(i * ds, tmp); v[i] = Math.min(top, Math.sqrt(0.78 / Math.max(1e-6, Math.abs(tmp.curve))), top - clamp(tmp.grade, 0, 0.022) * 480); if (tmp.y > 500) v[i] = Math.min(v[i], 17); }
  for (const p of spots) if (!p.station) for (let d = -20; d <= 20; d++) { const k = wrap(Math.round(p.s / ds) + d); v[k] = Math.min(v[k], 20); }
  const stop = W.stations.map((p) => wrap(Math.round(p.s / ds))); for (const k of stop) v[k] = 0;
  for (let q = 0; q < 2; q++) { for (let i = 0; i < n; i++) { const j = wrap(i + 1); v[j] = Math.min(v[j], Math.sqrt(v[i] * v[i] + 2 * 0.13 * ds)); } for (let i = n - 1; i >= 0; i--) { const j = wrap(i + 1); v[i] = Math.min(v[i], Math.sqrt(v[j] * v[j] + 2 * 0.2 * ds)); } }
  v[n] = v[0];
  const clock = new Float64Array(n + 1), leave = new Map(); let T = 0;
  for (let i = 0; i < n; i++) { clock[i] = T; const k = stop.indexOf(i); if (k >= 0) { const w = [210, 150, 120][k % 3]; W.stations[k].wait = w; W.stations[k].at = T; leave.set(i, w); T += w; } T += 2 * ds / (v[i] + v[wrap(i + 1)]); }
  clock[n] = T; W.lap = T;
  // Seconds into a lap -> where the train is and how fast it's going.
  W.at = function (t, o) {
    o = o || {}; t = ((t % T) + T) % T; let a = 0, b = n; while (b - a > 1) { const m = (a + b) >> 1; if (clock[m] <= t) a = m; else b = m; }
    let q = t - clock[a]; const w = leave.get(a) || 0; o.stopped = null; if (q < w) { o.s = a * ds; o.v = 0; o.a = 0; o.stopped = W.stations[stop.indexOf(a)]; o.left = w - q; return o; }
    q -= w; const v0 = v[a], v1 = v[a + 1], acc = (v1 * v1 - v0 * v0) / (2 * ds); o.s = a * ds + v0 * q + 0.5 * acc * q * q; o.v = v0 + acc * q; o.a = acc; return o;
  };
  // The train has been going round since midnight at the start of 1 January 2000 on your own clock.
  const E = Date.UTC(2000, 0, 1); W.local = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds(), d.getMilliseconds());
  W.where = (ms, o) => W.at(((ms - E) / 1000) % T, o);
  W.next = function (ms) { const t = (((ms - E) / 1000) % T + T) % T; let best = null; for (const p of W.stations) { let d = p.at - t; if (d < -p.wait) d += T; if (!best || d < best.wait) best = { name: p.name, wait: d, here: d <= 0 }; } return best; };

  // ---------- sun and moon, for 56 degrees north ----------
  const LAT = 56 * Math.PI / 180, R = Math.PI / 180;
  const altaz = (ra, dec, ms) => { const d = ms / 864e5 - 10957.5, lst = (280.46061837 + 360.98564736629 * d) * R, H = lst - ra, sd = Math.sin(dec), cd = Math.cos(dec), up = Math.sin(LAT) * sd + Math.cos(LAT) * cd * Math.cos(H), no = Math.cos(LAT) * sd - Math.sin(LAT) * cd * Math.cos(H), ea = -cd * Math.sin(H); return [ea, up, -no]; };   // x east, y up, z south
  W.sun = function (ms) { const d = ms / 864e5 - 10957.5, M = (357.529 + 0.98560028 * d) * R, l = (280.459 + 0.98564736 * d + 1.915 * Math.sin(M) + 0.02 * Math.sin(2 * M)) * R, e = 23.439 * R; W.sunLong = l; return altaz(Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)), Math.asin(Math.sin(e) * Math.sin(l)), ms); };
  W.moon = function (ms) { const d = ms / 864e5 - 10957.5, l0 = (218.316 + 13.176396 * d) * R, M = (134.963 + 13.064993 * d) * R, F = (93.272 + 13.22935 * d) * R, D = (297.85 + 12.190749 * d) * R, l = l0 + (6.289 * Math.sin(M) + 1.274 * Math.sin(2 * D - M) + 0.658 * Math.sin(2 * D)) * R, b = 5.128 * R * Math.sin(F), e = 23.439 * R; W.sun(ms); const p = altaz(Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l)), Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l)), ms); p.lit = (1 - Math.cos(l - W.sunLong)) / 2; return p; };

  // ---------- weather: slow, and the same for everybody at the same moment ----------
  const slow = (h, s) => { const i = Math.floor(h), t = h - i; return mix(hash(i, 7, s), hash(i + 1, 7, s), t * t * (3 - 2 * t)); };
  W.weather = function (ms, high) { const h = ms / 36e5, c = slow(h / 3.1, 61) * 0.65 + slow(h / 1.1, 62) * 0.35, cloud = smooth(0.3, 0.62, c), snow = smooth(0.52, 0.8, c + (high || 0) * 0.12) * (0.35 + 0.65 * slow(h * 3.1, 63)); return { cloud, snow, mist: smooth(0.62, 0.9, slow(h / 2.3, 64)), wind: 0.3 + 0.7 * slow(h / 1.7, 65), aurora: (1 - cloud) * smooth(0.55, 0.85, slow(h / 1.3, 66)) }; };
})(typeof globalThis !== 'undefined' ? globalThis : window);
