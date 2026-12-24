// view.js — draws the country as seen from the train.
(function (g) {
  'use strict';
  const View = g.View = {}, W = World, A = Land, S = Shaders, { clamp, mix, smooth } = W; let gl, P = {}, T = {}, M = {};
  const strips = new Map(), tiles = new Map(), queue = []; let job = null, built, builtData;
  const cam = View.cam = { x: 0, y: 0, z: 0, s: 0 }; let was = null, frame = 0, history = 0, light = null, shades = [null, null], farAt = 0, farDir = null;
  View.stats = { draws: 0, strips: 0, tiles: 0 };

  View.start = function (canvas) {
    if (!G.start(canvas)) return false; gl = G.gl; const p = (n, v, f) => { P[n] = G.program(n, v, f); };
    p('mask', G.FULL, S.MASK); p('farshade', G.FULL, S.FARSHADE); p('land', S.LANDVS, S.LANDFS); p('far', S.FARVS, S.LANDFS); p('tree', S.TREEVS, S.TREEFS); p('sit', S.SITVS, S.SITFS); p('imp', S.IMPVS, S.IMPFS); p('hide', S.TREEVS, S.HIDE); p('hideimp', S.IMPVS, S.HIDEIMP); p('sky', S.SKYVS, S.SKYFS); p('star', S.STARVS, S.STARFS); p('lut', G.FULL, Light.SKY); p('env', G.FULL, Light.ENV); p('taa', G.FULL, S.TAA); p('nook', G.FULL, S.NOOK); p('shaft', G.FULL, S.SHAFT); p('tall', G.FULL, S.TALL); p('vol', G.FULL, S.VOL); p('cloud', G.FULL, S.CLOUD); p('blur', G.FULL, S.BLUR); p('down', G.FULL, S.DOWN); p('up', G.FULL, S.UP); p('plain', G.FULL, S.PLAIN);
    if (g.Extras) Extras.start(P, T, M);
    const n = COUNTRY.n; T.hgt = G.tex(n, n, 'r32f', { data: W.heights, filter: 'near' }); T.mask = G.tex(n, n, 'rgba16f'); T.far = G.tex(1024, 1024, 'r8'); M.mask = G.target([T.mask]); M.far = G.target([T.far]);
    const nz = Models.noise(); T.noise = G.tex(nz.size, nz.size, 'rgba8', { data: nz.data, filter: 'mip', wrap: true, aniso: 4 }); const lv = Models.leaves(); T.leaf = G.tex(lv.width, lv.height, 'rgba8', { data: lv.data, filter: 'mip', aniso: 4 });
    T.sky = G.tex(256, 128, 'rgba16f', { filter: 'mip' }); T.env = G.tex(64, 32, 'rgba16f', { filter: 'mip' }); for (const t of [T.sky, T.env]) { gl.bindTexture(gl.TEXTURE_2D, t.t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); } M.sky = G.target([T.sky]); M.env = G.target([T.env]);
    sheets();
    builtData = new Uint8Array(128 * 128); built = T.built = G.tex(128, 128, 'r8', { data: builtData, filter: 'near' });
    G.to(M.mask); gl.disable(gl.DEPTH_TEST); G.use(P.mask, { uHgt: T.hgt, uN: n, uCell: COUNTRY.size / n }); G.full();
    T.hs = G.tex(n, n, 'r16f'); { const f = G.target([T.hs]); G.to(f); G.use(P.tall, { uHgt: T.hgt, uMask: T.mask }); G.full(); gl.deleteFramebuffer(f.f); }
    { const Q = 80, t = gl.createTexture(), f = gl.createFramebuffer(), D3 = gl.TEXTURE_3D; gl.bindTexture(D3, t); gl.texStorage3D(D3, 1, gl.RGBA8, Q, Q, Q); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(D3, w, gl.REPEAT); gl.texParameteri(D3, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(D3, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, Q, Q); G.use(P.vol); for (let z = 0; z < Q; z++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, z); G.set({ uZ: (z + 0.5) / Q }); G.full(); } gl.deleteFramebuffer(f); T.vol = { t }; }
    heavens();
    M.nearIx = G.buf(A.nearIndex, gl.ELEMENT_ARRAY_BUFFER); M.farIx = G.buf(A.farIndex, gl.ELEMENT_ARRAY_BUFFER); M.midIx = G.buf(A.midIndex, gl.ELEMENT_ARRAY_BUFFER);
    const k = 64, gv = new Float32Array((k + 1) ** 2 * 2), gi = new Uint16Array(k * k * 6); for (let j = 0, o = 0; j <= k; j++) for (let i = 0; i <= k; i++) { gv[o++] = i / k; gv[o++] = j / k; } for (let j = 0, o = 0; j < k; j++) for (let i = 0; i < k; i++) { const a = j * (k + 1) + i; gi.set([a, a + k + 1, a + 1, a + 1, a + k + 1, a + k + 2], o); o += 6; } M.block = G.mesh([[gv, 2, [[0, 2, 0]]]], gi);
    { const f = new Float32Array(256 * 128 * 4); Light.measure((sun, ev) => { G.to(M.sky); G.use(P.lut, { uSun: sun, uMoon: [0, -1, 0], uE: [1, 0], uEV: ev, uCloud: 0, uFloor: 0 }); G.full(); gl.readPixels(0, 0, 256, 128, gl.RGBA, gl.FLOAT, f); return f; }); }
    portraits(); const r = W.rng(5), st = new Float32Array(5200 * 4); for (let i = 0; i < 5200; i++) { const y = r() * 2 - 1, a = r() * 6.283, q = Math.sqrt(1 - y * y); st.set([Math.cos(a) * q, y, Math.sin(a) * q, Math.pow(r(), 4.2)], i * 4); } M.stars = G.mesh([[st, 4, [[0, 4, 0]]]]); return true;
  };
  // ---------- how much to do ----------
  // View.q is one of Quality.LEVELS. Changing it swaps the shadow and cloud pictures for others of the right size.
  View.q = g.Quality.LEVELS[2];
  View.tune = function (q) { const o = View.q; View.q = q; if (!M.sh || o === q) return; if (String(o.shade) !== String(q.shade)) sheets(); if (String(o.clouds) !== String(q.clouds)) heavens(); };
  function sheets() { for (const k of ['sh', 'sh2']) { (M[k] || []).forEach(G.free); T[k] = View.q.shade.map((s) => G.tex(s, s, 'shadow')); M[k] = T[k].map((t) => G.target([], t)); } shades = [null, null]; parts.length = 0; }
  function heavens() { const old = M.clouds, [w, h] = View.q.clouds; T.clouds = G.tex(w, h, 'rgba16f'); gl.bindTexture(gl.TEXTURE_2D, T.clouds.t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); M.clouds = G.target([T.clouds]);
    if (old) { gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, old.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, M.clouds.f); gl.blitFramebuffer(0, 0, old.w, old.h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.LINEAR); G.free(old); sky.when.fill(0); } else { G.to(M.clouds); gl.clearColor(0, 0, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT); } }
  function portraits() {
    const tw = 160, th = 320; T.imA = G.tex(tw * 8, th * 6, 'rgba8', { filter: 'mip', aniso: 2 }); T.imN = G.tex(tw * 8, th * 6, 'rgba8', { filter: 'mip', aniso: 2 }); const d = G.tex(tw * 8, th * 6, 'depth'), f = G.target([T.imA, T.imN], d); G.to(f); gl.clearColor(0, 0, 0, 0); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); G.use(P.sit, { uLeaf: T.leaf });
    M.trees = Models.trees().map((t, k) => { const { vb, ib, at } = plant(t), m = G.mesh([[vb, 9, at]], ib); m.n = t.ix.length; m.type = gl.UNSIGNED_SHORT; for (let a = 0; a < 8; a++) { gl.viewport(a * tw, k * th, tw, th); G.set({ uA: a / 8 * 2 * Math.PI }); G.draw(m); } return { vb, ib, n: t.ix.length, at }; });
    for (const t of [T.imA, T.imN]) { gl.bindTexture(gl.TEXTURE_2D, t.t); gl.generateMipmap(gl.TEXTURE_2D); } gl.deleteTexture(d.t); const q = new Float32Array([-1, 0, 1, 0, -1, 1, 1, 1]); M.card = G.buf(q); M.cardIx = G.buf(new Uint16Array([0, 1, 2, 1, 3, 2]), gl.ELEMENT_ARRAY_BUFFER);
  }

  const plant = (t) => ({ vb: G.buf(t.v), ib: G.buf(t.ix, gl.ELEMENT_ARRAY_BUFFER), n: t.ix.length, at: [[0, 3, 0], [1, 3, 3], [2, 3, 6]] });

  // ---------- getting country onto the card ----------
  const LA = [[0, 3, 0], [1, 3, 3], [2, 4, 6], [3, 3, 10]], IA = [[4, 4, 0], [5, 4, 4]];
  const ground = (v, ix, n) => { const m = G.mesh([[v, A.V, LA]], ix); m.n = n; m.type = gl.UNSIGNED_SHORT; return m; };
  const cards = (list) => { if (!list.length) return null; const b = G.buf(list), m = G.mesh([[M.card, 2, [[0, 2, 0]]], [b, A.T, IA, true]], M.cardIx); m.own.push(b); m.n = 6; m.type = gl.UNSIGNED_SHORT; m.count = list.length / A.T; return m; };
  const whole = (list, kinds) => (kinds || M.trees).map((t, k) => { const q = []; for (let i = 0; i < list.length; i += A.T) if (list[i + 4] === k) for (let e = 0; e < A.T; e++) q.push(list[i + e]); if (!q.length) return null; const b = G.buf(new Float32Array(q)), m = G.mesh([[t.vb, 9, t.at], [b, A.T, IA, true]], t.ib); m.own.push(b); m.n = t.n; m.type = gl.UNSIGNED_SHORT; m.count = q.length / A.T; return m; }).filter(Boolean);
  let version = 0;
  function loadStrip(c) { version++; const o = { i: c.i, s: c.s, ox: c.ox, oz: c.oz, near: ground(c.near, M.nearIx, A.nearIndex.length), far: ground(c.far, M.farIx, A.farIndex.length), t0: whole(c.t0), t0c: cards(c.t0), tl: cards(c.tl), t1: cards(c.t1), t1a: cards(c.t1a), wood: c.t1a, t1f: null, close: c.t0, t0f: null }; o.all = [o.near, o.far, ...o.t0, o.t0c, o.tl, o.t1, o.t1a].filter(Boolean); if (c.more) { o.more = Extras.load(c.more, cards); o.all.push(...o.more.all); } strips.set(c.i, o); }
  View.strips = strips; View.cards = cards; View.touch = () => { version++; };
  function loadTile(t) { const o = { ...t, mesh: ground(t.mesh, M.midIx, A.midIndex.length), trees: cards(t.trees) }; o.all = [o.mesh, o.trees].filter(Boolean); tiles.set(t.tx + ',' + t.tz, o); mark(t.tx, t.tz, 255); }
  function mark(tx, tz, v) { const i = tx + 64, j = tz + 64; if (i < 0 || j < 0 || i > 127 || j > 127) return; builtData[j * 128 + i] = v; gl.bindTexture(gl.TEXTURE_2D, built.t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, i, j, 1, 1, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array([v])); }
  function* whole_(i) { const c = yield* A.strip(i); if (g.Extras) c.more = yield* Extras.strip(c); return c; }
  const BACKS = 4, FRONT = 18;      // from the seat you look out ahead, so hardly any country is kept behind
  function wanted() {
    const i0 = Math.floor(cam.s / A.len), t = W.track(cam.s); queue.length = 0; const have = (i) => strips.has(((i % A.count) + A.count) % A.count);
    for (const d of [0, 1, 2, -1, 3, 4, 5, -2, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, -3, -4]) if (!have(i0 + d)) queue.push(['s', ((i0 + d) % A.count + A.count) % A.count, Math.abs(d) * 60]);
    // every square with any part on the window side
    const REACH = View.q.reach, m = A.MID, r = Math.ceil(REACH / m), a = Math.floor(cam.x / m), b = Math.floor(cam.z / m); for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const cx = (a + i + 0.5) * m, cz = (b + j + 0.5) * m, dx = cx - cam.x, dz = cz - cam.z, d = Math.hypot(dx, dz), side = -dx * t.fz + dz * t.fx; if (d > REACH || side < -(Math.abs(t.fx) + Math.abs(t.fz)) * m / 2 - 40) continue; if (!tiles.has((a + i) + ',' + (b + j))) queue.push(['t', a + i, b + j, d]); }
    if (g.Extras) for (const p of Extras.wanted(cam)) queue.push(['p', p, Math.max(0, Math.abs(W.gap(W.places[p].s, cam.s)) - 300)]);
    queue.sort((p, q) => (p[0] === 't' ? p[3] : p[2]) - (q[0] === 't' ? q[3] : q[2]));
    for (const [k, c] of strips) { let d = c.i - i0; d = ((d % A.count) + A.count) % A.count; if (d > A.count / 2) d -= A.count; if (d < -BACKS - 1 || d > FRONT + 1) { c.all.forEach(G.drop); strips.delete(k); } }
    if (g.Extras) Extras.tidy(cam);
    for (const [k, c] of tiles) { const dx = c.x + m / 2 - cam.x, dz = c.z + m / 2 - cam.z; if (Math.hypot(dx, dz) > REACH + 600 || -dx * t.fz + dz * t.fx < -m) { c.all.forEach(G.drop); tiles.delete(k); mark(c.tx, c.tz, 0); } }
  }
  // Spend at most this many milliseconds on building; the rest waits for the next frame.
  View.build = function (ms) { const t0 = performance.now(); wanted(); do { if (!job) { const q = queue.shift(); if (!q) return true; const key = q.join(); job = q[0] === 's' ? { g: whole_(q[1]), f: loadStrip } : q[0] === 'p' ? { g: Extras.place(q[1]), f: (b) => { Extras.settle(b, cards); version++; } } : { g: A.tile(q[1], q[2]), f: loadTile }; } const r = job.g.next(); if (r.done) { job.f(r.value); job = null; if (ms > 50) wanted(); else break; } } while (performance.now() - t0 < ms); return false; };
  View.forget = function () { job = null; for (const m of [strips, tiles]) { for (const c of m.values()) c.all.forEach(G.drop); m.clear(); } if (g.Extras) Extras.clear(); builtData.fill(0); gl.bindTexture(gl.TEXTURE_2D, built.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 128, 128, gl.RED, gl.UNSIGNED_BYTE, builtData); history = 0; shades = [null, null]; parts.length = 0; farDir = null; };

  // ---------- sizes ----------
  // w, h: the size on screen. part: how big the outside is actually drawn, before it is put together at full size.
  View.size = function (w, h, part) { w = Math.max(64, Math.round(w)); h = Math.max(64, Math.round(h)); part = part || View.q.part; const iw = Math.max(48, Math.round(w * part)), ih = Math.max(48, Math.round(h * part)); if (M.main && M.main.w === iw && M.main.h === ih && M.a.w === w && M.a.h === h) return; if (M.flat) gl.deleteFramebuffer(M.flat.f); G.free(M.main); const dz = G.tex(iw, ih, 'depth'); M.main = G.target([G.tex(iw, ih, 'rgba16f')], dz); M.flat = G.target([M.main.c[0]]); if (M.a && M.a.w === w && M.a.h === h) return;
    // carry the picture so far over to the new size, so a change of sharpness doesn't show
    const old = [M.a, M.b], last = history && M.a && Math.abs(M.a.w / M.a.h - w / h) < 0.02 ? old[frame & 1 ? 0 : 1] : null; M.a = G.target([G.tex(w, h, 'rgba16f')]); M.b = G.target([G.tex(w, h, 'rgba16f')]); if (last) { gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, last.f); for (const k of [M.a, M.b]) { gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, k.f); gl.blitFramebuffer(0, 0, last.w, last.h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.LINEAR); } history = Math.min(history, 12); } else history = 0; old.forEach(G.free); G.free(M.mb); (M.bl || []).forEach(G.free); M.mb = G.target([G.tex(w, h, 'rgba16f')]); M.bl = []; let a = w, b = h; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); M.bl.push(G.target([G.tex(a, b, 'rgba16f')])); if (i) M.bl.push(null); } M.bl = M.bl.filter(Boolean); M.bu = M.bl.map((x) => x); };

  // ---------- one frame ----------
  // o: { ms, s, v, yaw, pitch, tan: [x, y], sway: [roll, lift], dt, clip: [x0,y0,x1,y1] in 0..1 }
  const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  View.EYE = { up: 2.42, side: 0.91 };      // eye 1.2 m above the carriage floor, 0.6 m in from the glass
  View.frame = function (o) {
    const t = W.track(o.s), fx = t.fx, fz = t.fz, E = View.EYE, gy = 1 / Math.hypot(1, t.grade); cam.s = o.s; cam.x = t.x - fz * E.side; cam.z = t.z + fx * E.side; cam.y = t.y + E.up + (o.sway ? o.sway[1] : 0);
    const cy = Math.cos(o.yaw), sy = Math.sin(o.yaw), cp = Math.cos(o.pitch), sp = Math.sin(o.pitch), F = G.norm([(-fz * cy + fx * sy) * cp, sp + t.grade * sy * cp, (fx * cy + fz * sy) * cp]); let R = G.norm(G.cross(F, [0, 1, 0])), U = G.cross(R, F); const roll = (o.sway ? o.sway[0] : 0) - clamp(t.curve * o.v * o.v / 9.8 * 0.5, -0.06, 0.06) * 0, rc = Math.cos(roll), rs = Math.sin(roll); { const r2 = R.map((v, i) => v * rc + U[i] * rs), u2 = U.map((v, i) => v * rc - R[i] * rs); R = r2; U = u2; }
    const wx = o.wx || W.weather(o.ms, smooth(250, 600, t.y)); light = View.light = Light.now(o.ms, wx); if (o.tunnel) light.lamp = mix(light.lamp, 1, o.tunnel); const L = light, near = 0.9, far = 60000; frame++;
    const jit = [halton(frame % 32 + 1, 2) - 0.5, halton(frame % 32 + 1, 3) - 0.5], jx = jit[0] * 2 / M.main.w, jy = jit[1] * 2 / M.main.h, V = G.basis(R, U, F), VP0 = G.mul(G.lens(o.tan[0], o.tan[1], near, far), V), VP = G.mul(G.lens(o.tan[0], o.tan[1], near, far, jx, jy), V);
    const place = { x: cam.x, y: cam.y, z: cam.z }, move = was ? [place.x - was.x, place.y - was.y, place.z - was.z] : [0, 0, 0]; if (Math.hypot(...move) > 40) { history = 0; move.fill(0); }
    const tick = o.tick || o.ms, time = (tick / 1000) % 4096, beat = frame % 4096;   // every slow drift in the sky and water repeats exactly in 4096 seconds, so the wrap can't be seen
    // light first: sky, bounce, mountain shadows
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    if (frame % (4 * View.q.every) === 1 || !history) { G.to(M.sky); G.use(P.lut, { uSun: L.sun, uMoon: L.moon.slice(0, 3), uE: L.skyE, uEV: L.ev, uCloud: wx.cloud, uFloor: 5.5e-9 }); G.full(); gl.bindTexture(gl.TEXTURE_2D, T.sky.t); gl.generateMipmap(gl.TEXTURE_2D); G.to(M.env); G.use(P.env, { uSky: T.sky, uL: L.dir, uLc: L.beam }); G.full(); gl.bindTexture(gl.TEXTURE_2D, T.env.t); gl.generateMipmap(gl.TEXTURE_2D); }
    if (!farDir || G.dot(farDir, L.dir) < 0.999995) { farDir = L.dir; G.to(M.far); G.use(P.farshade, { uHgt: T.hgt, uL: L.dir, uN: COUNTRY.n, uCell: COUNTRY.size / COUNTRY.n }); G.full(); }
    const drift = [(tick / 1000 / 7000 % 1) * 56, (tick / 1000 / 21000 % 1) * 56, (tick / 1000 / 6144) % 1, (tick / 1000 / 20480) % 1]; const beamy = L.beam[0] + L.beam[1] + L.beam[2] > 1e-4, busy = beamy && shadows(L, t, fx, fz); paint(L, wx, fx, fz, drift, busy || frame % 4 === 1);
    const sh = (k) => { const q = shades[k]; if (!q) return new Float32Array(16); const m = q.m.slice(), dx = cam.x - q.x, dy = cam.y - q.y, dz = cam.z - q.z; for (let r = 0; r < 3; r++) m[12 + r] += m[r] * dx + m[4 + r] * dy + m[8 + r] * dz; return m; };
    const lampsNow = g.Extras ? Extras.lamps(cam, L) : { n: 0, p: new Float32Array(56), c: new Float32Array(56) };
    const U0 = View.common = { uL: L.dir, uLc: beamy ? L.beam : [0, 0, 0], uCamW: [cam.x, cam.y, cam.z], uSky: T.sky, uEnv: T.env, uNoise: T.noise, uMask: T.mask, uFar: T.far, uSh0: T.sh[0], uSh1: T.sh[1], uShM0: sh(0), uShM1: sh(1), uMist: [2.2e-5 + 1.6e-4 * wx.mist + 6e-4 * wx.snow, 1 / 90, Math.max(0, t.y - 30), 2.5e-6], uT: time, uFrame: beat, uLamp: L.lamp, uHalf: COUNTRY.size / 2, uTF: [fx, 0, fz], uTR: [-fz, 0, fx], uTrain: [0.365, E.up, E.side, o.lampOn === undefined ? 1 : o.lampOn], uLP: lampsNow.p, uLC: lampsNow.c, uLN: lampsNow.n, uVP: VP, uLeaf: T.leaf, uImA: T.imA, uImN: T.imN, uWind: 0.4 + wx.wind, uBuilt: T.built, uHgt: T.hgt, uHs: T.hs, uClouds: T.clouds, uOver: L.over, uCS: [wx.cloud, drift[0], drift[1], wx.cloud > 0.03 && wx.cloud < 0.9 ? 1 : 0], uQ: [1 / T.sh[0].w, 1 / T.sh[1].w, View.q.taps, View.q.lake], uMirror: View.q.mirror, uRays: View.q.rays };
    // the country
    G.to(M.main); const c = o.clip || [0, 0, 1, 1], w = M.main.w, h = M.main.h; gl.enable(gl.SCISSOR_TEST); const X0 = Math.floor(c[0] * w), Y0 = Math.floor(c[1] * h), sc = [X0, Y0, Math.ceil(c[2] * w) - X0, Math.ceil(c[3] * h) - Y0]; gl.scissor(...sc); gl.clearColor(0, 0, 0, 1); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); let draws = 0;
    const tl = (c[0] * 2 - 1) * o.tan[0], tr = (c[2] * 2 - 1) * o.tan[0], ql = Math.hypot(1, tl), qr = Math.hypot(1, tr);      // only what the window itself can show, not the whole screen
    const sees = (x, z, r) => { const dx = x - cam.x, dz = z - cam.z, a = dx * F[0] + dz * F[2], b = dx * R[0] + dz * R[2]; r += 7; return a > -r && b - a * tr < r * qr && a * tl - b < r * ql; }, beside = (q, d, r) => { const e = W.track(q.s + 32); return sees(e.x - e.fz * d, e.z + e.fx * d, r); }, near_ = (q) => Math.abs(W.gap(q.s + A.len / 2, cam.s));
    const list = [...strips.values()].sort((a, b) => near_(a) - near_(b)), off = (q) => [q.ox - cam.x, -cam.y, q.oz - cam.z];
    G.use(P.tree, U0); let made = 0; for (const q of list) if (near_(q) < View.q.solid && beside(q, 24, 44)) { if (View.q.woods && !q.t0f && near_(q) < 130 && made < 2) { made++; if (!M.full) M.full = [...Models.full().map(plant), ...M.trees.slice(3)]; q.t0f = whole(q.close, M.full); q.all.push(...q.t0f); } G.set({ uO: off(q) }); for (const m of View.q.woods && near_(q) < 130 && q.t0f || q.t0) { G.draw(m, m.count); draws++; } }
    if (View.q.woods) for (const q of list) { q.solid = near_(q) < 300 && beside(q, 78, 50); if (!q.solid) continue; if (!q.t1f && made < 2) { made++; q.t1f = whole(q.wood); q.all.push(...q.t1f); } if (!q.t1f) { q.solid = false; continue; } G.set({ uO: off(q) }); for (const m of q.t1f) { G.draw(m, m.count); draws++; } }
    if (g.Extras) draws += Extras.solid(U0, cam, sees) + Extras.stalks(U0, cam, sees, o.v);
    G.use(P.land, U0, { uWhat: 0 }); for (const q of list) if (near_(q) < 330 && beside(q, 12, 58)) { G.set({ uO: off(q), uW: [((q.ox % 1024) + 1024) % 1024, ((q.oz % 1024) + 1024) % 1024] }); G.draw(q.near); draws++; }
    G.use(P.imp, U0, { uSun: 0 }); for (const q of list) { if (q.t0c && near_(q) >= View.q.solid && near_(q) < 330 && beside(q, 24, 44)) { G.set({ uO: off(q) }); G.draw(q.t0c, q.t0c.count); draws++; } if (q.t1a && !(View.q.woods && q.solid) && beside(q, 78, 50)) { G.set({ uO: off(q) }); G.draw(q.t1a, q.t1a.count); draws++; } if (q.t1 && beside(q, 262, 165)) { G.set({ uO: off(q) }); G.draw(q.t1, q.t1.count); draws++; } }
    G.use(P.land, U0, { uWhat: 0 }); for (const q of list) { const e = W.track(q.s + 32); if (sees(e.x - e.fz * 230, e.z + e.fx * 230, 215)) { G.set({ uO: off(q), uW: [((q.ox % 1024) + 1024) % 1024, ((q.oz % 1024) + 1024) % 1024] }); G.draw(q.far); draws++; } }
    const td = [...tiles.values()].filter((q) => sees(q.x + 256, q.z + 256, 380)).sort((a, b) => Math.hypot(a.x + 256 - cam.x, a.z + 256 - cam.z) - Math.hypot(b.x + 256 - cam.x, b.z + 256 - cam.z)), toff = (q) => [q.x - cam.x, -cam.y, q.z - cam.z], i0 = Math.floor(cam.s / A.len); let lo = 0, hi = 0; while (strips.has((((i0 + lo - 1) % A.count) + A.count) % A.count) && lo > -20) lo--; while (strips.has((i0 + hi) % A.count) && hi < 20) hi++;
    const rib = [(i0 + lo) * A.len - cam.s, (i0 + hi) * A.len - cam.s];
    G.use(P.imp, U0, { uSun: 0 }); for (const q of td) if (q.trees) { G.set({ uO: toff(q) }); G.draw(q.trees, q.trees.count); draws++; }
    G.use(P.land, U0, { uWhat: 1 }); for (const q of td) { G.set({ uO: toff(q), uW: [((q.x % 1024) + 1024) % 1024, ((q.z % 1024) + 1024) % 1024], uRib: [rib[0], rib[1], W.gap(q.s, cam.s)] }); G.draw(q.mesh); draws++; }
    G.use(P.far, U0, { uWhat: 2, uN: COUNTRY.n, uCell: COUNTRY.size / COUNTRY.n, uBS: 8192 }); const H = COUNTRY.size / 2, blocks = []; for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const x = i * 8192 - H, z = j * 8192 - H; if (sees(x + 4096, z + 4096, 5800)) blocks.push([Math.hypot(x + 4096 - cam.x, z + 4096 - cam.z), i, j, x, z]); } blocks.sort((a, b) => a[0] - b[0]); for (const [, i, j, x, z] of blocks) { G.set({ uB: [i * 8192, j * 8192], uO: [x - cam.x, -cam.y, z - cam.z] }); G.draw(M.block); draws++; }
    const eye = { uR: R, uU: U, uF: F, uTan: o.tan }; gl.disable(gl.DEPTH_TEST); G.to(M.flat); gl.scissor(...sc); gl.enable(gl.BLEND); gl.blendFunc(gl.ZERO, gl.SRC_COLOR); if (View.q.looks) G.use(P.nook, { uDepth: M.main.d, ...eye, uNF: [near, far], uFrame: beat, uLooks: View.q.looks }), G.full(); gl.disable(gl.BLEND); G.to(M.main); gl.enable(gl.DEPTH_TEST);
    const sid = (o.ms / 864e5 * 1.0027379 % 1) * 6.28318, turn = (v) => { const la = 56 / 57.2958, ca = Math.cos(sid), sa = Math.sin(sid), px = [0, Math.sin(la), -Math.cos(la)], ex = [1, 0, 0], ez = G.cross(ex, px); return [0, 1, 2].map((k) => v[0] * (ca * ex[k] + sa * ez[k]) + v[1] * px[k] + v[2] * (-sa * ex[k] + ca * ez[k])); };
    gl.depthMask(false); G.use(P.sky, U0, eye); G.set({ uSunD: L.sun, uMoonD: L.moon.slice(0, 3), uCloud: wx.cloud, uAurora: wx.aurora, uEV: L.ev, uMoonE: L.moon[1] > -0.02 ? 1 : 0, uDark: L.dark, uGal: turn([0.48, 0.45, 0.753]) }); G.full();
    if (L.dark > 0.02 && wx.cloud < 0.97) { const a = (o.ms / 864e5 * 1.0027379 % 1) * 6.28318, la = 56 / 57.2958, ca = Math.cos(a), sa = Math.sin(a), px = [0, Math.sin(la), -Math.cos(la)], ex = [1, 0, 0], ez = G.cross(ex, px), r3 = [ca * ex[0] + sa * ez[0], ca * ex[1] + sa * ez[1], ca * ex[2] + sa * ez[2], ...px, -sa * ex[0] + ca * ez[0], -sa * ex[1] + ca * ez[1], -sa * ex[2] + ca * ez[2]]; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); G.use(P.star, U0, { uTurn: new Float32Array(r3), uPx: Math.max(1, M.main.h / 700), uDark: L.dark * L.dark }); gl.bindVertexArray(M.stars.v); gl.drawArrays(gl.POINTS, 0, 5200); gl.disable(gl.BLEND); }
    if (g.Extras) draws += Extras.glow(U0, eye, cam, L, wx, o); gl.depthMask(true); gl.disable(gl.DEPTH_TEST);
    if (View.q.shafts && beamy && wx.cloud < 0.85 && !(o.tunnel > 0.5)) { G.to(M.flat); gl.scissor(...sc); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); G.use(P.shaft, U0, { uDepth: M.main.d, ...eye, uNF: [near, far], uSteps: View.q.shafts, uThick: 1e-3 + 4.5e-3 * wx.mist + 1e-3 * wx.snow }); G.full(); gl.disable(gl.BLEND); }
    // settle, blur, glow
    const [cur, old] = frame & 1 ? [M.a, M.b] : [M.b, M.a], back = { uDepth: M.main.d, ...eye, uNF: [near, far], uWas: was ? was.vp : VP0, uMove: move }; const s2 = [Math.floor(c[0] * cur.w), Math.floor(c[1] * cur.h)], sb = [...s2, Math.ceil(c[2] * cur.w) - s2[0], Math.ceil(c[3] * cur.h) - s2[1]]; G.to(cur); gl.scissor(...sb); G.use(P.taa, back, { uJit: jit, uNow: M.main.c[0], uOld: old.c[0], uKeep: history ? (o.still ? 1 - 1 / Math.min(40, history + 1) : 0.9) : 0 }); G.full();
    G.to(M.mb); gl.scissor(...sb); G.use(P.blur, back, { uNow: cur.c[0], uShut: clamp(0.0095 / Math.max(o.dt || 0.0167, 0.004), 0, 1), uFrame: beat, uSmear: View.q.smear }); G.full(); gl.disable(gl.SCISSOR_TEST);
    if (g.Extras) Extras.flakes(U0, eye, cam, L, wx, o, M.mb, M.main.d);
    let src = M.mb; for (let i = 0; i < M.bl.length; i++) { G.to(M.bl[i]); G.use(P.down, { uNow: src.c[0], uFirst: i ? 0 : 1 }); G.full(); src = M.bl[i]; }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = M.bl.length - 1; i > 0; i--) { G.to(M.bl[i - 1]); G.use(P.up, { uNow: M.bl[i].c[0], uAdd: T.black || (T.black = G.tex(1, 1, 'rgba8', { data: new Uint8Array(4) })), uK: 0.85 }); G.full(); } gl.disable(gl.BLEND);
    was = { ...place, vp: VP0 }; history++; View.stats = { draws, strips: strips.size, tiles: tiles.size, waiting: queue.length }; View.out = { now: M.mb.c[0], glow: M.bl[0].c[0], soft: M.bl, eye, track: t }; return View.out;
  };
  View.cut = () => { history = 0; was = null; sky.stamp++; };
  // The clouds: a picture right round the sky, of which one tile is freshened each frame.
  const sky = { stamp: 1, done: new Int32Array(120), when: new Int32Array(120), dir: null, cover: 0, since: 0, rush: 0 };
  function paint(L, wx, fx, fz, drift, busy) {
    if (!sky.dir || ++sky.since > 50) { if (sky.dir && (G.dot(sky.dir, L.dir) < 0.9998 || Math.abs(sky.cover - wx.cloud) > 0.04)) sky.rush = 110; sky.dir = L.dir; sky.cover = wx.cloud; sky.since = 0; } sky.rush--;      // the hour is being turned: catch up faster
    const need = new Set(); for (let a = -14; a <= 80; a += 6) { const c = Math.cos(a / 57.3), s = Math.sin(a / 57.3), az = Math.atan2(fx * c + fz * s, -fz * c + fx * s); need.add(Math.floor(((az / 6.2831853 + 0.5) % 1) * 30) % 30); }
    const list = []; for (const c of need) for (let r = 0; r < 3; r++) list.push(c * 4 + r); list.sort((a, b) => (sky.done[a] === sky.stamp ? 1e9 : 0) + sky.when[a] - (sky.done[b] === sky.stamp ? 1e9 : 0) - sky.when[b]); let n = 0;
    G.to(M.clouds); G.use(P.cloud, { uVol: T.vol, uDrift: [drift[2], drift[3]], uNoise: T.noise, uL: L.dir, uCS: [wx.cloud, 0, 0, 0], uAt: [cam.x / 1000 + drift[0], cam.z / 1000 + drift[1]], uAlt: cam.y / 1000, uSteps: View.q.puffs, uSeed: (frame * 0.618034) % 1, uFrame: frame % 64 });
    const CW = M.clouds.w, CH = M.clouds.h; if (frame % View.q.every) busy = true;
    for (const k of list) { const fresh = sky.done[k] !== sky.stamp; if (!fresh && (n || busy)) break; if (n >= 3) break; const c = k >> 2, r = k & 3, x0 = Math.round(c * CW / 30), x1 = Math.round((c + 1) * CW / 30), y0 = Math.round(r * CH * 0.28125), y1 = Math.round((r + 1) * CH * 0.28125); gl.viewport(x0, y0, x1 - x0, y1 - y0); G.set({ uTile: [x0 / CW, y0 / CH, x1 / CW, y1 / CH] }); gl.enable(gl.BLEND); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); for (let i = 0; i < (fresh ? 4 : 1); i++) { gl.blendColor(0, 0, 0, fresh ? 1 / (i + 1) : sky.rush > 0 ? 0.5 : 0.18); if (i) G.set({ uSeed: (frame * 0.618034 + i / 4) % 1, uFrame: (frame + i * 17) % 64 }); G.full(); } if (fresh) G.set({ uSeed: (frame * 0.618034) % 1 }); gl.disable(gl.BLEND); sky.done[k] = sky.stamp; sky.when[k] = frame; n++; }
  }
  View.show = function () { G.to(null); G.use(P.plain, { uNow: View.out.now, uGlow: View.out.glow, uWB: light.wb, uNight: light.dark }); G.full(); };

  // Shadow pictures stay put in the world and are only retaken when the train has moved on. Each is drawn a part a
  // frame on a spare sheet, then swapped in, so no single frame has to do it all. Says whether it did any work.
  const parts = [];
  function shadows(L, t, fx, fz) {
    if (parts.length) { parts.shift()(); return true; }
    const real = Math.min(130, View.q.solid + 10); [[0, 150, 7 * View.q.slack], [1, 640, 40 * View.q.slack]].forEach(([k, size, slack]) => {
      const q = shades[k], mx = cam.x - fz * size * 0.36 + fx * (slack * 0.5 + size * 0.24), mz = cam.z + fx * size * 0.36 + fz * (slack * 0.5 + size * 0.24); if (q && (parts.length || Math.hypot(cam.x - q.x, cam.z - q.z) < slack && G.dot(q.d, L.dir) > 0.999999 && q.n === version)) return;
      const l = L.dir, up = Math.abs(l[1]) > 0.98 ? [1, 0, 0] : [0, 1, 0], r = G.norm(G.cross(up, l)), u = G.cross(l, r), h = size / 2, D = k ? 900 : 350, me = { x: cam.x, y: cam.y, z: cam.z, s: cam.s }, n = version, c = [mx - cam.x, t.y - cam.y, mz - cam.z], a = -G.dot(r, c), b = -G.dot(u, c), e = G.dot(l, c), v = new Float32Array([r[0] / h, u[0] / h, -l[0] / D, 0, r[1] / h, u[1] / h, -l[1] / D, 0, r[2] / h, u[2] / h, -l[2] / D, 0, a / h, b / h, e / D, 1]), f = G.norm([l[0], 0, l[2]]), near_ = (s) => Math.abs(W.gap(s.s + 32, me.s)), lim = k ? 620 : 210;
      const part = (draw, first) => () => { G.to(M.sh2[k]); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); if (first) gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); draw(); gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.DEPTH_TEST); };
      const cards_ = (odd) => { G.use(P.hideimp, { uVP: v, uImA: T.imA, uFace: f, uSun: 1 }); for (const s of strips.values()) if ((s.i & 1) === odd && near_(s) < lim) { G.set({ uO: [s.ox - me.x, -me.y, s.oz - me.z] }); for (const m of [s.tl, s.t1, s.t1a, k || near_(s) >= real ? s.t0c : null]) if (m) G.draw(m, m.count); } };
      const jobs = [part(() => { if (!k) { G.use(P.hide, { uVP: v, uLeaf: T.leaf, uT: 0, uWind: 0 }); for (const s of strips.values()) if (near_(s) < real) { G.set({ uO: [s.ox - me.x, -me.y, s.oz - me.z] }); for (const m of s.t0) G.draw(m, m.count); } } if (g.Extras) Extras.cast(v, me, k); }, true), part(() => cards_(0)), part(() => cards_(1))];
      const done = () => { const m = v.map((x) => x); for (let i = 0; i < 4; i++) for (let r2 = 0; r2 < 3; r2++) m[i * 4 + r2] = v[i * 4 + r2] * 0.5 + (i === 3 ? 0.5 : 0); [M.sh[k], M.sh2[k]] = [M.sh2[k], M.sh[k]]; [T.sh[k], T.sh2[k]] = [T.sh2[k], T.sh[k]]; shades[k] = { m, x: me.x, y: me.y, z: me.z, d: l, n }; };
      if (!q) { jobs.forEach((j) => j()); done(); } else { const end = jobs.pop(); parts.push(...jobs, () => { end(); done(); }); }
    });
    if (parts.length) { parts.shift()(); return true; } return false;
  }
  View.parts = { P, T, M };
})(typeof globalThis !== 'undefined' ? globalThis : window);
