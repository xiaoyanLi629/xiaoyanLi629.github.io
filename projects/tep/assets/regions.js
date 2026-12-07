// regions.js: pick one of the 1,000 cortical regions on a real axial slice and see its own power spectrum, its TDS and its response.
// Data (all in this folder, written by pages/extract/tep/tep_extract.py from the Algonauts 2025 recordings; group level only):
//   atlas_axial.png / atlas_axial.json   Schaefer 1000-parcel 7-network atlas in MNI152NLin2009cAsym space, 52 axial slices (z = -30 + 2 n mm),
//                                        label = 256 R + G of each pixel, region index = label - 1 (the atlas's own region names are in regions.json)
//   regions.json                         tds_parcel (TDS of each region: mean over the four participants of each participant's own TDS), names, freqs
//   psd_parcels.json                     Welch power spectrum of each region (mean over the participants' own spectra), 92 frequencies, log10 power x 1000
//   carpet.png                           response of every region over the 443 time points of the first half of Friends S5E21 (mean of the four
//                                        participants, z-scored), gray = (z / 1.5 + 1) / 2 x 255, clipped at +-1.5
// Computed here: the areas of the spectrum in the two bands by the trapezoid rule, and their ratio; the slice colours from tds_parcel (log2 scale).
const C = { purple: '#6C2280', teal: '#1F7A93', coral: '#C8402C', amber: '#C98A00', blue: '#2B5FA8', ink: '#1d1d1f', grey: '#6b6b70', mid: '#8a8590', light: '#d9d9de', pale: '#f4f1f6' };
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const SLOW = hex(C.blue), MID = [243, 241, 244], FAST = hex(C.amber);
const col = v => { const u = Math.min(1, Math.max(0, v)), [a, b, f] = u < 0.5 ? [SLOW, MID, u / 0.5] : [MID, FAST, (u - 0.5) / 0.5]; return [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * f)); };
const c01 = tds => Math.min(1, Math.max(0, (Math.log2(tds) + 1.2) / 2.4));
const LOW = [0.01, 0.07], HIGH = [0.07, 0.25], FOLLOW = 84, NT = 443;

