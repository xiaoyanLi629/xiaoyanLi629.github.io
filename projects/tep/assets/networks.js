// networks.js: one of the seven networks of Table 1 at a time: the row the paper prints for it, and the power spectrum of its regions that gives its TDS.
// Printed numbers (Table 1 of the paper, Jiang, Ding, Liu, Wei, Li, CogSci 2026): TDS, DCS, TWG, ridge r, LSTM r and LSTM gain. Ridge and LSTM r use the same 20 time
// points (ridge receives them concatenated); gain = (LSTM r - ridge r) / ridge r as printed. Nothing is interpolated.
// Data from this folder (regions.json, written by pages/extract/tep/tep_extract.py from the Algonauts 2025 recordings, group level only): the mean power spectrum of
// the regions of each network, with the regions grouped as in the released code (index ranges of the 1,000 regions, names as in the paper), and the mean of the
// regions' own TDS values. Computed here: the areas of the spectrum in the two bands (trapezoid rule) and their ratio.
const C = { purple: '#6C2280', teal: '#1F7A93', coral: '#C8402C', amber: '#C98A00', blue: '#2B5FA8', ink: '#1d1d1f', grey: '#6b6b70', mid: '#8a8590', light: '#d9d9de', pale: '#f4f1f6' };
const NET = [  // [key in regions.json, name, TDS, DCS, TWG, ridge r, LSTM r, LSTM gain in %], Table 1, from the slowest to the fastest
  ['VentralAttention', 'Ventral Attention', 0.64, 0.51, -0.029, 0.423, 0.632, 49.3], ['Default', 'Default Mode', 0.78, 0.38, -0.021, 0.386, 0.582, 50.8],
  ['Visual', 'Visual', 0.82, 0.57, -0.028, 0.317, 0.492, 55.4], ['Somatomotor', 'Somatomotor', 0.89, 0.45, -0.029, 0.327, 0.514, 57.4],
  ['DorsalAttention', 'Dorsal Attention', 0.93, 0.51, -0.026, 0.285, 0.425, 49.5], ['Limbic', 'Limbic', 0.95, 0.46, -0.024, 0.305, 0.456, 49.3],
  ['Frontoparietal', 'Frontoparietal', 1.20, 0.30, -0.015, 0.277, 0.408, 47.5]];
const RANK = ['the slowest', 'the second slowest', 'the third slowest', 'in the middle', 'the third fastest', 'the second fastest', 'the fastest'];
const LOW = [0.01, 0.07], HIGH = [0.07, 0.25];
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const SLOW = hex(C.blue), MID = [140, 134, 150], FAST = hex(C.amber);
const ramp = tds => { const u = Math.min(1, Math.max(0, (tds - 0.64) / 0.56)), [a, b, f] = u < 0.5 ? [SLOW, MID, u / 0.5] : [MID, FAST, (u - 0.5) / 0.5]; return `rgb(${[0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * f)).join(',')})`; };

