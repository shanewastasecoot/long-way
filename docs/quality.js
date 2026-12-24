// quality.js — how much is asked of the graphics card. Four levels, a rough price for each, and the pilot that
// picks one for this device and keeps adjusting. Nothing is drawn here, so tools/pace.js can test it on its own.
(function (g) {
  'use strict';
  const Q = g.Quality = {};
  // dpr, wide: the finest the picture may get. part: how big the outside is drawn before it is rebuilt at full size.
  // shade, taps: the two shadow pictures, and looks per shadow. looks: for shaded corners (0 = none). lake, mirror: steps
  // along a reflection, and looks at the clouds in it. clouds, puffs, every: the sky picture, steps through a cloud, and
  // how often it is freshened, a piece at a time. rays: northern lights. smear: motion blur. reach: how far the detailed country goes (m).
  // grass (m), flakes: how much of each. solid: how far along the line the nearest trees are real trees and not pictures
  // of trees (m). woods: real trees further from the line too, out to about 110 m. slack: how far before shadows are retaken.
  // shafts: steps for sunbeams in the air (0 = none).
  Q.LEVELS = [
    { name: 'Low', dpr: 1.25, wide: 1600, part: 0.58, shade: [1024, 512], taps: 3, looks: 0, lake: 11, mirror: 2, clouds: [2048, 256], puffs: 24, every: 3, rays: 12, smear: 5, solid: 80, slack: 1.8, reach: 2300, grass: 34, flakes: 0.45, woods: false, shafts: 0 },
    { name: 'Medium', dpr: 1.5, wide: 2048, part: 0.62, shade: [1536, 768], taps: 4, looks: 5, lake: 16, mirror: 4, clouds: [3072, 384], puffs: 32, every: 2, rays: 18, smear: 7, solid: 140, slack: 1.3, reach: 2900, grass: 48, flakes: 0.7, woods: false, shafts: 0 },
    { name: 'High', dpr: 1.5, wide: 2560, part: 0.70, shade: [2048, 1024], taps: 5, looks: 8, lake: 22, mirror: 6, clouds: [4096, 512], puffs: 40, every: 1, rays: 26, smear: 9, solid: 330, slack: 1, reach: 3300, grass: 62, flakes: 1, woods: false, shafts: 10 },
    { name: 'Highest', dpr: 2, wide: 3840, part: 1, shade: [4096, 2048], taps: 12, looks: 16, lake: 40, mirror: 14, clouds: [8192, 1024], puffs: 64, every: 1, rays: 40, smear: 15, solid: 330, slack: 1, reach: 4200, grass: 100, flakes: 2, woods: true, shafts: 28 },
  ];
  // What a frame costs at each level, in milliseconds on the NVIDIA T400 this was made on: [whatever the size, then per
  // million pixels of screen, of outside once rebuilt, and of outside as drawn]. Measured with tools/price.js.
  Q.PRICE = [[1.4, 1.2, 1.1, 4.6], [1.6, 1.7, 0.5, 6.0], [2.1, 1.2, 1.5, 5.7], [6.5, 3.9, 0, 10.3]];
  // Every setting there is, best first: [level, sharpness].
  Q.NOTCHES = []; for (const [l, rs] of [[3, [1, 0.9, 0.8, 0.7]], [2, [1, 0.92, 0.84, 0.76]], [1, [1, 0.9, 0.8]], [0, [1, 0.88, 0.76, 0.64, 0.54]]]) for (const r of rs) Q.NOTCHES.push([l, r]);
  const LAST = Q.NOTCHES.length - 1, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mid = (l) => l.slice().sort((a, b) => a - b)[l.length >> 1];
  Q.top = (level) => Q.NOTCHES.findIndex((n) => n[0] === level);

  // W, H: the picture on screen. w, h: the outside once rebuilt. part: how much of that is really drawn each frame.
  // Losing sharpness comes off the outside first, and off the whole picture only at the lowest level.
  Q.size = function (n, win) { const [l, r] = Q.NOTCHES[n], L = Q.LEVELS[l], d = Math.min(win.dpr || 1, L.dpr), k = Math.min(1, L.wide / (Math.max(win.w, win.h) * d)) * (l ? 1 : 0.25 + 0.75 * r), full = l ? Math.min(1, 0.4 + 0.65 * r) : 1, W = Math.max(2, Math.round(win.w * d * k)), H = Math.max(2, Math.round(win.h * d * k)); return { W, H, w: Math.round(W * full), h: Math.round(H * full), part: L.part * (l ? r / full : 1) }; };
  Q.cost = function (n, win) { const p = Q.PRICE[Q.NOTCHES[n][0]], s = Q.size(n, win), out = s.w * s.h / 1e6; return p[0] + p[1] * s.W * s.H / 1e6 + p[2] * out + p[3] * out * s.part * s.part; };

  // Before anything has been timed: a phone, a tablet, or a computer?
  Q.guess = (d) => d.touch && Math.min(d.w, d.h) < 600 ? 0 : d.touch || (d.cores && d.cores <= 4) || (d.memory && d.memory <= 4) ? 1 : 2;

  // The pilot. `slow` is how this device compares with the T400: 0.5 is twice as fast, 4 is four times slower.
  // `blink` is how long the screen shows one picture (16.7 ms at 60 Hz). level: 0 to 3 to stay there, or null to choose.
  // Feed it every frame: gap = ms since the last one, load = ms the frame took to make, when that was measured.
  // cap: the highest level to pick by itself. It answers true when notch or beat (ms from one frame to the next) has changed.
  Q.pilot = function (win, o) {
    o = o || {}; const P = { win, slow: o.slow || 1, blink: o.blink || 1000 / 60, level: null, notch: 0, beat: 1000 / 60, changes: 0 }; let gaps = [], loads = [], span = 0, wait = 0, calm = 0, bad = 0, now = 0, upAt = -1e9, from = null, bars = {}, time = 120000, a = 0, b = LAST; const HOLD = 20000;
    // About 60 frames a second on any screen; and the steadier, slower beat for when even the plainest picture can't keep that up.
    const full = () => P.blink * Math.max(1, Math.floor(18.5 / P.blink)), half = () => P.blink * Math.max(1, Math.ceil(19.5 / P.blink)), room = (beat) => beat * 0.76;
    const slower = (beat) => beat > full() * 1.05, rank = (n, beat) => n + (slower(beat) ? 100 : 0);
    // A setting that turned out too heavy is left alone for a while, with everything above it, and for longer each time.
    const barred = (n, beat) => { const k = rank(n, beat); for (const q in bars) if (+q >= k && (+q >= 100) === (k >= 100) && now < bars[q]) return true; return false; }, bar = (n, beat) => { bars[rank(n, beat)] = now + time; time = Math.min(36e5, time * 1.7); }, fresh = () => { bars = {}; time = 120000; };
    P.best = function (ease) { const k = P.slow * (ease || 1); for (let n = a; n <= b; n++) if (k * Q.cost(n, P.win) <= room(full()) && !barred(n, full())) return [n, full()]; for (let n = Math.max(a, P.level === null ? Q.top(1) : a); n <= b; n++) if (k * Q.cost(n, P.win) <= room(half()) && !barred(n, half())) return [n, half()]; return [b, half()]; };
    const clear = () => { gaps = []; loads = []; span = 0; }, go = ([n, beat]) => { const same = n === P.notch && Math.abs(beat - P.beat) < 0.5; P.notch = n; P.beat = beat; wait = 1300; bad = calm = 0; clear(); if (!same) P.changes++; return !same; };
    P.start = () => go(P.best());
    P.choose = function (level) { P.level = level; a = level === null ? Q.top(o.cap === undefined ? 3 : o.cap) : Q.top(level); b = level === null ? LAST : Q.top(level) + Q.NOTCHES.filter((n) => n[0] === level).length - 1; fresh(); return P.start(); };
    P.resize = (w) => { if (Math.abs(w.w * w.h / (P.win.w * P.win.h) - 1) > 0.2) fresh(); P.win = w; return P.start(); };
    P.screen = (blink) => { P.blink = clamp(blink, 3, 50); fresh(); return P.start(); };
    P.rest = clear;
    // Timed flat out, frame after frame: the honest measurement, because a card with little to do slows itself down.
    P.timed = (ms, notch) => { P.slow = clamp(ms / Q.cost(notch, P.win), 0.02, 60); };
    P.frame = function (gap, load) {
      now += gap; if (gap > 400) { clear(); return false; } if (wait > 0) { wait -= gap; return false; }
      gaps.push(gap); span += gap; if (load !== undefined) loads.push(load); if (span < 1500 || gaps.length < 24) return false;
      const want = P.beat, at = P.notch, late = gaps.filter((x) => x > want + P.blink * 0.45).length / gaps.length, L = loads.length ? mid(loads) : null, price = Q.cost(P.notch, P.win), took = span; clear();
      // Late frames count against the graphics only if making them really took long. A phone saving its battery shows 30
      // pictures a second whatever is drawn, and a plainer picture wouldn't help.
      if (late > 0.10 && (L === null || L > want * 0.66)) {
        calm = 0; if (++bad < 2 && late < 0.4) return false; const was = P.slow; bar(at, want); if (from && now - upAt < 25000) { const to = from; from = null; return go(to); }      // the last step up was too much: back to what worked
        P.slow = L !== null ? clamp(L / price, was * 1.04, was * 2.5) : was * (late > 0.4 ? 1.35 : 1.12);
        let to = P.best(); if (rank(...to) <= rank(P.notch, want)) { to = P.notch < b ? [P.notch + 1, want] : [P.level === null ? Q.top(1) : a, half()]; if (rank(...to) <= rank(P.notch, want)) return false; P.slow = Math.max(P.slow, room(want) / price * 1.02); } return go(to);
      }
      bad = 0; if (late > 0.04) { calm = 0; return false; } calm += took;
      if (L !== null && L < P.slow * price * 0.92) P.slow += (Math.max(L / price, P.slow * 0.6) - P.slow) * 0.5;      // quicker than we thought
      if (calm < HOLD) return false;
      let to = P.best(1.12); if (rank(...to) >= rank(P.notch, want) && calm > Math.max(HOLD * 4, time * 0.7) && (L === null || L < want * 0.72)) { P.slow *= 0.9; calm = 0; to = P.best(1.06); }      // all quiet for a good while: cooled down, perhaps
      if (rank(...to) >= rank(P.notch, want)) return false; upAt = now; from = [at, want]; if (!slower(want) && !slower(to[1])) to[0] = Math.max(to[0], P.notch - 2); while (to[0] < P.notch && barred(...to)) to[0]++; return go(to);
    };
    return P;
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
