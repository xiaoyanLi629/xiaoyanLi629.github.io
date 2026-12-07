// signal_window.js: ten seconds of one recording, cut into windows of 20 time steps; the reader picks a window and a sensor.
// Data: sonar_excerpt.json in this folder, 600 consecutive rows (rows 1942 to 2541 of SONAR_ML/91_sub10.csv, all labelled
// "kitchen preparation") of the machine-learning version of SONAR, Zenodo 10.5281/zenodo.7881952, CC BY 4.0
// (Konak et al., Scientific Data 10:727, 2023). 70 channels = 5 sensors x 14 values, in the order of the file: sensors LF, LW, ST, RW, RF;
// values Quat_W..Z, dq_W..Z, dv[1..3], Mag_X..Z. Each channel is centred and scaled over the 600 rows for display (z-score, stored
// as int8 = z * 40); these are not the normalised inputs of the trained model.
// Window length 20 and "no overlap": Section III-E of the paper. 60 Hz and the places of the sensors: the SONAR article.
// Computed for the figure: the display scaling, and the start and end time of each window from the sampling rate.
const WIN = 20;                                                   // time steps per window (paper, Section III-E)
const SENSORS = [['LF', 'Left ankle'], ['LW', 'Left wrist'], ['ST', 'Pelvis'], ['RW', 'Right wrist'], ['RF', 'Right ankle']];   // SONAR article, "Study design"
const KINDS = [['orientation', 4], ['derivative', 4], ['velocity', 3], ['magnetic', 3]];   // the 14 values of one sensor (paper Eq. 2)

