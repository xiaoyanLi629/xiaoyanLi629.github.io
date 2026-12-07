// signal_window.js: ten seconds of one recording, cut into the windows of 20 time steps that the released code uses; the reader picks a
// window and a sensor and sees the 14 values of that sensor, the observer's label, and what the model answers for that window.
// Data: real_windows.json in this folder, written by pages/extract/careatten/extract_window.py. It holds
//   - 600 consecutive rows of recording 190_sub8.csv (SONAR_ML, Zenodo 10.5281/zenodo.7881952, CC BY 4.0; Konak et al., Scientific Data
//     10:727, 2023) standardised with the mean and standard deviation of the training data (int8 = round(32 z)), 70 channels =
//     5 sensors x 14 values in the order of the file: sensors LF, LW, ST, RW, RF; values Quat_W..Z, dq_W..Z, dv[1..3], Mag_X..Z;
//   - the observer's label runs of those rows;
//   - for each window of the code's grid that has one label and 20 consecutive rows: the model's 20 class probabilities and its 100
//     attention weights. The model is the released code (HybridNet), retrained with seed 0; it is not the checkpoint behind the paper.
// Constants below: window length 20 (paper, Section III-E); sensor places and 60 Hz (SONAR article); 4 + 4 + 3 + 3 values per
// sensor (paper, Eq. 2). Computed for the figure: the times of the windows from the sampling step, the share of the attention weight
// in each of the ten maps (sum of its ten weights, in the data file), and the ranking of the classes by probability.
const WIN = 20;
const SENSORS = [['LF', 'Left ankle'], ['LW', 'Left wrist'], ['ST', 'Pelvis'], ['RW', 'Right wrist'], ['RF', 'Right ankle']];
const KINDS = [['orientation', 4], ['derivative', 4], ['velocity', 3], ['magnetic', 3]];
const RDBU = ['#2166ac', '#4393c3', '#92c5de', '#d1e5f0', '#f7f7f7', '#fddbc7', '#f4a582', '#d6604d', '#b2182b'];
const C = { purple: '#6C2280', teal: '#1F7A93', coral: '#C8402C', amber: '#C98A00', ink: '#1d1d1f', grey: '#6b6b70', mid: '#8a8590', light: '#d9d9de', pale: '#f4f1f6' };
// The model's top class for each window is shown by colour: a small fixed palette handed out to the classes that occur among the answers drawn,
// the class of the chosen starting window first, then by how often a class occurs. A colour has no meaning outside this figure.
const PALETTE = ['#C8402C', '#2E6DA4', '#4F8A3A', '#8A5A2B', '#B04E8A', '#5B6B7B'];
function answerColours(d) {
  const n = {}; d.windows.forEach(q => { n[q.pred] = (n[q.pred] || 0) + 1; });
  const first = (d.windows.find(q => q.chosen) || d.windows[0]).pred;
  const order = Object.keys(n).map(Number).sort((a, b) => (b === first) - (a === first) || n[b] - n[a] || a - b);
  return { order, col: cl => { const i = order.indexOf(cl); return i < 0 ? C.mid : PALETTE[Math.min(i, PALETTE.length - 1)]; } };
}
const nice = s => s.replace(/quaternion_deriv/g, 'quaternion derivative').replace(' x ', ' × ');
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const STOPS = RDBU.map(hex);
const rdbu = u => { const x = Math.min(1, Math.max(0, u)) * (STOPS.length - 1), i = Math.min(STOPS.length - 2, Math.floor(x)), f = x - i; return STOPS[i].map((v, k) => v + (STOPS[i + 1][k] - v) * f); };

