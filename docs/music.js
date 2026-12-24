// music.js — the little radio on the table. Old carols, all long out of copyright, played slowly on soft
// instruments that are made here from scratch. The station follows the clock, so you always tune in to whatever is on.
(function (g) {
  'use strict';
  const Music = g.Music = { on: false, title: '' };
  const hash = (a, b, c) => { let h = (a | 0) * 374761393 ^ (b | 0) * 668265263 ^ (c | 0) * 1274126177; h = Math.imul(h ^ (h >>> 13), 1103515245); h = Math.imul(h ^ (h >>> 15), 2654435761); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const dice = (seed) => { let i = 0; return () => hash(seed, i++, 7717); };

  // ---------- the songs ----------
  // Tunes are written in C or A minor and moved to their own key. "g4/1.5" is a note and how many beats it lasts;
  // up is how many beats come before the first full bar. Chords go bar by bar, "Dm9:2 G13:1" sharing a bar out.
  const SONGS = [
    { name: 'Silent Night', beats: 3, bpm: 84, key: -2, up: 0, tune: 'g4/1.5 a4/.5 g4/1 e4/3 g4/1.5 a4/.5 g4/1 e4/3 d5/2 d5/1 b4/3 c5/2 c5/1 g4/3 a4/2 a4/1 c5/1.5 b4/.5 a4/1 g4/1.5 a4/.5 g4/1 e4/3 a4/2 a4/1 c5/1.5 b4/.5 a4/1 g4/1.5 a4/.5 g4/1 e4/3 d5/2 d5/1 f5/1.5 d5/.5 b4/1 c5/3 e5/3 c5/1.5 g4/.5 e4/1 g4/1.5 f4/.5 d4/1 c4/3 -/3',
      chords: 'C^9|C^9|Am7|Em7|Dm9|G13|C^9|C13|F^9|Dm9|Em7|Am9|F^9|Dm9|C^9|A7|Dm9|G13|Am9|Am9|C^9|G13|C^9|C^9' },
    { name: 'We Wish You a Merry Christmas', beats: 3, bpm: 104, key: 0, up: 1, tune: 'g4/1 c5/1 c5/.5 d5/.5 c5/.5 b4/.5 a4/1 a4/1 a4/1 d5/1 d5/.5 e5/.5 d5/.5 c5/.5 b4/1 g4/1 g4/1 e5/1 e5/.5 f5/.5 e5/.5 d5/.5 c5/1 a4/1 g4/.5 g4/.5 a4/1 d5/1 b4/1 c5/2 g4/1 c5/1 c5/1 c5/1 b4/2 b4/1 c5/1 b4/1 a4/1 g4/2 d5/1 e5/1 d5/1 c5/1 g5/1 g4/1 g4/.5 g4/.5 a4/1 d5/1 b4/1 c5/2',
      chords: 'C^9|F^9|D9|G13|E7|Am9|Dm9:2 G13:1|C^9|Am7|Em7|D13|G13|C^9|C^9|Dm9:2 G13:1|C^9' },
    { name: 'Jingle Bells', beats: 4, bpm: 88, key: -3, up: 0, tune: 'e5/1 e5/1 e5/2 e5/1 e5/1 e5/2 e5/1 g5/1 c5/1.5 d5/.5 e5/4 f5/1 f5/1 f5/1.5 f5/.5 f5/1 e5/1 e5/1 e5/.5 e5/.5 e5/1 d5/1 d5/1 e5/1 d5/2 g5/2 e5/1 e5/1 e5/2 e5/1 e5/1 e5/2 e5/1 g5/1 c5/1.5 d5/.5 e5/4 f5/1 f5/1 f5/1.5 f5/.5 f5/1 e5/1 e5/1 e5/.5 e5/.5 g5/1 g5/1 f5/1 d5/1 c5/4',
      chords: 'C^9|Am9|C^9|Gm9 C13|F^9|F^9:1 Em7:3|D13|G13|C^9|Am9|C^9|Gm9 C13|F^9|F^9:1 A7:3|Dm9 G13|C^9' },
    { name: 'Deck the Halls', beats: 4, bpm: 86, key: -4, up: 0, tune: 'g5/1.5 f5/.5 e5/1 d5/1 c5/1 d5/1 e5/1 c5/1 d5/.5 e5/.5 f5/.5 d5/.5 e5/1.5 d5/.5 c5/1 b4/1 c5/2 g5/1.5 f5/.5 e5/1 d5/1 c5/1 d5/1 e5/1 c5/1 d5/.5 e5/.5 f5/.5 d5/.5 e5/1.5 d5/.5 c5/1 b4/1 c5/2 d5/1.5 e5/.5 f5/1 d5/1 e5/1.5 f5/.5 g5/1 d5/1 e5/.5 f#5/.5 g5/1 a5/.5 b5/.5 c6/1 b5/1 a5/1 g5/2 g5/1.5 f5/.5 e5/1 d5/1 c5/1 d5/1 e5/1 c5/1 a5/.5 a5/.5 a5/.5 a5/.5 g5/1.5 f5/.5 e5/1 d5/1 c5/2',
      chords: 'C^9|Am9|Dm9 Em7|Dm9:1 G13:1 C^9:2|C^9|Am9|Dm9 Em7|Dm9:1 G13:1 C^9:2|G13|C^9|Em7 D13|G^9:1 D13:1 G13:2|C^9|Am9|F^9 C^9|Dm9:1 G13:1 C^9:2' },
    { name: 'God Rest Ye Merry, Gentlemen', beats: 4, bpm: 84, key: -2, up: 1, minor: true, tune: 'a4/1 a4/1 e5/1 e5/1 d5/1 c5/1 b4/1 a4/1 g4/1 a4/1 b4/1 c5/1 d5/1 e5/3 a4/1 a4/1 e5/1 e5/1 d5/1 c5/1 b4/1 a4/1 g4/1 a4/1 b4/1 c5/1 d5/1 e5/3 e5/1 f5/1 d5/1 e5/1 f5/1 g5/1 a5/1 e5/1 d5/1 c5/1 a4/1 b4/1 c5/1 d5/2 c5/1 d5/1 e5/2 f5/1 e5/1 e5/1 d5/1 c5/1 b4/1 a4/2 c5/.5 b4/.5 a4/1 d5/2 c5/1 d5/1 e5/1 f5/1 g5/1 a5/1 e5/1 d5/1 c5/1 b4/1 a4/3',
      chords: 'Am9|F^9|F^9 Dm9|E7|Am9|F^9|F^9 Dm9|Am9 C13|Dm9|C^9|Am9|G13|C^9|Am9 F^9|Am9|Dm9|C^9|Am9 E7|Am9' },
    { name: 'What Child Is This?', beats: 3, bpm: 96, key: -1, up: 1, minor: true, tune: 'a4/1 c5/2 d5/1 e5/1.5 f5/.5 e5/1 d5/2 b4/1 g4/1.5 a4/.5 b4/1 c5/2 a4/1 a4/1.5 g#4/.5 a4/1 b4/2 g#4/1 e4/2 a4/1 c5/2 d5/1 e5/1.5 f5/.5 e5/1 d5/2 b4/1 g4/1.5 a4/.5 b4/1 c5/1.5 b4/.5 a4/1 g#4/1.5 f#4/.5 g#4/1 a4/3 a4/3 g5/3 g5/1.5 f#5/.5 e5/1 d5/2 b4/1 g4/1.5 a4/.5 b4/1 c5/2 a4/1 a4/1.5 g#4/.5 a4/1 b4/2 g#4/1 e4/3 g5/3 g5/1.5 f#5/.5 e5/1 d5/2 b4/1 g4/1.5 a4/.5 b4/1 c5/1.5 b4/.5 a4/1 g#4/1.5 f#4/.5 g#4/1 a4/3 a4/2',
      chords: 'Am9|Am9|G13|Em7|F^9|Dm9|E7|E7|Am9|Am9|G13|Em7|F^9|E7|Am9|Am9|C^9|C^9|G13|Em7|F^9|Dm9|E7|E7|C^9|C^9|G13|Em7|F^9|E7|Am9|Am9' },
    { name: 'The First Noel', beats: 3, bpm: 88, key: 2, up: 1, tune: 'e4/.5 d4/.5 c4/1.5 d4/.5 e4/.5 f4/.5 g4/2 a4/.5 b4/.5 c5/1 b4/1 a4/1 g4/2 a4/.5 b4/.5 c5/1 b4/1 a4/1 g4/1 a4/1 b4/1 c5/1 g4/1 f4/1 e4/2 e4/.5 d4/.5 c4/1.5 d4/.5 e4/.5 f4/.5 g4/2 c5/.5 b4/.5 a4/2 a4/1 g4/3 c5/1 b4/1 a4/1 g4/1 a4/1 b4/1 c5/1 g4/1 f4/1 e4/2',
      chords: 'C^9|Em7|F^9|C^9|F^9|G13|C^9:2 G13:1|C^9|C^9|Em7|F^9|Em7|Am7|G13|C^9:2 G13:1|C^9' },
    { name: 'O Christmas Tree', beats: 3, bpm: 86, key: -1, up: 0.5, tune: 'g4/.5 c5/.75 c5/.25 c5/1.5 d5/.5 e5/.75 e5/.25 e5/1.5 e5/.5 d5/.5 e5/.5 f5/1 b4/1 d5/1 c5/1.5 g4/.5 c5/.75 c5/.25 c5/1.5 d5/.5 e5/.75 e5/.25 e5/1.5 e5/.5 d5/.5 e5/.5 f5/1 b4/1 d5/1 c5/1.5 g5/.5 g5/.5 e5/.5 a5/1.5 g5/.5 g5/.5 f5/.5 f5/1.5 f5/.5 f5/.5 d5/.5 g5/1.5 f5/.5 f5/.5 e5/.5 e5/1.5 g4/.5 c5/.75 c5/.25 c5/1.5 d5/.5 e5/.75 e5/.25 e5/1.5 e5/.5 d5/.5 e5/.5 f5/1 b4/1 d5/1 c5/1.5',
      chords: 'C^9|Am7|Dm9:2 G13:1|C^9|C^9|Am7|Dm9:2 G13:1|C^9|C^9|A7:1 Dm9:2|G13|C^9|C^9|Am7|Dm9:2 G13:1|C^9' },
    { name: 'Good King Wenceslas', beats: 4, bpm: 90, key: -1, up: 0, tune: 'c5/1 c5/1 c5/1 d5/1 c5/1 c5/1 g4/2 a4/1 g4/1 a4/1 b4/1 c5/2 c5/2 c5/1 c5/1 c5/1 d5/1 c5/1 c5/1 g4/2 a4/1 g4/1 a4/1 b4/1 c5/2 c5/2 g5/1 f5/1 e5/1 d5/1 e5/1 d5/1 c5/2 a4/1 g4/1 a4/1 b4/1 c5/2 c5/2 g4/1 g4/1 a4/1 b4/1 c5/1 c5/1 d5/2 g5/1 f5/1 e5/1 d5/1 c5/2 f5/2 c5/4',
      chords: 'C^9|Am7|Dm9 G13|C^9|C^9|Am7|Dm9 G13|C^9|C^9|C^9 Am7|Dm9 G13|C^9|Em7|Am7 D9|G13|Am7 F^9|C^9' },
    { name: 'Away in a Manger', beats: 3, bpm: 90, key: -3, up: 1, tune: 'g5/1 g5/1 f5/1 e5/1 e5/1 d5/1 c5/1 c5/1 b4/1 a4/1 g4/2 g4/1 g4/1 a4/1 g4/1 g4/1 d5/1 b4/1 a4/1 g4/1 c5/1 e5/2 g5/1 g5/1 f5/1 e5/1 e5/1 d5/1 c5/1 c5/1 b4/1 a4/1 g4/2 g4/1 f5/1 e5/1 d5/1 e5/1 d5/1 c5/1 d5/1 a4/1 b4/1 c5/2',
      chords: 'C^9|Am7|F^9|C^9|G13|G13|Am7|C^9|C^9|Am7|F^9|C13|Dm9|Am7|Dm9:2 G13:1|C^9' },
    { name: 'O Come, All Ye Faithful', beats: 4, bpm: 88, key: -2, up: 1, tune: 'c5/1 c5/2 g4/1 c5/1 d5/2 g4/2 e5/1 d5/1 e5/1 f5/1 e5/2 d5/1 c5/1 c5/2 b4/1 a4/1 b4/1 c5/1 d5/1 e5/1 b4/2 a4/1.5 g4/.5 g4/4 g5/2 f5/1 e5/1 f5/2 e5/2 d5/1 e5/1 c5/1 d5/1 b4/1.5 a4/.5 g4/1 c5/1 c5/1 b4/1 c5/1 d5/1 c5/2 g4/1 e5/1 e5/1 d5/1 e5/1 f5/1 e5/2 d5/1 e5/1 f5/1 e5/1 d5/1 c5/1 b4/2 c5/1 f5/1 e5/2 d5/1.5 c5/.5 c5/3',
      chords: 'C^9|G13|C^9 F^9|C^9 Am7|Am7 D13|G^9 Em7|D13|G13|C^9|Dm9 C^9|G13 Am7|Em7 C^9|Am7 Dm9|C^9|C^9 F^9|C^9|Dm9|G13 F^9|C^9 G13|C^9' },
    { name: 'O Come, O Come, Emmanuel', beats: 4, bpm: 88, key: 0, up: 1, minor: true, tune: 'a4/1 c5/1 e5/1 e5/1 e5/1 d5/1 f5/1 e5/1 d5/1 c5/3 d5/1 e5/1 c5/1 a4/1 c5/1 d5/1 b4/1 a4/1 g4/1 a4/3 d5/1 d5/1 a4/1 a4/1 b4/1 c5/2 b4/1 a4/1 g4/3 c5/1 d5/1 e5/1 e5/1 e5/1 d5/1 f5/1 e5/1 d5/1 c5/3 g5/1 g5/3 e5/1 e5/3 e5/1 d5/1 f5/1 e5/1 d5/1 c5/3 d5/1 e5/1 c5/1 a4/1 c5/1 d5/1 b4/1 a4/1 g4/1 a4/3',
      chords: 'Am9|Dm9 Em7|F^9|Am9|G13 Em7|Am9|Dm9|Am7 F^9|G13|C^9|Dm9 Em7|F^9|C^9|Am9|Dm9 Em7|F^9|Am9|G13 Em7|Am9' },
    { name: 'Auld Lang Syne', beats: 4, bpm: 82, key: -4, up: 1, tune: 'g4/1 c5/1.5 c5/.5 c5/1 e5/1 d5/1.5 c5/.5 d5/1 e5/1 c5/1.5 c5/.5 e5/1 g5/1 a5/3 a5/1 g5/1.5 e5/.5 e5/1 c5/1 d5/1.5 c5/.5 d5/1 e5/1 c5/1.5 a4/.5 a4/1 g4/1 c5/3 a5/1 g5/1.5 e5/.5 e5/1 c5/1 d5/1.5 c5/.5 d5/1 a5/1 g5/1.5 e5/.5 e5/1 g5/1 a5/3 c6/1 g5/1.5 e5/.5 e5/1 c5/1 d5/1.5 c5/.5 d5/1 e5/1 c5/1.5 a4/.5 a4/1 g4/1 c5/3',
      chords: 'C^9|Dm9 G13|C^9 C13|F^9|Am7|Dm9 G13|F^9 G13|C^9|Am7|Dm9 G13|C^9 C13|F^9|C^9|Dm9 G13|F^9 G13|C^9' },
  ];
  const STEP = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }, SHAPE = { '^9': [4, 7, 11, 14], m9: [3, 7, 10, 14], m7: [3, 7, 10, 12], 13: [4, 10, 14, 21], 9: [4, 7, 10, 14], 7: [4, 7, 10, 12] };
  const pitch = (n) => STEP[n[0]] + (n[1] === '#' ? 1 : 0) + 12 * (+n[n.length - 1] + 1);
  function read(s) {
    if (s.notes) return s; let at = -s.up; s.notes = []; for (const w of s.tune.split(' ')) { const [n, d] = w.split('/'); if (n !== '-') s.notes.push({ at, len: +d, m: pitch(n) + s.key }); at += +d; }
    const bars = (text) => { const out = []; text.split('|').forEach((bar, i) => { const list = bar.trim().split(/\s+/); let p = 0; for (const c of list) { const [name, len] = c.split(':'), L = len ? +len : s.beats / list.length; out.push({ at: i * s.beats + p, len: L, root: STEP[name[0].toLowerCase()] + s.key, kind: name.slice(1) }); p += L; } }); return out; };
    s.harmony = bars(s.chords); s.bars = s.chords.split('|').length; s.short = at - s.bars * s.beats;      // short: how the tune's end meets its own pick-up; must come to minus up, or 0
    s.vamp = bars(s.minor ? 'Am9|F^9|Dm9|E7' : 'C^9|Am9|Dm9|G13'); s.rest = bars(s.minor ? 'Am9|F^9|Am9|Am9' : 'C^9|F^9|C^9|C^9');
    const beat = 60 / s.bpm, turns = Math.max(2, Math.round(112 / (s.bars * s.beats * beat))); s.plan = [['in', 4]]; for (let i = 0; i < turns; i++) { s.plan.push(['tune', s.bars]); if (i < turns - 1) s.plan.push(['vamp', 4]); } s.plan.push(['out', 4]);
    s.total = s.plan.reduce((a, p) => a + p[1], 0) * s.beats * beat + 5; return s;
  }
  Music.songs = () => SONGS.map(read);

  // ---------- who plays what, when ----------
  // Turns a song into a list of single sounds. The seed changes the small things: fills, ghost notes, which instrument leads.
  function arrange(s, seed) {
    read(s); const r = dice(seed), out = [], B = s.beats, spb = 60 / s.bpm, swing = 0.055 + 0.03 * r(); let bar0 = 0, turn = 0; const LEADS = ['box', 'guitar', 'vibes', 'keys'], first = Math.floor(r() * 4);
    const time = (b) => { const i = Math.floor(b + 1e-6), f = Math.max(0, b - i), k = f < 0.5 ? f * (0.5 + swing) / 0.5 : 0.5 + swing + (f - 0.5) * (0.5 - swing) / 0.5; return (i + k) * spb; };
    const add = (b, what, o) => out.push({ t: Math.max(0, time(b) + (o.late || 0) + (r() - 0.5) * 0.012), what, ...o });
    for (const [part, bars] of s.plan) {
      const zero = bar0 * B, H = part === 'tune' ? s.harmony : part === 'out' ? s.rest : s.vamp, notes = part === 'tune' ? s.notes : [], lead = LEADS[(first + turn) % 4], end = bars * B;
      // chords, with their notes kept in one comfortable octave so they lead into each other
      H.forEach((c, i) => {
        const mine = notes.filter((n) => n.at < c.at + c.len && n.at + n.len > c.at && (n.len >= 1 || n.at === c.at)).map((n) => n.m % 12); let v = SHAPE[c.kind].map((x) => (c.root + x + 120) % 12);
        v = v.map((x) => mine.some((m) => (m - x + 12) % 12 === 1) ? (c.kind === '^9' ? (c.root + 9 + 120) % 12 : -1) : x).filter((x, k, a) => x >= 0 && a.indexOf(x) === k); const low = 53, V = v.map((x) => low + ((x - low) % 12 + 12) % 12).sort((a, b) => a - b); c.voices = V;
        const strum = (b, len, vol) => V.forEach((m, k) => add(zero + b, 'keys', { m, len: len * spb, vol: vol * (0.86 + 0.2 * r()), late: k * 0.014 })); const last = part === 'out' && c.at >= 2 * B; if (last && c.at > 2 * B) return;
        strum(c.at, last ? 2.4 * B : c.len * 0.96, 0.62); if (!last && c.len >= 3) { const q = r(); if (q < 0.55) strum(c.at + (B === 4 ? 2.5 : 2), B === 4 ? 1.4 : 0.9, 0.36); else if (q < 0.75 && B === 4) { strum(c.at + 1.5, 0.45, 0.30); strum(c.at + 3, 0.9, 0.30); } }
        if (part !== 'in' && r() < 0.5 || part === 'out') V.forEach((m, k) => k && add(zero + c.at, 'pad', { m: m + (k === 3 ? 0 : 12), len: (last ? 2 * B : c.len) * spb, vol: 0.5 }));
        // bass: the root, then something that walks towards the next chord
        const nx = H[i + 1] || H[0], lowr = (x) => 31 + ((x - 31) % 12 + 12) % 12, a = lowr(c.root), z = lowr(nx.root), quiet = part === 'in' && c.at < 2 * B; if (!quiet) { add(zero + c.at, 'bass', { m: a, len: (last ? 2 * B : Math.min(c.len, c.len >= 3 ? 1.9 : 1.6)) * spb, vol: 0.9, late: 0.006 }); if (!last && c.len >= 3) { const q = r(); if (B === 4) { add(zero + c.at + 2.5, 'bass', { m: q < 0.5 ? a : a + 7 > 45 ? a - 5 : a + 7, len: 0.95 * spb, vol: 0.7 }); if (r() < 0.45) add(zero + c.at + 3.5, 'bass', { m: z + (r() < 0.5 ? 1 : -1), len: 0.42 * spb, vol: 0.55 }); } else add(zero + c.at + 2, 'bass', { m: q < 0.6 ? (a + 7 > 45 ? a - 5 : a + 7) : z + (z > a ? -2 : 2), len: 0.9 * spb, vol: 0.6 }); } }
      });
      // the tune
      const lift = lead === 'box' ? 12 : 0; notes.forEach((n, i) => { const b = zero + n.at, on = Math.abs(n.at % 1) < 0.01, vol = (on ? 0.9 : 0.72) * (0.9 + 0.2 * r()); let m = n.m + lift; while (m > 91) m -= 12; if (lead !== 'box' && m < 60) m += 12; add(b, lead, { m, len: n.len * spb * 1.05, vol, late: 0.016, top: 1 }); if (turn > 0 && n.len >= 2 && r() < 0.4) add(b - 0.12, lead, { m: m - 2 + (r() < 0.5 ? 0 : 1) * 0, len: 0.1, vol: vol * 0.35, top: 1 }); if (turn > 0 && lead !== 'box' && n.len >= 2 && r() < 0.35) add(b, 'box', { m: m + 12 > 91 ? m : m + 12, len: 1, vol: 0.34, top: 1 }); });
      // little answers while the tune is holding its breath
      const gaps = part === 'tune' ? notes.filter((n) => n.len >= 3).map((n) => [n.at + 1, n.len - 1.5]) : part === 'vamp' ? [[1, 3], [B + 0.5, 2], [2 * B + 1, 3]] : part === 'in' ? [[B + 1, 2]] : [[1, 2]];
      for (const [at, room] of gaps) { if (r() > (part === 'tune' ? 0.55 : 0.85)) continue; const c = H.filter((x) => x.at <= at + 0.01).pop(), V = c.voices, dir = r() < 0.65 ? -1 : 1, who = part === 'tune' ? (lead === 'box' ? 'vibes' : 'box') : ['box', 'vibes', 'guitar'][Math.floor(r() * 3)], n = Math.min(Math.floor(room / 0.5) + 1, 3 + Math.floor(r() * 3)); let k = dir < 0 ? V.length * 2 - 1 : 0; for (let i = 0; i < n; i++) { const m = V[k % V.length] + 12 * Math.floor(k / V.length) + 12; add(zero + at + i * 0.5, who, { m, len: 1.2, vol: (0.36 + 0.12 * r()) * (1 - i * 0.07) }); k = Math.max(0, k + dir * (r() < 0.8 ? 1 : 2)); } }
      // drums
      for (let b = 0; b < bars; b++) {
        const at = zero + b * B, hush = part === 'in' && b < 2 || part === 'out' && b >= 2, thin = part === 'in' || part === 'out', fill = part !== 'out' && b === bars - 1; if (hush) { if (part === 'out' && b === 2) { add(at, 'kick', { vol: 0.7 }); add(at, 'sleigh', { vol: 0.5 }); } continue; }
        if (B === 4) { add(at, 'kick', { vol: 1 }); if (b % 2 || r() < 0.3) add(at + 2.5, 'kick', { vol: 0.8 }); else add(at + 2, 'kick', { vol: 0.72 }); if (r() < 0.22) add(at + 1.75, 'kick', { vol: 0.42 }); if (!thin) { add(at + 1, 'snare', { vol: 0.8, late: 0.014 }); add(at + 3, 'snare', { vol: 0.86, late: 0.014 }); if (r() < 0.3) add(at + 2.75, 'snare', { vol: 0.16 }); if (fill) { add(at + 3.5, 'snare', { vol: 0.32 }); add(at + 3.75, 'snare', { vol: 0.42 }); } } }
        else { add(at, 'kick', { vol: 1 }); if (b % 2) add(at + 1.5, 'kick', { vol: 0.55 }); if (!thin) { add(at + 2, 'snare', { vol: 0.62, late: 0.014 }); if (r() < 0.25) add(at + 1.5, 'snare', { vol: 0.14 }); if (fill) add(at + 2.5, 'snare', { vol: 0.34 }); } }
        for (let e = 0; e < B * 2; e++) { if (thin && e % 2) continue; const open = e === B * 2 - 1 && r() < 0.16; add(at + e / 2, open ? 'open' : 'hat', { vol: (e % 2 ? 0.42 : 0.62) * (0.75 + 0.4 * r()) }); if (r() < 0.10) add(at + e / 2 + 0.25, 'hat', { vol: 0.22 }); }
        if (part === 'tune' ? turn !== 1 || s.name === 'Jingle Bells' : part === 'vamp') for (let e = 0; e < B; e++) { add(at + e, 'sleigh', { vol: e % 2 ? 0.55 : 0.36 }); if (s.name === 'Jingle Bells') add(at + e + 0.5, 'sleigh', { vol: 0.22 }); }
      }
      if (part === 'tune') turn++; bar0 += bars;
    }
    out.sort((a, b) => a.t - b.t); return { name: s.name, total: s.total, spb, events: out };
  }
  Music.arrange = arrange;

  // ---------- the station: which song is on at a given moment ----------
  let hop = 0; const whole = () => Music.songs().reduce((a, s) => a + s.total, 0);
  const shuffled = (n) => { const r = dice(n * 31 + 5), order = SONGS.map((_, i) => i); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; } return order; };
  function tuned(ms) { const T = whole(), sec = ms / 1000 + hop, n = Math.floor(sec / T), order = shuffled(n); if (order[0] === shuffled(n - 1).pop()) order.splice(0, 2, order[1], order[0]); let at = sec - n * T, k = 0; while (at >= SONGS[order[k]].total && k < order.length - 1) at -= SONGS[order[k++]].total; return { song: SONGS[order[k]], seed: n * 97 + order[k], at }; }

  // ---------- instruments ----------
  let ac, out, bus = null, F = {}, B = {}, now = null, base = 0, timer = 0, plucks = new Map();
  const gain = (v, to) => { const n = ac.createGain(); n.gain.value = v; if (to) n.connect(to); return n; }, filt = (type, f, q, to, dB) => { const n = ac.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; if (dB) n.gain.value = dB; if (to) n.connect(to); return n; };
  const made = (sec, fn, ch) => { const n = Math.floor(ac.sampleRate * sec), b = ac.createBuffer(ch || 1, n, ac.sampleRate); for (let c = 0; c < (ch || 1); c++) fn(b.getChannelData(c), n, ac.sampleRate, c); return b; }, rnd = () => Math.random() * 2 - 1, hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function kit() {
    B.kick = made(0.42, (d, n, R) => { let p = 0; for (let i = 0; i < n; i++) { const t = i / R; p += (47 + 82 * Math.exp(-t * 36)) / R; d[i] = (Math.sin(p * 6.2832) * Math.exp(-t * 8.5) + rnd() * 0.10 * Math.exp(-t * 260)) * Math.min(1, (n - i) / 900); } });
    B.snare = made(0.3, (d, n, R) => { let a = 0, b = 0; for (let i = 0; i < n; i++) { const t = i / R, w = rnd(); a += (w - a) * 0.42; b += (a - b) * 0.05; d[i] = ((a - b) * 0.85 * (Math.exp(-t * 21) + 0.5 * Math.exp(-t * 90)) + Math.sin(6.2832 * (182 * t + 1.1 * (1 - Math.exp(-t * 60)))) * 0.42 * Math.exp(-t * 27)) * Math.min(1, (n - i) / 900); } });
    const hat = (k) => (d, n, R) => { let a = 0, b = 0; for (let i = 0; i < n; i++) { const t = i / R, w = rnd(); a += (w - a) * 0.55; b += (w - a - b) * 0.75; d[i] = b * Math.exp(-t * k) * Math.min(1, (n - i) / 400); } }; B.hat = made(0.09, hat(62)); B.open = made(0.42, hat(11));
    B.sleigh = made(0.36, (d, n, R) => { const P = Array.from({ length: 26 }, () => [3100 + 6200 * Math.random(), Math.random() * 6.28, 0.4 + 0.6 * Math.random(), Math.random() * 0.05, 16 + 26 * Math.random()]); for (let i = 0; i < n; i++) { const t = i / R; let v = 0; for (const [f, p, a, s, k] of P) if (t > s) v += Math.sin(6.2832 * f * t + p) * a * Math.exp(-(t - s) * k); d[i] = v / 9 * Math.min(1, i / 60, (n - i) / 900); } });
    B.dust = made(13, (d, n, R) => { let a = 0, y = 0, e = 0; for (let i = 0; i < n; i++) { const w = rnd(); a = a * 0.97 + w * 0.03; if (Math.random() < 6.5 / R) e = Math.pow(Math.random(), 3.5) * 0.8 + 0.02; if (Math.random() < 34 / R) e = Math.max(e, 0.035 * Math.random()); e *= 0.90; y += (rnd() * e - y) * 0.6; d[i] = y * 1.6 + a * 0.05 + w * 0.0016; } }, 2);
    B.room = made(1.9, (d, n) => { let y = 0; for (let i = 0; i < n; i++) { const t = i / n; y += (rnd() * Math.pow(1 - t, 3) - y) * (0.55 - 0.42 * t); d[i] = y; } }, 2);
  }
  // A plucked string: a short burst of noise going round and round, losing a little brightness each time.
  function pluck(m) { let b = plucks.get(m); if (b) return b; b = made(1.9, (d, n, R) => { const f = hz(m), P = R / f, N = Math.floor(P - 0.5), fr = P - 0.5 - N, line = new Float32Array(N + 1); let y = 0, s = 0; for (let i = 0; i <= N; i++) { y += (rnd() - y) * 0.30; line[i] = y; s += y; } for (let i = 0; i <= N; i++) line[i] -= s / (N + 1); let k = 0, last = 0, ap = 0, ax = 0; const c = (1 - fr) / (1 + fr), loss = Math.pow(0.001, 1 / (f * 2.6)); for (let i = 0; i < n; i++) { const v = line[k], lp = (v + last) * 0.5 * loss; last = v; const o = c * lp + ax - c * ap; ax = lp; ap = o; line[k] = o; k = (k + 1) % N; d[i] = v * 2.1 * Math.min(1, (n - i) / 2000); } }); plucks.set(m, b); return b; }
  function osc(type, f, t, end, to) { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(to); o.start(t); o.stop(end); return o; }
  function env(t, a, peak, tau, off, rel, to) { const e = ac.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(peak, t + a); e.gain.setTargetAtTime(0, t + a, tau); e.gain.cancelScheduledValues(off); e.gain.setTargetAtTime(0, off, rel); e.connect(to); return e; }
  const PLAY = {
    keys(t, o) { const f = hz(o.m), off = t + Math.max(0.12, o.len), end = off + 0.7, e = env(t, 0.005, 0.105 * o.vol * (o.top ? 1.8 : 1), o.top ? 1.0 : 1.5, off, 0.11, F.keys), c = osc('sine', f, t, end, e), g1 = ac.createGain(), v = o.vol; g1.gain.setValueAtTime(f * (0.35 + 1.15 * v), t); g1.gain.setTargetAtTime(f * 0.16, t, 0.32); g1.connect(c.frequency); osc('sine', f * 1.0006, t, end, g1); const e2 = env(t, 0.002, 0.020 * v, 0.055, t + 0.3, 0.03, F.keys); osc('sine', f * 6.98, t, t + 0.4, e2); },
    vibes(t, o) { const f = hz(o.m), off = t + Math.max(0.3, o.len), end = off + 1.1, e = env(t, 0.004, 0.17 * o.vol, 0.9, off, 0.22, F.vibes); osc('sine', f, t, end, e); const e2 = env(t, 0.002, 0.034 * o.vol, 0.12, t + 0.5, 0.05, F.vibes); osc('sine', f * 3.99, t, t + 0.7, e2); },
    box(t, o) { const f = hz(o.m), end = t + 2.3, e = env(t, 0.002, 0.15 * o.vol, 0.42, t + 1.7, 0.15, F.box); osc('sine', f, t, end, e); const e2 = env(t, 0.001, 0.045 * o.vol, 0.09, t + 0.5, 0.04, F.box); osc('sine', f * 2.756, t, t + 0.6, e2); const e3 = env(t, 0.001, 0.016 * o.vol, 0.035, t + 0.2, 0.02, F.box); osc('sine', f * 5.404, t, t + 0.3, e3); },
    guitar(t, o) { const s = ac.createBufferSource(); s.buffer = pluck(o.m); const off = t + Math.max(0.25, o.len), e = ac.createGain(); e.gain.setValueAtTime(0.34 * o.vol, t); e.gain.setTargetAtTime(0, off, 0.09); s.connect(e); e.connect(F.guitar); s.start(t); s.stop(off + 0.6); },
    pad(t, o) { const f = hz(o.m), off = t + o.len, end = off + 1.6, e = ac.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(0.020 * o.vol, t + 0.7); e.gain.setTargetAtTime(0, off, 0.35); e.connect(F.pad); osc('sawtooth', f * 1.0025, t, end, e); osc('sawtooth', f * 0.9972, t, end, e); },
    bass(t, o) { const f = hz(o.m), off = t + o.len, end = off + 0.4, e = env(t, 0.012, 0.225 * o.vol, 1.3, off, 0.05, F.bass); osc('sine', f, t, end, e); const e2 = env(t, 0.008, 0.10 * o.vol, 0.35, off, 0.04, F.bass); osc('triangle', f * 2, t, end, e2); },
  };
  for (const [k, v, to] of [['kick', 0.46, 'drum'], ['snare', 0.30, 'drum'], ['hat', 0.17, 'tick'], ['open', 0.11, 'tick'], ['sleigh', 0.14, 'tick']]) PLAY[k] = (t, o) => { const s = ac.createBufferSource(); s.buffer = B[k]; s.playbackRate.value = k === 'kick' ? 1 : 0.94 + 0.12 * Math.random(); s.connect(gain(v * o.vol, F[to])); s.start(t); if (k === 'kick') { const p = F.duck.gain; p.setTargetAtTime(1 - 0.30 * o.vol, t, 0.012); p.setTargetAtTime(1, t + 0.09, 0.13); } };

  function open() {
    ac = new (g.AudioContext || g.webkitAudioContext)({ latencyHint: 'playback' }); kit();
    out = gain(0); const lim = ac.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 3; lim.attack.value = 0.008; lim.release.value = 0.25; out.connect(lim); lim.connect(ac.destination);
    // tape: a soft ceiling, a duller top, and a slow wander in speed
    const warm = ac.createWaveShaper(), curve = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; curve[i] = Math.tanh(1.7 * x) / 1.7; } warm.curve = curve; const wow = ac.createDelay(0.1); wow.delayTime.value = 0.02; for (const [f, a] of [[0.43, 0.0016], [0.91, 0.0005], [5.7, 0.000035]]) { const o = ac.createOscillator(); o.frequency.value = f; o.connect(gain(a, wow.delayTime)); o.start(); }
    F.tape = filt('highpass', 38, 0.6, filt('lowpass', 6200, 0.35, filt('highshelf', 3000, 0.7, filt('peaking', 320, 0.8, warm, 1.5), -3))); warm.connect(wow); wow.connect(out);
    F.room = ac.createConvolver(); F.room.buffer = B.room; F.room.connect(gain(0.8, F.tape)); F.duck = gain(1, F.tape); fresh();
    const dust = ac.createBufferSource(); dust.buffer = B.dust; dust.loop = true; dust.connect(gain(0.16, out)); dust.start();
  }
  // Everything planned goes through one set of mixer channels, thrown away when the radio is switched off or the song skipped.
  function fresh() {
    if (bus) { const b = bus, t = ac.currentTime; b.forEach((n) => { n.gain.cancelScheduledValues(t); n.gain.setTargetAtTime(0, t, 0.05); }); setTimeout(() => b.forEach((n) => n.disconnect()), 500); } F.duck.gain.cancelScheduledValues(0); F.duck.gain.value = 1; bus = [];
    const ch = (vol, send, pan, to) => { const n = gain(vol); bus.push(n); let e = n; if (pan && ac.createStereoPanner) { e = ac.createStereoPanner(); e.pan.value = pan; n.connect(e); } e.connect(to || F.duck); if (send) e.connect(gain(send, F.room)); return n; };
    F.keys = ch(1.0, 0.22, -0.12); F.vibes = filt('lowpass', 3600, 0.5, ch(1.0, 0.45, 0.18)); F.box = ch(0.95, 0.55, 0.22); F.guitar = filt('lowpass', 2900, 0.6, ch(1.0, 0.35, -0.2)); F.pad = filt('lowpass', 820, 0.4, ch(1, 0.5)); F.bass = filt('lowpass', 520, 0.5, ch(0.9, 0, 0, F.tape)); F.drum = filt('lowpass', 3800, 0.4, ch(1, 0.10, 0, F.tape)); F.tick = ch(1, 0.12, 0.28);
    const trem = ac.createOscillator(); trem.frequency.value = 4.3; trem.connect(gain(0.10, bus[0].gain)); trem.start(); trem.stop(ac.currentTime + 6e4);
  }
  // Looks a few seconds ahead and hands each sound to its instrument; called a few times a second.
  function plan(ahead) {
    if (!now) return; const t = ac.currentTime, till = t + ahead; for (;;) { while (now.i < now.set.events.length && base + now.set.events[now.i].t < till) { const e = now.set.events[now.i++], at = base + e.t; if (at >= t - 0.01) PLAY[e.what](Math.max(at, t + 0.005), e); } if (base + now.set.total > till) break; base += now.set.total; const n = tuned(now.ms + (now.set.total - now.from) * 1000 + 40); now = { set: arrange(n.song, n.seed), i: 0, ms: now.ms + (now.set.total - now.from) * 1000 + 40, from: 0 }; }
  }
  function tune() { const ms = Music.clock(), n = tuned(ms); now = { set: arrange(n.song, n.seed), i: 0, ms, from: n.at }; base = ac.currentTime + 0.25 - n.at; while (now.i < now.set.events.length && now.set.events[now.i].t < n.at) now.i++; Music.title = n.song.name; }
  // The hiss and swoop of finding the station.
  function dial() { const t = ac.currentTime, s = ac.createBufferSource(); s.buffer = B.dust; s.loop = true; s.playbackRate.value = 3; const f = filt('bandpass', 900, 1.1), e = ac.createGain(); f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(3400, t + 0.45); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(0.9, t + 0.05); e.gain.setTargetAtTime(0, t + 0.35, 0.12); s.connect(f); f.connect(e); e.connect(out); s.start(t, Math.random() * 9); s.stop(t + 1.2); }
  const tick = () => { if (!Music.on || ac.state !== 'running') return; const real = Music.clock(), mine = now.ms + (ac.currentTime - base - now.from) * 1000; if (Math.abs(real - mine) > 4000) { fresh(); tune(); } plan(2.6); Music.title = ac.currentTime < base ? Music.title : now.set.name; };

  Music.clock = () => Date.now(); Music.level = 0.72;
  Music.start = async function () { if (Music.on) return; if (!ac) open(); await ac.resume(); Music.on = true; fresh(); dial(); tune(); out.gain.cancelScheduledValues(0); out.gain.setTargetAtTime(Music.level, ac.currentTime + 0.1, 0.45); plan(2.6); clearInterval(timer); timer = setInterval(tick, 300); };
  Music.stop = function () { if (!Music.on) return; Music.on = false; clearInterval(timer); out.gain.cancelScheduledValues(0); out.gain.setTargetAtTime(0, ac.currentTime, 0.12); setTimeout(() => { if (!Music.on) { fresh(); ac.suspend(); } }, 800); };
  Music.next = function () { if (!Music.on) return; const n = tuned(Music.clock()); hop += n.song.total - n.at + 0.05; fresh(); dial(); tune(); plan(2.6); };
  // For testing: plays a stretch of one song into whatever context it is given.
  Music.try = function (ctx, i, from, len, seed) { const Real = g.AudioContext; g.AudioContext = function () { return ctx; }; ac = null; bus = null; plucks = new Map(); open(); g.AudioContext = Real; out.gain.value = Music.level; const set = arrange(SONGS[i], seed || 1); for (const e of set.events) if (e.t >= from && e.t < from + len) PLAY[e.what](e.t - from + 0.02, e); return set; };
})(typeof window === 'undefined' ? globalThis : window);