export default function mount(root, kit, ctx) {
  const tx = (c, s, x, y, o = {}) => kit.text(c, s, x, y, Object.assign({ color: C.ink }, o, { size: Math.max(30, o.size || 30) }));      // never under 30 logical units: about 10 px on a phone
  const W = 1000, H = 1130, st = { i: 1, d: null };
  const host = kit.el('div', { class: 'ix-stage' }), read = kit.readout('Loading the spectra.');
  const field = kit.segmented(NET.map((n, i) => [i, n[1]]), v => { st.i = v; update(); }, { value: st.i, label: 'Network' });
  root.append(kit.controls(field), host, read);

  const PX = 110, PY = 185, PW = 840, PH = 270;                                    // spectrum
  const XT = v => 70 + (v - 0.6) / 0.65 * 860, XR = r => 70 + r / 0.8 * 860, XG = g => 70 + g / 60 * 860;
  const YS = 690, YA = 850, YG = 1030;
  const fx = f => PX + (f - 0.01) / 0.24 * PW;
  function band(psd, b) { let s = 0; const f = st.d.f; for (let i = 1; i < f.length; i++) if (f[i - 1] >= b[0] - 1e-9 && f[i] <= b[1] + 1e-9) s += (psd[i] + psd[i - 1]) / 2 * (f[i] - f[i - 1]); return s; }
  function paint(c) {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H);
    if (!st.d) { tx(c, 'Loading the spectra', W / 2, H / 2, { size: 38, color: C.grey, align: 'center' }); return; }
    const [key, name, tds, dcs, twg, ridge, lstm, gain] = NET[st.i], colr = ramp(tds), psd = st.d.psd[key];
    tx(c, name, 30, 62, { size: 46, weight: 700, color: C.purple }); tx(c, `TDS ${tds.toFixed(2)}`, W - 30, 62, { size: 46, weight: 700, color: C.purple, align: 'right' });
    tx(c, 'Table 1 of the paper', 30, 104, { size: 28, color: C.grey });
    // spectrum of the regions of the network
    const ymax = st.d.ymax, fy = v => PY + PH - v / ymax * PH;
    c.save(); c.fillStyle = 'rgba(43,95,168,0.16)'; c.fillRect(fx(LOW[0]), PY, fx(LOW[1]) - fx(LOW[0]), PH); c.fillStyle = 'rgba(201,138,0,0.16)'; c.fillRect(fx(HIGH[0]), PY, fx(HIGH[1]) - fx(HIGH[0]), PH); c.restore();
    c.strokeStyle = C.ink; c.lineWidth = 2; c.beginPath(); c.moveTo(PX, PY); c.lineTo(PX, PY + PH); c.lineTo(PX + PW, PY + PH); c.stroke();
    for (let v = 2.5; v < ymax; v += 2.5) { c.save(); c.strokeStyle = C.light; c.lineWidth = 1.5; c.beginPath(); c.moveTo(PX, fy(v)); c.lineTo(PX + PW, fy(v)); c.stroke(); c.restore(); tx(c, String(v), PX - 10, fy(v) + 9, { size: 24, color: C.grey, align: 'right' }); }
    [0.01, 0.07, 0.15, 0.25].forEach(f => { tx(c, String(f), fx(f), PY + PH + 34, { size: 26, color: C.grey, align: 'center' }); });
    tx(c, 'frequency (Hz)', PX + PW / 2, PY + PH + 66, { size: 26, color: C.grey, align: 'center' });
    c.save(); c.strokeStyle = C.mid; c.lineWidth = 2; c.setLineDash([6, 5]); c.beginPath(); let first = true; st.d.f.forEach((f, i) => { if (f > 0.25 || f < 0.0104) return; const y = fy(st.d.mean[i]); first ? c.moveTo(fx(f), y) : c.lineTo(fx(f), y); first = false; }); c.stroke(); c.restore();
    c.save(); c.strokeStyle = C.ink; c.lineWidth = 4; c.lineJoin = 'round'; c.beginPath(); let first2 = true; st.d.f.forEach((f, i) => { if (f > 0.25 || f < 0.0104) return; const y = fy(psd[i]); first2 ? c.moveTo(fx(f), y) : c.lineTo(fx(f), y); first2 = false; }); c.stroke(); c.restore();
    tx(c, 'Mean spectrum of its regions', PX, PY - 20, { size: 28, weight: 650 }); tx(c, 'dashed: all regions', PX + PW, PY - 20, { size: 22, color: C.grey, align: 'right' });
    const lo = band(psd, LOW), hi = band(psd, HIGH);
    tx(c, `slow ${lo.toFixed(2)}`, fx(0.04), PY + PH - 18, { size: 28, color: C.blue, weight: 650, align: 'center' }); tx(c, `fast ${hi.toFixed(2)}`, fx(0.16), PY + PH / 2, { size: 28, color: C.amber, weight: 650, align: 'center' });
    tx(c, `Fast area / slow area = ${(hi / lo).toFixed(2)}`, PX - 80, PY + PH + 104, { size: 30, color: C.ink }); tx(c, `Mean of the regions’ own TDS: ${st.d.tds[key].toFixed(2)}`, PX - 80, PY + PH + 142, { size: 30, color: C.grey });
    // speed axis
    tx(c, 'Speed (TDS)', 30, YS - 52, { size: 30, weight: 650 });
    c.save(); c.strokeStyle = C.light; c.lineWidth = 4; c.beginPath(); c.moveTo(XT(0.6), YS); c.lineTo(XT(1.25), YS); c.stroke(); c.restore();
    [0.6, 0.8, 1.0, 1.2].forEach(v => tx(c, v.toFixed(1), XT(v), YS + 44, { size: 24, color: C.grey, align: 'center' }));
    NET.forEach((n, i) => { c.beginPath(); c.arc(XT(n[2]), YS, i === st.i ? 17 : 9, 0, 7); c.fillStyle = i === st.i ? ramp(n[2]) : C.mid; c.fill(); if (i === st.i) { c.strokeStyle = C.ink; c.lineWidth = 3; c.stroke(); } });
    // accuracy
    tx(c, 'Accuracy (Pearson r) on the same 20 time points', 30, YA - 56, { size: 30, weight: 650 });
    c.save(); c.strokeStyle = C.light; c.lineWidth = 4; c.beginPath(); c.moveTo(XR(0), YA); c.lineTo(XR(0.8), YA); c.stroke();
    c.strokeStyle = C.coral; c.lineWidth = 8; c.beginPath(); c.moveTo(XR(ridge), YA); c.lineTo(XR(lstm) - 18, YA); c.stroke(); c.restore();
    c.beginPath(); c.arc(XR(ridge), YA, 15, 0, 7); c.fillStyle = C.teal; c.fill(); c.beginPath(); c.arc(XR(lstm), YA, 15, 0, 7); c.fillStyle = C.coral; c.fill();
    tx(c, `ridge ${ridge.toFixed(3)}`, XR(ridge), YA + 52, { size: 28, color: C.teal, weight: 650, align: 'center' }); tx(c, `LSTM ${lstm.toFixed(3)}`, XR(lstm), YA - 28, { size: 28, color: C.coral, weight: 650, align: 'center' });
    [0, 0.2, 0.4, 0.6, 0.8].forEach(v => tx(c, v.toFixed(1), XR(v), YA + 92, { size: 24, color: C.grey, align: 'center' }));
    // gain
    tx(c, 'LSTM gain over ridge regression', 30, YG - 56, { size: 30, weight: 650 });
    c.save(); c.strokeStyle = C.light; c.lineWidth = 4; c.beginPath(); c.moveTo(XG(0), YG); c.lineTo(XG(60), YG); c.stroke(); c.restore();
    [0, 20, 40, 60].forEach(v => tx(c, `${v}%`, XG(v), YG + 44, { size: 24, color: C.grey, align: 'center' }));
    NET.forEach((n, i) => { c.beginPath(); c.arc(XG(n[7]), YG, i === st.i ? 17 : 9, 0, 7); c.fillStyle = i === st.i ? C.coral : C.mid; c.fill(); if (i === st.i) { c.strokeStyle = C.ink; c.lineWidth = 3; c.stroke(); } });
    tx(c, `+${gain.toFixed(1)}%`, XG(gain), YG - 28, { size: 30, weight: 700, color: C.coral, align: 'center' });
    tx(c, `Printed in the same row: DCS ${dcs.toFixed(2)}, TWG ${twg.toFixed(3).replace('-', '−')}`, 30, 1112, { size: 26, color: C.grey });
  }
  const cvs = kit.canvas(host, { aspect: W / H, W, draw: paint, label: 'For the chosen network: the mean power spectrum of its regions with the slow band from 0.01 to 0.07 hertz and the fast band from 0.07 to 0.25 hertz shaded, its TDS on a speed axis with the other six networks, the ridge and LSTM accuracy on one axis, and its LSTM gain on a gain axis. The printed numbers are the rows of Table 1.' });
  const pick = x => { let b = 0, bd = 1e9; NET.forEach((n, i) => { const d = Math.min(Math.abs(XT(n[2]) - x), Math.abs(XG(n[7]) - x)); if (d < bd) { bd = d; b = i; } }); st.i = b; field.set(b); update(); };
  cvs.cv.style.touchAction = 'pan-y';
  kit.pointer(cvs, { down: (x, y) => { if ((y > YS - 40 && y < YS + 40) || (y > YG - 40 && y < YG + 40)) pick(x); } });
  function update() { cvs.redraw(); say(); }
  function say() {
    if (!st.d) return; const [key, name, tds, dcs, twg, ridge, lstm, gain] = NET[st.i], psd = st.d.psd[key];
    read.textContent = `${name}: TDS ${tds.toFixed(2)}, ${RANK[st.i]} of the seven networks. Ridge regression r ${ridge.toFixed(3)}, LSTM r ${lstm.toFixed(3)}, a gain of ${gain.toFixed(1)}%. From the spectrum drawn, the fast area is ${band(psd, HIGH).toFixed(2)} and the slow area ${band(psd, LOW).toFixed(2)}.`;
  }
  kit.json(ctx.asset('regions.json')).then(R => {
    const f = R.freqs, psd = {}, tds = R.tds_net_code; Object.keys(R.psd_net_code).forEach(k => psd[k] = R.psd_net_code[k]);
    const all = [...Object.values(psd).map(p => Math.max(...p.filter((v, i) => f[i] <= 0.25 && f[i] >= 0.0104))), Math.max(...R.psd_cortex.filter((v, i) => f[i] <= 0.25 && f[i] >= 0.0104))];
    st.d = { f, psd, tds, mean: R.psd_cortex, ymax: Math.ceil(Math.max(...all) / 2.5) * 2.5 }; update();
  }).catch(() => { read.textContent = 'The data file could not be loaded.'; });
}