export default function mount(root, kit, ctx) {
  const tx = (c, s, x, y, o = {}) => kit.text(c, s, x, y, Object.assign({ color: C.ink }, o, { size: Math.max(30, o.size || 30) }));      // never under 30 logical units: about 10 px on a phone
  const W = 1000, H = 900, st = { z: 20, r: FOLLOW, d: null, slices: new Map() };
  const host = kit.el('div', { class: 'ix-stage' }), read = kit.readout('Loading the atlas and the spectra.');
  const slz = kit.slider({ min: 0, max: 51, step: 1, value: st.z, label: 'Slice height', format: v => `z = ${-30 + 2 * Math.round(v)} mm`, onInput: v => { st.z = Math.round(v); update(); } });
  const slr = kit.slider({ min: 1, max: 1000, step: 1, value: 843, label: 'Region by speed', format: v => v === 1 ? '1 (fastest)' : v === 1000 ? '1000 (slowest)' : String(Math.round(v)), onInput: v => { setRegion(st.d.order[Math.round(v) - 1], false); } });
  const bt = kit.controls(kit.button('Region 84', () => setRegion(FOLLOW, true)), kit.button('Fastest region', () => setRegion(st.d.order[0], true)), kit.button('Slowest region', () => setRegion(st.d.order[999], true)));
  root.append(kit.controls(slz, slr), bt, host, read);

  const SX = 20, SY = 112, SK = 1.2, SW = 288 * SK, SH = 364 * SK;               // the slice
  const PX = 420, PY = 150, PW = 520, PH = 300;                                  // the spectrum
  const TX = 420, TY = 660, TW = 510, TH = 110;                                  // the response
  const fx = f => PX + (f - 0.01) / 0.24 * PW;

  function sliceData(n) {                                                         // colour canvas and label map of slice n
    if (st.slices.has(n)) return st.slices.get(n);
    const { cols, slice_w: w, slice_h: h } = st.d.meta, g = document.createElement('canvas'); g.width = w; g.height = h;
    const x = g.getContext('2d', { willReadFrequently: true }); x.drawImage(st.d.atlas, (n % cols) * w, Math.floor(n / cols) * h, w, h, 0, 0, w, h);
    const src = x.getImageData(0, 0, w, h).data, lab = new Int32Array(w * h), cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const y = cv.getContext('2d'), im = y.createImageData(w, h);
    for (let i = 0; i < w * h; i++) { const l = src[i * 4] * 256 + src[i * 4 + 1]; lab[i] = l; if (l > 0) { const [r, gg, b] = col(c01(st.d.tds[l - 1])); im.data[i * 4] = r; im.data[i * 4 + 1] = gg; im.data[i * 4 + 2] = b; im.data[i * 4 + 3] = 255; } }
    y.putImageData(im, 0, 0); const o = { lab, cv, w, h }; st.slices.set(n, o); return o;
  }
  function band(psd, b) {                                                          // trapezoid area over the samples that lie in the band
    let s = 0, f = st.d.f; for (let i = 1; i < f.length; i++) if (f[i - 1] >= b[0] - 1e-9 && f[i] <= b[1] + 1e-9) s += (psd[i] + psd[i - 1]) / 2 * (f[i] - f[i - 1]); return s;
  }
  function setRegion(r, moveSlice) {
    st.r = r;
    if (moveSlice) { let best = -1, bn = 0; for (let n = 0; n < 52; n++) { const s = sliceData(n); let k = 0; for (let i = 0; i < s.lab.length; i++) if (s.lab[i] === r + 1) k++; if (k > best) { best = k; bn = n; } } st.z = bn; slz.set(bn); }
    slr.set(st.d.rank[r] + 1); update();
  }

  function paint(c) {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H);
    if (!st.d) { tx(c, 'Loading the atlas', W / 2, H / 2, { size: 38, color: C.grey, align: 'center' }); return; }
    const d = st.d, r = st.r, psd = d.psd[r], tds = d.tds[r];
    tx(c, d.names[r].replace('7Networks_', ''), SX, 56, { size: 40, weight: 700, color: C.purple });
    tx(c, `TDS ${tds.toFixed(2)}`, W - 20, 56, { size: 44, weight: 700, color: C.purple, align: 'right' });
    tx(c, `region ${r} (numbered 0 to 999)`, SX, 92, { size: 28, color: C.grey });
    // slice, coloured by the TDS of each region; the chosen region is outlined
    const s = sliceData(st.z); c.save(); c.imageSmoothingEnabled = false; c.drawImage(s.cv, SX, SY, SW, SH);
    c.strokeStyle = C.purple; c.lineWidth = 3; const px = SW / s.w, py = SH / s.h; c.beginPath();
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { const i = y * s.w + x; if (s.lab[i] !== r + 1) continue;
      if (x === 0 || s.lab[i - 1] !== r + 1) { c.moveTo(SX + x * px, SY + y * py); c.lineTo(SX + x * px, SY + (y + 1) * py); }
      if (x === s.w - 1 || s.lab[i + 1] !== r + 1) { c.moveTo(SX + (x + 1) * px, SY + y * py); c.lineTo(SX + (x + 1) * px, SY + (y + 1) * py); }
      if (y === 0 || s.lab[i - s.w] !== r + 1) { c.moveTo(SX + x * px, SY + y * py); c.lineTo(SX + (x + 1) * px, SY + y * py); }
      if (y === s.h - 1 || s.lab[i + s.w] !== r + 1) { c.moveTo(SX + x * px, SY + (y + 1) * py); c.lineTo(SX + (x + 1) * px, SY + (y + 1) * py); } }
    c.stroke(); c.restore();
    tx(c, `z = ${-30 + 2 * st.z} mm`, SX + SW, SY + SH + 34, { size: 28, color: C.grey, align: 'right' });
    for (let k = 0; k < 60; k++) { const [a, b, g] = col(k / 59); c.fillStyle = `rgb(${a},${b},${g})`; c.fillRect(SX + k * (SW - 150) / 60, SY + SH + 14, (SW - 150) / 60 + 1, 22); }
    tx(c, 'slow', SX, SY + SH + 66, { size: 28, color: C.blue, weight: 650 }); tx(c, 'fast', SX + SW - 150, SY + SH + 66, { size: 28, color: C.amber, weight: 650, align: 'right' });
    // spectrum
    tx(c, 'Power spectrum of this region', PX, PY - 30, { size: 32, weight: 650 });
    const ymax = d.ymax, fy = v => PY + PH - v / ymax * PH;
    c.save(); c.fillStyle = 'rgba(43,95,168,0.16)'; c.fillRect(fx(LOW[0]), PY, fx(LOW[1]) - fx(LOW[0]), PH); c.fillStyle = 'rgba(201,138,0,0.16)'; c.fillRect(fx(HIGH[0]), PY, fx(HIGH[1]) - fx(HIGH[0]), PH); c.restore();
    c.strokeStyle = C.ink; c.lineWidth = 2; c.beginPath(); c.moveTo(PX, PY); c.lineTo(PX, PY + PH); c.lineTo(PX + PW, PY + PH); c.stroke();
    c.save(); c.strokeStyle = C.light; c.lineWidth = 1.5; for (let v = 5; v < ymax; v += 5) { c.beginPath(); c.moveTo(PX, fy(v)); c.lineTo(PX + PW, fy(v)); c.stroke(); tx(c, String(v), PX - 8, fy(v) + 10, { size: 26, color: C.grey, align: 'right' }); } c.restore();
    [0.01, 0.07, 0.15, 0.25].forEach(f => { c.beginPath(); c.moveTo(fx(f), PY + PH); c.lineTo(fx(f), PY + PH + 8); c.strokeStyle = C.ink; c.stroke(); tx(c, String(f), fx(f), PY + PH + 38, { size: 26, color: C.grey, align: 'center' }); });
    tx(c, 'frequency (Hz)', PX + PW / 2, PY + PH + 72, { size: 26, color: C.grey, align: 'center' });
    c.save(); c.strokeStyle = C.ink; c.lineWidth = 3.4; c.lineJoin = 'round'; c.beginPath(); d.f.forEach((f, i) => { const y = Math.min(PY + PH, fy(psd[i])); i ? c.lineTo(fx(f), y) : c.moveTo(fx(f), y); }); c.stroke(); c.restore();
    const lo = band(psd, LOW), hi = band(psd, HIGH);
    tx(c, `slow ${lo.toFixed(2)}`, fx(0.04), PY + PH - 20, { size: 28, color: C.blue, weight: 650, align: 'center' });
    tx(c, `fast ${hi.toFixed(2)}`, fx(0.16), PY + PH - 20, { size: 28, color: C.amber, weight: 650, align: 'center' });
    // response
    tx(c, 'Response in the first half of the episode', TX, TY - 58, { size: 28, weight: 650 }); tx(c, 'z-score, mean of the four participants', TX, TY - 26, { size: 24, color: C.grey });
    c.strokeStyle = C.light; c.lineWidth = 1.5; c.beginPath(); c.moveTo(TX, TY + TH / 2); c.lineTo(TX + TW, TY + TH / 2); c.stroke();
    c.save(); c.strokeStyle = C.ink; c.lineWidth = 1.8; c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < NT; i++) { const x = TX + i / (NT - 1) * TW, y = TY + TH / 2 - d.trace(r, i) / 1.5 * TH / 2; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); c.restore();
    tx(c, '0', TX + TW + 6, TY + TH / 2 + 9, { size: 24, color: C.grey });
    [0, 2, 4, 6, 8, 10].forEach(m => { const x = TX + (m * 60 / 1.49) / (NT - 1) * TW; c.beginPath(); c.moveTo(x, TY + TH); c.lineTo(x, TY + TH + 7); c.strokeStyle = C.ink; c.stroke(); tx(c, String(m), x, TY + TH + 34, { size: 24, color: C.grey, align: 'center' }); });
    tx(c, 'min', TX + TW + 6, TY + TH + 34, { size: 24, color: C.grey });
    // numbers
    tx(c, `From the spectrum drawn: fast area / slow area = ${hi.toFixed(2)} / ${lo.toFixed(2)} = ${(hi / lo).toFixed(2)}`, SX, 850, { size: 27, color: C.ink });
    tx(c, `TDS above: mean of the four participants’ own values.`, SX, 884, { size: 27, color: C.grey });
  }
  const cvs = kit.canvas(host, { aspect: W / H, W, draw: paint, label: 'An axial slice of the cortex with each of the 1,000 regions coloured by its TDS, the chosen region outlined, and under it the power spectrum of that region with the slow band from 0.01 to 0.07 hertz and the fast band from 0.07 to 0.25 hertz shaded, and the response of the region over the first half of one episode.' });
  const pick = (x, y) => { if (!st.d) return; const s = sliceData(st.z), i = Math.floor((x - SX) / SW * s.w), j = Math.floor((y - SY) / SH * s.h); if (i < 0 || j < 0 || i >= s.w || j >= s.h) return; const l = s.lab[j * s.w + i]; if (l > 0) setRegion(l - 1, false); };
  let down = false; cvs.cv.style.touchAction = 'pan-y';
  kit.pointer(cvs, { down: (x, y) => { down = true; pick(x, y); }, move: (x, y, e) => { if (down && e.buttons) pick(x, y); }, up: () => { down = false; } });
  function update() { cvs.redraw(); say(); }
  function say() {
    if (!st.d) return; const d = st.d, r = st.r, psd = d.psd[r], lo = band(psd, LOW), hi = band(psd, HIGH), faster = d.rank[r];
    read.textContent = `${d.names[r].replace('7Networks_', '')} (region ${r}): TDS ${d.tds[r].toFixed(2)}; ${faster} of the 1,000 regions have a higher TDS. In the spectrum drawn, the area between 0.01 and 0.07 Hz is ${lo.toFixed(2)} and between 0.07 and 0.25 Hz ${hi.toFixed(2)}, a ratio of ${(hi / lo).toFixed(2)}.`;
  }
  Promise.all([kit.json(ctx.asset('regions.json')), kit.json(ctx.asset('psd_parcels.json')), kit.json(ctx.asset('atlas_axial.json')), kit.image(ctx.asset('atlas_axial.png')), kit.image(ctx.asset('carpet.png'))]).then(([R, S, M, atlas, carpet]) => {
    const g = document.createElement('canvas'); g.width = carpet.width; g.height = carpet.height; const x = g.getContext('2d', { willReadFrequently: true }); x.drawImage(carpet, 0, 0); const cd = x.getImageData(0, 0, carpet.width, carpet.height).data, cw = carpet.width;
    const order = Array.from({ length: 1000 }, (_, i) => i).sort((a, b) => R.tds_parcel[b] - R.tds_parcel[a]), rank = new Int32Array(1000); order.forEach((r, i) => rank[r] = i);
    const psd = S.v.map(row => Float32Array.from(row, v => Math.pow(10, v / 1000))), peaks = psd.map(p => Math.max(...p)).sort((a, b) => a - b);
    st.d = { names: R.names, tds: R.tds_parcel, order, rank, psd, f: S.f, meta: M, atlas, trace: (r, i) => (cd[(r * cw + i) * 4] / 255 * 2 - 1) * R.carpet_vmax, ymax: Math.ceil(peaks[Math.floor(0.99 * 999)] / 5) * 5 };
    setRegion(FOLLOW, true);
  }).catch(e => { read.textContent = 'The data files could not be loaded.'; });
}
