// Development only: times every quality level at several sizes, for Quality.PRICE. Load perf.js first, then await price({ h, at, off, wx })
window.price = async function (q, levels) {
  const out = []; for (const l of levels || [0, 1, 2, 3]) for (const [cw, ch, k, part] of [[1920, 1080, 1, 1], [1920, 1080, 1, 0.55], [1920, 1080, 0.6, 1], [960, 540, 1, 0.8]]) { const p = Quality.LEVELS[l].part * part, w = cw * k, h = ch * k, r = await perf({ ...q, level: l, canvas: [cw, ch], size: [w, h, p], quick: true }); out.push([l, cw * ch / 1e6, w * h / 1e6, w * h * p * p / 1e6, r.all, r.p95, r.cpu, r.draws]); } return out;
};