export default function mount(root, kit, ctx) {
  const W = 1000, H = 1385, st = { k: 0, sensor: 1, d: null, strip: null, z: null };
  const host = kit.el('div', { class: 'ix-stage' }), read = kit.readout('Loading the recording.');
  const sl = kit.slider({ min: 1, max: 30, step: 1, value: 1, label: 'Window', format: v => `${v}`, onInput: v => { st.k = Math.round(v) - 1; update(); } });
  const sg = kit.segmented(SENSORS.map((s, i) => [i, s[1]]), v => { st.sensor = v; update(); }, { value: st.sensor, label: 'Sensor' });
  root.append(kit.controls(sl), kit.controls(sg), host, read);

  const SX = 20, SW = 960, SY = 150, SH = 220;                    // the strip: 600 rows across, 70 channels down
  const MY = SY + SH + 54, MH = 42;                               // the model's track under the strip
  const DX = 290, DW = 690, DY = 570, DH = 330;                   // the detail: one sensor, 14 traces, 20 steps
  const PY = 990;                                                 // probabilities
  const AY = 1292, AH = 70;                                       // attention weights
  const Xr = r => SX + r / st.d.rows * SW;
  const lab = row => { const q = st.d.labels.find(([r0, n]) => row >= r0 && row < r0 + n); return q ? q[2] : 'no label'; };

  function paint(c) {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H);
    if (!st.d) { kit.text(c, 'Loading the recording', W / 2, H / 2, { size: 40, color: C.grey, align: 'center' }); return; }
    const d = st.d, w = d.windows[st.k], r0 = w.row0, hz = Math.round(1 / d.t_step), same = w.pred === w.true;
    // ---- header
    kit.text(c, `Window ${st.k + 1} of ${d.windows.length}`, SX, 48, { size: 42, weight: 700, color: C.purple });
    kit.text(c, `${(r0 / hz).toFixed(2)} to ${((r0 + WIN) / hz).toFixed(2)} s`, SX + SW, 48, { size: 42, color: C.grey, align: 'right' });
    // ---- observer's label, strip, model's answers
    d.labels.forEach(([a, n, name]) => { const none = name === 'no label' || name === 'null - activity'; c.fillStyle = none ? C.light : C.teal; c.fillRect(Xr(a) + 1, SY - 26, n / d.rows * SW - 2, 14); });
    c.save(); c.imageSmoothingEnabled = false; c.drawImage(st.strip, SX, SY, SW, SH); c.restore();
    c.strokeStyle = C.mid; c.lineWidth = 1.5; c.strokeRect(SX, SY, SW, SH);
    c.save(); c.strokeStyle = '#fff'; c.lineWidth = 2; for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(SX, SY + i * SH / 5); c.lineTo(SX + SW, SY + i * SH / 5); c.stroke(); } c.restore();
    d.skipped.forEach(s => { c.fillStyle = 'rgba(107,107,112,0.55)'; c.fillRect(Xr(s.row0), SY, 20 / d.rows * SW, SH); });
    c.fillStyle = C.purple; c.fillRect(SX - 14, SY + st.sensor * SH / 5 + 3, 8, SH / 5 - 6);                // the rows of the chosen sensor
    const ans = answerColours(d);
    d.windows.forEach(q => { const x0 = Xr(q.row0) + 1.5, ww = 20 / d.rows * SW - 3; c.fillStyle = ans.col(q.pred); c.fillRect(x0, MY, ww, MH); });
    c.strokeStyle = C.purple; c.lineWidth = 5; c.strokeRect(Xr(r0) - 3, SY - 32, 20 / d.rows * SW + 6, MY + MH - SY + 38);
    kit.text(c, 'observer', SX, SY - 44, { size: 38, color: C.teal }); kit.text(c, 'model', SX + 1, MY + MH + 38, { size: 38, color: C.ink });
    // ---- the detail: the 14 values of the chosen sensor, one dot for each time step
    c.save(); c.fillStyle = C.pale; kit.rrect(c, DX, DY - 12, DW, DH + 24, 10); c.fill(); c.strokeStyle = C.purple; c.lineWidth = 3; c.stroke(); c.restore();
    c.save(); c.strokeStyle = C.purple; c.globalAlpha = 0.45; c.lineWidth = 2.4; c.beginPath(); c.moveTo(Xr(r0), SY + SH + 4); c.lineTo(DX, DY - 18); c.moveTo(Xr(r0 + WIN), SY + SH + 4); c.lineTo(DX + DW, DY - 18); c.stroke(); c.restore();
    const pitch = DH / 15.8, px = k => DX + 22 + k * (DW - 44) / (WIN - 1); let row = 0;
    KINDS.forEach(([name, cnt], g) => {
      const y0 = DY + (row + g * 0.6) * pitch, y1 = y0 + cnt * pitch;
      kit.text(c, name, DX - 18, (y0 + y1) / 2 + 13, { size: 38, color: C.grey, align: 'right' });
      if (g) { c.save(); c.strokeStyle = C.light; c.lineWidth = 2; c.beginPath(); c.moveTo(DX + 10, y0 - 0.3 * pitch); c.lineTo(DX + DW - 10, y0 - 0.3 * pitch); c.stroke(); c.restore(); }
      for (let j = 0; j < cnt; j++, row++) {
        const ch = st.sensor * 14 + row, yc = y0 + (j + 0.5) * pitch, y = k => yc - Math.max(-2.6, Math.min(2.6, st.z[(r0 + k) * 70 + ch] / 32)) * pitch * 0.36;
        c.save(); c.strokeStyle = C.purple; c.fillStyle = C.purple; c.lineWidth = 2.6; c.lineJoin = 'round'; c.beginPath();
        for (let k = 0; k < WIN; k++) k ? c.lineTo(px(k), y(k)) : c.moveTo(px(k), y(k)); c.stroke();
        for (let k = 0; k < WIN; k++) { c.beginPath(); c.arc(px(k), y(k), 3.8, 0, 7); c.fill(); } c.restore();
      }
    });
    // the legend of the model's colours, drawn over the connector lines on a white ground so that the lines do not cross the words
    let lx = SX + 150; ans.order.forEach(cl => { c.save(); c.font = `500 34px ${kit.palette().display}`; const tw = c.measureText(d.classes[cl]).width; c.restore();
      c.fillStyle = '#ffffff'; c.fillRect(lx - 6, MY + MH + 8, 50 + tw + 14, 42); c.fillStyle = ans.col(cl); c.fillRect(lx, MY + MH + 14, 38, 30); kit.text(c, d.classes[cl], lx + 50, MY + MH + 38, { size: 34, color: C.ink }); lx += 50 + tw + 40; });
    // ---- the model's answer: top three classes and the observer's label
    const order = w.probs.map((p, i) => [p, i]).sort((a, b) => b[0] - a[0]), show = order.slice(0, 3).map(o => o[1]); if (!show.includes(w.true)) show.push(w.true);
    kit.text(c, 'class probabilities', SX, PY - 20, { size: 38, color: C.ink, weight: 650 });
    show.forEach((cl, i) => { const y = PY + 34 + i * 50, isT = cl === w.true, isP = cl === w.pred, p = w.probs[cl];
      kit.text(c, d.classes[cl], SX, y + 12, { size: 38, color: isT ? C.teal : isP ? ans.col(cl) : C.ink, weight: isT || isP ? 700 : 500 });
      c.fillStyle = isP ? ans.col(cl) : C.mid; c.fillRect(440, y - 16, Math.max(2, p * 460), 34);
      if (isT) { c.strokeStyle = C.teal; c.lineWidth = 4; c.strokeRect(437, y - 19, Math.max(2, p * 460) + 6, 40); }
      kit.text(c, p.toFixed(2), 440 + p * 460 + 14, y + 12, { size: 38, color: isP ? ans.col(cl) : isT ? C.teal : C.grey }); });
    // ---- attention
    kit.text(c, 'attention weight of the 100 positions', SX, AY - 52, { size: 38, color: C.ink, weight: 650 });
    const amax = Math.max(...w.attn), bw = SW / 100;
    w.attn.forEach((a, i) => { const h = a / amax * AH; c.fillStyle = a === amax ? C.amber : C.purple; c.fillRect(SX + i * bw + 1, AY + AH - h, bw - 2, h); });
    c.strokeStyle = C.ink; c.lineWidth = 1.5; c.beginPath(); c.moveTo(SX, AY + AH); c.lineTo(SX + SW, AY + AH); c.stroke();
    c.save(); c.strokeStyle = C.light; c.lineWidth = 2; for (let b = 1; b < 10; b++) { c.beginPath(); c.moveTo(SX + b * SW / 10, AY - 6); c.lineTo(SX + b * SW / 10, AY + AH + 8); c.stroke(); } c.restore();
  }
  const cvs = kit.canvas(host, { aspect: W / H, W, label: 'Ten seconds of 70 sensor channels with the observer’s label and the model’s top class for each window, coloured by class, the 14 values of one sensor in the chosen window, the model’s class probabilities and its attention weights for that window', draw: paint });

  function update() { cvs.redraw(); say(); }
  function say() {
    if (!st.d) return; const d = st.d, w = d.windows[st.k], hz = Math.round(1 / d.t_step), name = SENSORS[st.sensor][1].toLowerCase();
    const bm = w.block_mass, top = bm.indexOf(Math.max(...bm)), lb = lab(w.row0);
    read.textContent = '';
    read.append(kit.el('b', { text: `Window ${st.k + 1} of ${d.windows.length}: ${(w.row0 / hz).toFixed(2)} s to ${((w.row0 + WIN) / hz).toFixed(2)} s.` }),
      ` Observer’s label: ${lb}. The model’s highest probability is for ${d.classes[w.pred]} (${w.probs[w.pred].toFixed(2)})${w.pred === w.true ? ', which matches the label' : `; the label’s probability is ${w.probs[w.true].toFixed(2)}`}. `
      + `The largest share of the attention weight, ${Math.round(100 * bm[top])}%, lies in the map “${nice(d.blocks[top])}”. The traces are the 14 values of the ${name} sensor in this window.`);
  }
  function build(z) {
    const n = st.d.rows, cv = document.createElement('canvas'); cv.width = n; cv.height = 70; const c = cv.getContext('2d'), im = c.createImageData(n, 70);
    for (let ch = 0; ch < 70; ch++) for (let t = 0; t < n; t++) { const [r, g, b] = rdbu((z[t * 70 + ch] / 32 + 3) / 6), o = (ch * n + t) * 4; im.data[o] = r; im.data[o + 1] = g; im.data[o + 2] = b; im.data[o + 3] = 255; }
    c.putImageData(im, 0, 0); return cv;
  }
  kit.json(ctx.asset('real_windows.json')).then(d => {
    const bin = atob(d.z_int8_b64), z = new Int8Array(bin.length); for (let i = 0; i < bin.length; i++) z[i] = (bin.charCodeAt(i) << 24) >> 24;
    st.d = d; st.z = z; st.strip = build(z); st.k = Math.max(0, d.windows.findIndex(q => q.chosen));
    sl.input.max = d.windows.length; sl.set(st.k + 1); update();
  }).catch(() => { read.textContent = 'The data file could not be loaded.'; });
}