export default function mount(root, kit, ctx) {
  const P = kit.palette(root), W = 1000, H = 740, SIG = '#C9D6F2', SEL = P.bio;
  const st = {win: 7, sensor: 2, data: null, heat: null, n: 0, hz: 60, label: ''};
  const host = kit.el('div', {class: 'ix-stage'}), read = kit.readout('Loading the signals.');
  const sl = kit.slider({min: 1, max: 30, step: 1, value: st.win + 1, label: 'Window', format: v => `${v} of 30`, onInput: v => { st.win = Math.round(v) - 1; update(); }});
  const sg = kit.segmented(SENSORS.map((s, i) => [i, s[1]]), v => { st.sensor = v; update(); }, {value: st.sensor, label: 'Sensor'});
  root.append(kit.controls(sl), kit.controls(sg), host, read);

  const SX = 30, SW = 940, SY = 70, SH = 220;                      // the strip: all steps across, the 70 channels down
  const DX = 300, DW = 670, DY = 362, DH = 346;                    // the detail: one window, one sensor, 14 traces
  const z = (t, ch) => st.data[t * 70 + ch] / 40;
  const ramp = v => { const A = [9, 14, 30], B = [52, 70, 112], C = [236, 241, 251], a = v < 0.5 ? A : B, b = v < 0.5 ? B : C, u = v < 0.5 ? v * 2 : v * 2 - 1; return a.map((x, i) => x + (b[i] - x) * u); };

  function paint(c) {
    c.fillStyle = P.slide; c.fillRect(0, 0, W, H);
    if (!st.data) { kit.text(c, 'Loading the signals', W / 2, H / 2, {size: 40, color: P.mute, align: 'center'}); return; }
    const n = st.n, nw = n / WIN, sw = SW / n, w0 = st.win * WIN;
    // ---- the strip
    kit.text(c, `${Math.round(n / st.hz)} seconds, ${nw} windows`, SX, 46, {size: 40, color: P.mute});
    kit.text(c, `window ${st.win + 1}: ${(w0 / st.hz).toFixed(2)}–${((w0 + WIN) / st.hz).toFixed(2)} s`, SX + SW, 46, {size: 40, color: SEL, align: 'right'});
    c.save(); c.imageSmoothingEnabled = false; c.drawImage(st.heat, SX, SY, SW, SH); c.restore();
    c.fillStyle = kit.rgba(P.slide, 0.5); c.fillRect(SX, SY, w0 * sw, SH); c.fillRect(SX + (w0 + WIN) * sw, SY, SW - (w0 + WIN) * sw, SH);
    c.save(); c.strokeStyle = kit.rgba(P.slide, 0.9); c.lineWidth = 2; for (let k = 1; k < nw; k++) { c.beginPath(); c.moveTo(SX + k * WIN * sw, SY); c.lineTo(SX + k * WIN * sw, SY + SH); c.stroke(); } c.restore();
    c.save(); c.fillStyle = SEL; c.fillRect(SX - 14, SY + st.sensor * SH / 5 + 2, 8, SH / 5 - 4); c.restore();       // the rows of the chosen sensor
    c.save(); c.strokeStyle = SEL; c.lineWidth = 5; kit.rrect(c, SX + w0 * sw - 3, SY - 6, WIN * sw + 6, SH + 12, 6); c.stroke(); c.restore();
    // the chosen window opens downwards into the detail
    c.save(); c.strokeStyle = kit.rgba(SEL, 0.5); c.lineWidth = 2.5; c.beginPath(); c.moveTo(SX + w0 * sw, SY + SH + 8); c.lineTo(DX, DY - 14); c.moveTo(SX + (w0 + WIN) * sw, SY + SH + 8); c.lineTo(DX + DW, DY - 14); c.stroke(); c.restore();
    // ---- the detail: the 14 values of one sensor over the 20 steps of the window
    c.save(); kit.rrect(c, DX, DY - 12, DW, DH + 24, 10); c.fillStyle = P.slide2; c.fill(); c.strokeStyle = kit.rgba(SEL, 0.7); c.lineWidth = 3; c.stroke(); c.restore();
    const pitch = DH / 15.8, px = k => DX + 22 + k * (DW - 44) / (WIN - 1);
    let row = 0;
    KINDS.forEach(([name, cnt], g) => {
      const y0 = DY + (row + g * 0.6) * pitch, y1 = y0 + cnt * pitch;      // a gap of 0.6 row between the four kinds
      kit.text(c, name, DX - 24, (y0 + y1) / 2 + 14, {size: 40, color: P.mute, align: 'right'});
      if (g) { c.save(); c.strokeStyle = P.line; c.lineWidth = 2; c.beginPath(); c.moveTo(DX + 10, y0 - 0.3 * pitch); c.lineTo(DX + DW - 10, y0 - 0.3 * pitch); c.stroke(); c.restore(); }
      for (let j = 0; j < cnt; j++, row++) {
        const ch = st.sensor * 14 + row, yc = y0 + (j + 0.5) * pitch, a = [0.95, 0.7, 0.9, 0.6][g];
        c.save(); c.strokeStyle = kit.rgba(SIG, a); c.fillStyle = kit.rgba(SIG, a); c.lineWidth = 3; c.lineJoin = 'round'; c.lineCap = 'round'; c.beginPath();
        for (let k = 0; k < WIN; k++) { const y = yc - kit.clamp(z(w0 + k, ch), -2.6, 2.6) * pitch * 0.36; k ? c.lineTo(px(k), y) : c.moveTo(px(k), y); }
        c.stroke();
        for (let k = 0; k < WIN; k++) { const y = yc - kit.clamp(z(w0 + k, ch), -2.6, 2.6) * pitch * 0.36; c.beginPath(); c.arc(px(k), y, 4.2, 0, 7); c.fill(); }
        c.restore();
      }
    });
  }
  const cvs = kit.canvas(host, {aspect: W / H, W, label: 'Heat map of ten seconds of 70 sensor channels cut into 30 windows, and the traces of one sensor in the chosen window', draw: paint});

  function update() { cvs.redraw(); say(); }
  function say() {
    if (!st.data) return;
    const a = st.win * WIN / st.hz, b = (st.win + 1) * WIN / st.hz, name = SENSORS[st.sensor][1].toLowerCase();
    read.textContent = '';
    read.append(kit.el('b', {text: `Window ${st.win + 1} of ${st.n / WIN}: ${a.toFixed(2)} s to ${b.toFixed(2)} s`}),
      `, 20 time steps. Below the strip are the 14 values of the ${name} sensor in this window, one dot for each time step. The model receives all 70 values of every step, and one label for the window: ${st.label}.`);
  }
  // one pixel for each value: time across, the 70 channels down
  function build(raw) {
    const cv = document.createElement('canvas'); cv.width = st.n; cv.height = 70; const c = cv.getContext('2d'), im = c.createImageData(st.n, 70);
    for (let ch = 0; ch < 70; ch++) for (let t = 0; t < st.n; t++) { const [r, g, b] = ramp(kit.clamp((raw[t * 70 + ch] / 40 + 2.4) / 4.8)), o = (ch * st.n + t) * 4; im.data[o] = r; im.data[o + 1] = g; im.data[o + 2] = b; im.data[o + 3] = 255; }
    c.putImageData(im, 0, 0); return cv;
  }
  kit.json(ctx.asset('sonar_excerpt.json')).then(d => {
    const bin = atob(d.z_int8_base64), raw = new Int8Array(bin.length); for (let i = 0; i < bin.length; i++) raw[i] = (bin.charCodeAt(i) << 24) >> 24;
    st.n = d.meta.steps; st.hz = d.meta.hz; st.label = d.meta.label; st.data = raw; st.heat = build(raw); update();
  }).catch(() => { read.textContent = 'The signal file could not be loaded.'; });
}
