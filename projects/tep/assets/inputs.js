// inputs.js: what each model of the paper receives, drawn on the real stimulus features of one episode half.
// Data: features.png in this folder, written by pages/extract/tep/tep_extract.py: the 520 film features (250 video, 20 audio, 250 language; PCA of SlowFast,
// MFCC and BERT outputs, as released with the Algonauts 2025 challenge) at the 443 time points of the first half of Friends S5E21, standardised as the models receive
// them; gray = (z / 2.5 + 1) / 2 x 255, so values beyond +-2.5 are clipped. model.json gives the layer sizes of the LSTM that was fitted for the other figures.
// Computed here: the running mean over 25 time points (20 up to the delayed time point and 5 after it, as in the paper) and the spread (standard deviation) of the 520 values.
// Windows, for a response at time point t: one time point = column t-4 (delay of 4 time points); the 25-point mean = columns t-23 to t+1;
// ridge regression and LSTM = the 20 columns t-20 to t-1 (the sequence length of the released code).
const C = { purple: '#6C2280', teal: '#1F7A93', coral: '#C8402C', amber: '#C98A00', ink: '#1d1d1f', grey: '#6b6b70', mid: '#8a8590', light: '#d9d9de', pale: '#f4f1f6' };
const RDBU = ['#2166ac', '#4393c3', '#92c5de', '#d1e5f0', '#f7f7f7', '#fddbc7', '#f4a582', '#d6604d', '#b2182b'].map(h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
const rdbu = u => { const x = Math.min(1, Math.max(0, u)) * 8, i = Math.min(7, Math.floor(x)), f = x - i; return RDBU[i].map((v, k) => Math.round(v + (RDBU[i + 1][k] - v) * f)); };
const MODES = [['one', 'One time point'], ['mean', 'Mean of 25'], ['ridge', 'Ridge regression'], ['lstm', 'LSTM']];
const NT = 443, NF = 520, VMAX = 2.5, DELAY = 4;

export default function mount(root, kit, ctx) {
  const tx = (c, s, x, y, o = {}) => kit.text(c, s, x, y, Object.assign({ color: C.ink }, o, { size: Math.max(30, o.size || 30) }));      // never under 30 logical units: about 10 px on a phone
  const W = 1000, H = 960, st = { mode: 'ridge', t: 144, d: null };
  const host = kit.el('div', { class: 'ix-stage' }), read = kit.readout('Loading the features.');
  const seg = kit.segmented(MODES, v => { st.mode = v; update(); }, { value: st.mode, label: 'Input' });
  const sl = kit.slider({ min: 24, max: 438, step: 1, value: st.t, label: 'Response at time point', format: v => `${Math.round(v)} (${(Math.round(v) * 1.49 / 60).toFixed(1)} min)`, onInput: v => { st.t = Math.round(v); update(); } });
  root.append(kit.controls(seg), kit.controls(sl), host, read);

  const MX = 170, MY = 100, MW = 780, MH = 170, sx = i => MX + (i + 0.5) / NT * MW;
  const BY = 400, BH = 360;                                              // the panel of the chosen input
  const col = i => { const o = new Float32Array(NF); for (let r = 0; r < NF; r++) o[r] = st.d.z[r * NT + i]; return o; };
  const avg = (a, b) => { const o = new Float32Array(NF); for (let r = 0; r < NF; r++) { let s = 0; for (let k = a; k <= b; k++) s += st.d.z[r * NT + k]; o[r] = s / (b - a + 1); } return o; };
  const sd = a => { let m = 0; for (const x of a) m += x; m /= a.length; let s = 0; for (const x of a) s += (x - m) * (x - m); return Math.sqrt(s / a.length); };
  function strip(c, v, x, y, w, h) {                                      // one column of 520 values as a coloured strip
    const cv = document.createElement('canvas'); cv.width = 1; cv.height = NF; const g = cv.getContext('2d'), im = g.createImageData(1, NF);
    for (let r = 0; r < NF; r++) { const [R, G, B] = rdbu((v[r] / VMAX + 1) / 2); im.data[r * 4] = R; im.data[r * 4 + 1] = G; im.data[r * 4 + 2] = B; im.data[r * 4 + 3] = 255; }
    g.putImageData(im, 0, 0); c.save(); c.imageSmoothingEnabled = false; c.drawImage(cv, x, y, w, h); c.restore(); c.strokeStyle = C.mid; c.lineWidth = 2; c.strokeRect(x, y, w, h);
  }
  function wins() {
    const t = st.t, e = t - DELAY; return { one: [e, e], mean: [e - 19, e + 5], seq: [t - 20, t - 1], e };
  }
  function paint(c) {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H);
    if (!st.d) { tx(c, 'Loading the features', W / 2, H / 2, { size: 38, color: C.grey, align: 'center' }); return; }
    const w = wins(), m = st.mode, [a, b] = m === 'one' ? w.one : m === 'mean' ? w.mean : w.seq;
    tx(c, 'Film features of the first half of Friends S5E21', 30, 60, { size: 36, weight: 650 });
    c.save(); c.imageSmoothingEnabled = true; c.drawImage(st.d.map, MX, MY, MW, MH); c.restore(); c.strokeStyle = C.mid; c.lineWidth = 2; c.strokeRect(MX, MY, MW, MH);
    [['video', 0, 250], ['audio', 250, 270], ['language', 270, 520]].forEach(([n, r0, r1]) => { const y0 = MY + r0 / NF * MH, y1 = MY + r1 / NF * MH; c.strokeStyle = C.grey; c.lineWidth = 3; c.beginPath(); c.moveTo(MX - 8, y0 + 2); c.lineTo(MX - 8, y1 - 2); c.stroke(); });
    tx(c, 'video', MX - 16, MY + 0.24 * MH, { size: 26, align: 'right' }); tx(c, 'language', MX - 16, MY + 0.76 * MH, { size: 26, align: 'right' });
    [0, 2, 4, 6, 8, 10].forEach(mn => { const x = MX + (mn * 60 / 1.49) / NT * MW; c.beginPath(); c.moveTo(x, MY + MH); c.lineTo(x, MY + MH + 8); c.strokeStyle = C.ink; c.lineWidth = 1.5; c.stroke(); tx(c, String(mn), x, MY + MH + 36, { size: 26, color: C.grey, align: 'center' }); });
    tx(c, 'min', MX + MW + 6, MY + MH + 36, { size: 26, color: C.grey });
    const x0 = sx(a) - MW / NT / 2, x1 = sx(b) + MW / NT / 2;
    c.save(); c.fillStyle = 'rgba(108,34,128,0.14)'; c.fillRect(x0, MY - 6, Math.max(4, x1 - x0), MH + 12); c.strokeStyle = C.purple; c.lineWidth = 3.4; c.strokeRect(x0, MY - 6, Math.max(4, x1 - x0), MH + 12); c.restore();
    // the panel of the chosen input
    const cw = 40;
    if (m === 'one') {
      const v = col(w.e); strip(c, v, 300, BY, cw, BH);
      tx(c, `time point ${w.e}`, 300 + cw / 2, BY - 18, { size: 30, align: 'center', weight: 650, color: C.purple });
      tx(c, '520', 300 + cw + 24, BY + BH / 2 - 6, { size: 32, color: C.grey }); tx(c, 'numbers', 300 + cw + 24, BY + BH / 2 + 32, { size: 32, color: C.grey });
      tx(c, `spread of the 520 values: ${sd(v).toFixed(2)}`, 560, BY + BH + 64, { size: 30, color: C.ink, align: 'center' });
      tx(c, 'The model receives these 520 numbers and nothing else.', 500, BY + BH + 108, { size: 30, color: C.grey, align: 'center' });
    } else if (m === 'mean') {
      const v1 = col(w.e), vm = avg(a, b);
      strip(c, v1, 190, BY, cw, BH); strip(c, vm, 520, BY, cw, BH);
      tx(c, `one time point ${w.e}`, 190 + cw / 2, BY - 18, { size: 30, align: 'center', weight: 650 });
      tx(c, `mean of 25, ${a} to ${b}`, 520 + cw / 2, BY - 18, { size: 30, align: 'center', weight: 650, color: C.purple });
      tx(c, `${sd(v1).toFixed(2)}`, 190 + cw / 2, BY + BH + 48, { size: 38, align: 'center', weight: 700 }); tx(c, `${sd(vm).toFixed(2)}`, 520 + cw / 2, BY + BH + 48, { size: 38, align: 'center', weight: 700, color: C.purple });
      tx(c, 'spread of the 520 values', 355 + cw / 2, BY + BH + 96, { size: 28, color: C.grey, align: 'center' });
      tx(c, 'The order of the 25 time points is lost in the mean.', 640, BY + 140, { size: 30, color: C.grey });
    } else {
      const X0 = 70, WW = 520, n = 20, dx = WW / n;
      for (let k = 0; k < n; k++) strip(c, col(a + k), X0 + k * dx, BY, dx - 2, BH);
      tx(c, `20 time points, ${a} to ${b}`, X0 + WW / 2, BY - 18, { size: 30, weight: 650, color: C.purple, align: 'center' });
      tx(c, '−20', X0 + dx / 2, BY + BH + 34, { size: 26, color: C.grey, align: 'center' }); tx(c, '−1', X0 + WW - dx / 2, BY + BH + 34, { size: 26, color: C.grey, align: 'center' });
      tx(c, 'time points before the response', X0 + WW / 2, BY + BH + 68, { size: 26, color: C.grey, align: 'center' });
      if (m === 'ridge') {
        c.save(); c.strokeStyle = C.teal; c.fillStyle = C.teal; c.lineWidth = 4; c.beginPath(); c.moveTo(X0 + WW + 20, BY + BH / 2); c.lineTo(X0 + WW + 80, BY + BH / 2); c.stroke(); c.beginPath(); c.moveTo(X0 + WW + 92, BY + BH / 2); c.lineTo(X0 + WW + 72, BY + BH / 2 - 12); c.lineTo(X0 + WW + 72, BY + BH / 2 + 12); c.fill(); c.restore();
        tx(c, 'one list of', 820, BY + 90, { size: 30, color: C.teal, weight: 650, align: 'center' }); tx(c, '10,400 numbers', 820, BY + 128, { size: 30, color: C.teal, weight: 650, align: 'center' });
        tx(c, 'one weight each', 820, BY + 190, { size: 28, color: C.grey, align: 'center' }); tx(c, '10,401 parameters', 820, BY + 228, { size: 28, color: C.grey, align: 'center' });
        tx(c, 'Ridge regression sees the 20 time points at once, with no order.', 500, BY + BH + 116, { size: 30, color: C.grey, align: 'center' });
      } else {
        for (let k = 0; k < n - 1; k++) { c.save(); c.strokeStyle = C.coral; c.lineWidth = 2.4; c.beginPath(); c.moveTo(X0 + k * dx + dx / 2, BY + BH + 4); c.lineTo(X0 + (k + 1) * dx + dx / 2 - 6, BY + BH + 4); c.stroke(); c.restore(); }
        const P = st.d.params; tx(c, 'read in order,', 820, BY + 60, { size: 30, color: C.coral, weight: 650, align: 'center' }); tx(c, 'one step each', 820, BY + 98, { size: 30, color: C.coral, weight: 650, align: 'center' });
        tx(c, `layer 1: 520 → 64, ${P.l1.toLocaleString('en-US')}`, 820, BY + 170, { size: 26, color: C.grey, align: 'center' }); tx(c, `layer 2: 64 → 64, ${P.l2.toLocaleString('en-US')}`, 820, BY + 206, { size: 26, color: C.grey, align: 'center' });
        tx(c, `64 → 32 → 1, ${P.fc.toLocaleString('en-US')}`, 820, BY + 242, { size: 26, color: C.grey, align: 'center' }); tx(c, 'parameters in each', 820, BY + 290, { size: 26, color: C.grey, align: 'center' });
        tx(c, 'The LSTM reads the same 20 time points, one after another.', 500, BY + BH + 116, { size: 30, color: C.grey, align: 'center' });
      }
    }
  }
  const cvs = kit.canvas(host, { aspect: W / H, W, draw: paint, label: 'The 520 stimulus features over the first half of one episode as a heat map, with the time points that the chosen model receives marked, and under it the input itself: one column of 520 numbers, the mean of 25 columns, or 20 columns that ridge regression takes as one list of 10,400 numbers and that the LSTM reads in order.' });
  function update() { cvs.redraw(); say(); }
  function say() {
    if (!st.d) return; const w = wins(), [a, b] = st.mode === 'one' ? w.one : st.mode === 'mean' ? w.mean : w.seq;
    const name = { one: 'The one-time-point input', mean: 'The long-window input', ridge: 'The ridge regression input', lstm: 'The LSTM input' }[st.mode];
    const what = { one: `is the 520 features at time point ${w.e}`, mean: `is the mean of the 25 time points ${a} to ${b} (20 up to the delayed time point, 5 after it)`, ridge: `is the 20 time points ${a} to ${b} as one list of 10,400 numbers`, lstm: `is the 20 time points ${a} to ${b}, read one after another` }[st.mode];
    const extra = st.mode === 'mean' ? ` The spread of the 520 values falls from ${sd(col(w.e)).toFixed(2)} to ${sd(avg(a, b)).toFixed(2)}.` : st.mode === 'one' ? ` Their spread is ${sd(col(w.e)).toFixed(2)}.` : '';
    read.textContent = `${name} for the response at time point ${st.t} ${what}.${extra}`;
  }
  Promise.all([kit.image(ctx.asset('features.png')), kit.json(ctx.asset('model.json'))]).then(([img, M]) => {
    const g = document.createElement('canvas'); g.width = img.width; g.height = img.height; const x = g.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, img.width, img.height).data, z = new Float32Array(NF * NT), map = document.createElement('canvas'); map.width = NT; map.height = NF; const y = map.getContext('2d'), im = y.createImageData(NT, NF);
    for (let r = 0; r < NF; r++) for (let i = 0; i < NT; i++) { const v = d[(r * img.width + i) * 4], u = v / 255; z[r * NT + i] = (u * 2 - 1) * VMAX; const [R, G, B] = rdbu(u), o = (r * NT + i) * 4; im.data[o] = R; im.data[o + 1] = G; im.data[o + 2] = B; im.data[o + 3] = 255; }
    y.putImageData(im, 0, 0);
    const P = M.params; st.d = { z, map, params: { l1: P['lstm.weight_ih_l0'] + P['lstm.weight_hh_l0'] + P['lstm.bias_ih_l0'] + P['lstm.bias_hh_l0'], l2: P['lstm.weight_ih_l1'] + P['lstm.weight_hh_l1'] + P['lstm.bias_ih_l1'] + P['lstm.bias_hh_l1'], fc: P['fc.0.weight'] + P['fc.0.bias'] + P['fc.3.weight'] + P['fc.3.bias'] } };
    update();
  }).catch(() => { read.textContent = 'The data files could not be loaded.'; });
}
