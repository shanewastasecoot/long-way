// Development only: records a stretch of one of the radio's songs to a WAV and measures it.
// await song('name', index, from, seconds, seed)   and   await solo('guitar', [60, 67, 72])  for how well in tune an instrument is
(async () => { if (!window.Music) await new Promise((ok) => { const e = document.createElement('script'); e.src = '/docs/music.js?' + Date.now(); e.onload = ok; document.head.append(e); }); })();
const FAKE = (len, rate) => { const off = new OfflineAudioContext(2, rate * len, rate); off.resume = async () => {}; return off; };
window.song = async function (name, i, from, len, seed) {
  const rate = 32000, off = FAKE(len, rate), t = performance.now(), set = Music.try(off, i, from, len - 1.5, seed), OO = OfflineAudioContext.prototype; const b = await off.startRendering(), took = performance.now() - t, n = b.length, L = b.getChannelData(0), R = b.getChannelData(1);
  let peak = 0, sum = 0, win = []; for (let k = 0; k < n; k++) { peak = Math.max(peak, Math.abs(L[k]), Math.abs(R[k])); sum += (L[k] * L[k] + R[k] * R[k]) / 2; if (k % rate === rate - 1) { win.push(+(10 * Math.log10(sum / rate + 1e-12)).toFixed(1)); sum = 0; } }
  const o = new DataView(new ArrayBuffer(44 + n * 4)), w = (p, s) => [...s].forEach((c, q) => o.setUint8(p + q, c.charCodeAt(0))); w(0, 'RIFF'); o.setUint32(4, 36 + n * 4, true); w(8, 'WAVEfmt '); o.setUint32(16, 16, true); o.setUint16(20, 1, true); o.setUint16(22, 2, true); o.setUint32(24, rate, true); o.setUint32(28, rate * 4, true); o.setUint16(32, 4, true); o.setUint16(34, 16, true); w(36, 'data'); o.setUint32(40, n * 4, true); for (let k = 0; k < n; k++) { o.setInt16(44 + k * 4, Math.max(-1, Math.min(1, L[k])) * 32767, true); o.setInt16(46 + k * 4, Math.max(-1, Math.min(1, R[k])) * 32767, true); }
  await fetch('/shot/' + name + '.wav', { method: 'POST', body: o.buffer }); return { song: set.name, ms: Math.round(took), peak: +peak.toFixed(3), dB: win.join(' ') };
};
