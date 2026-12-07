// networks.js: one cortical network at a time, with the values the paper prints for it.
// Numbers: Table 1 of the paper (Jiang, Ding, Liu, Wei, Li, CogSci 2026), one row per network:
// TDS, TWG, ridge r, LSTM r and LSTM gain. Ridge and LSTM r use the same 20 time points (ridge receives them concatenated);
// gain = (LSTM r - ridge r) / ridge r as printed. Nothing is interpolated: the figure only ever shows one of the seven rows.
// SCHEMATIC, not data: the signal trace. It is a sum of sinusoids (6 between 0.01 and 0.07 Hz, 18 between 0.07 and 0.25 Hz)
// whose fast-to-slow power ratio is set to the printed TDS of the chosen network, the definition in Eq. (1) of the paper.
// The split bar under it shows the same ratio as two lengths (slow : fast = 1 : TDS).
const NET = [  // [name, TDS, TWG, ridge r, LSTM r, LSTM gain in %], Table 1, here from the slowest to the fastest
  ['Ventral Attention', 0.64, -0.029, 0.423, 0.632, 49.3],
  ['Default Mode', 0.78, -0.021, 0.386, 0.582, 50.8],
  ['Visual', 0.82, -0.028, 0.317, 0.492, 55.4],
  ['Somatomotor', 0.89, -0.029, 0.327, 0.514, 57.4],
  ['Dorsal Attention', 0.93, -0.026, 0.285, 0.425, 49.5],
  ['Limbic', 0.95, -0.024, 0.305, 0.456, 49.3],
  ['Frontoparietal', 1.20, -0.015, 0.277, 0.408, 47.5]];
const RANK = ['the slowest', 'the second slowest', 'the third slowest', 'in the middle', 'the third fastest', 'the second fastest', 'the fastest'];
const BAND = [0.01, 0.07, 0.25];                 // Hz, Eq. (1)
const SLOW = '#4C8DFF', FAST = '#FFB547', PALE = '#D6DFF3';

const fract = x => x - Math.floor(x), rnd = i => fract(Math.sin(i * 12.9898 + 4.1) * 43758.5453);
const hx = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const mixHex = (a, b, u) => { const A = hx(a), B = hx(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * u).toString(16).padStart(2, '0')).join(''); };
// colour by speed: blue at the slowest printed TDS (0.64), amber at the fastest (1.20), pale in between
const ramp = tds => { const u = Math.min(1, Math.max(0, (tds - 0.64) / 0.56)); return u < 0.5 ? mixHex(SLOW, PALE, u / 0.5) : mixHex(PALE, FAST, (u - 0.5) / 0.5); };
// power-law exponent for which (area 0.07 to 0.25 Hz) / (area 0.01 to 0.07 Hz) equals tds
const area = (b, f0, f1) => Math.abs(b - 1) < 1e-9 ? Math.log(f1 / f0) : (Math.pow(f1, 1 - b) - Math.pow(f0, 1 - b)) / (1 - b);
function betaFor(tds) { let lo = -1, hi = 3; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; (area(m, BAND[1], BAND[2]) / area(m, BAND[0], BAND[1]) > tds) ? lo = m : hi = m; } return (lo + hi) / 2; }
const FL = [0.015, 0.025, 0.035, 0.045, 0.055, 0.065], FH = Array.from({length: 18}, (_, i) => 0.075 + 0.01 * i);
function makeSignal(tds) {
  const b = betaFor(tds), S = 7;
  const lo = FL.map((f, i) => ({f, a: Math.pow(f, -b / 2), ph: 2 * Math.PI * rnd(S * 101 + i)}));
  const hi = FH.map((f, i) => ({f, a: Math.pow(f, -b / 2), ph: 2 * Math.PI * rnd(S * 211 + i + 40)}));
  const pw = L => L.reduce((s, c) => s + c.a * c.a / 2, 0), kh = Math.sqrt(tds * pw(lo) / pw(hi)); hi.forEach(c => c.a *= kh);
  const n = 1 / Math.sqrt(pw(lo) + pw(hi)), all = [...lo, ...hi]; all.forEach(c => c.a *= n);
  return s => all.reduce((v, c) => v + c.a * Math.sin(2 * Math.PI * c.f * s + c.ph), 0);
}

export default function mount(root, kit) {
  const P = kit.palette(root), W = 1000, H = 800;
  const st = {i: 1, from: NET[1].slice(1), to: NET[1].slice(1), u: 1};
  const field = kit.segmented(NET.map((n, i) => [i, n[0]]), v => choose(v), {value: st.i, label: 'Network'});
  const host = kit.el('div', {class: 'ix-stage'}), read = kit.readout('');
  root.append(kit.controls(field), host,
    kit.legend([[SLOW, 'slower network (low TDS)'], [FAST, 'faster network (high TDS)'], [P.ink, 'LSTM r'], [P.mute, 'ridge r']]), read);

  const XT = v => 60 + (v - 0.6) / 0.65 * 880;       // speed axis: TDS 0.6 to 1.25
  const XG = g => 60 + g / 60 * 880;                 // gain axis: 0% to 60%
  const XR = r => 40 + r / 0.8 * 900;                // accuracy axis: r 0 to 0.8
  const YS = 606, YG = 726, YA = 446;

  function draw(c) {
    const u = kit.smooth(st.u), v = st.from.map((a, k) => kit.lerp(a, st.to[k], u)), [tds, , ridge, lstm, gain] = v;
    const name = NET[st.i][0], col = ramp(tds);
    c.fillStyle = P.slide; c.fillRect(0, 0, W, H);

    // ---- the network, its TDS, and a schematic signal with that fast-to-slow ratio
    kit.text(c, name, 40, 62, {size: 46, weight: 700, color: col});
    kit.text(c, 'TDS ' + tds.toFixed(2), 960, 62, {size: 46, weight: 700, color: col, align: 'right'});
    const sig = makeSignal(tds);
    c.save(); c.strokeStyle = kit.rgba(P.line, 0.9); c.lineWidth = 2; c.beginPath(); c.moveTo(40, 158); c.lineTo(960, 158); c.stroke();
    c.lineJoin = 'round'; c.lineCap = 'round';
    [[11, 0.16], [3.4, 1]].forEach(([lw, a]) => { c.strokeStyle = kit.rgba(col, a); c.lineWidth = lw; c.beginPath();
      for (let x = 40; x <= 960; x += 2) { const y = 158 - 30 * sig((x - 40) / 920 * 180); x === 40 ? c.moveTo(x, y) : c.lineTo(x, y); } c.stroke(); });
    c.restore();
    kit.text(c, 'schematic signal, 3 minutes', 960, 270, {size: 38, color: P.dim, align: 'right'});
    // slow and fast power as two lengths in the ratio 1 : TDS
    const xs = 40 + 920 / (1 + tds), by = 290, bh = 54;
    c.save(); kit.rrect(c, 40, by, 920, bh, 12); c.clip();
    c.fillStyle = SLOW; c.fillRect(40, by, xs - 40, bh); c.fillStyle = FAST; c.fillRect(xs, by, 960 - xs, bh);
    c.fillStyle = P.slide; c.fillRect(xs - 2, by, 4, bh); c.restore();
    kit.text(c, 'slow power', 60, by + 39, {size: 38, weight: 640, color: P.slide});
    kit.text(c, 'fast power', 940, by + 39, {size: 38, weight: 640, color: P.slide, align: 'right'});

    // ---- accuracy of the two models on the same 20 time points
    const xr = XR(ridge), xl = XR(lstm);
    c.save(); c.lineCap = 'round';
    c.strokeStyle = P.line; c.lineWidth = 4; c.beginPath(); c.moveTo(XR(0), YA); c.lineTo(XR(0.8), YA); c.stroke();
    c.strokeStyle = P.ink; c.lineWidth = 8; c.beginPath(); c.moveTo(xr, YA); c.lineTo(xl - 20, YA); c.stroke();
    c.fillStyle = P.ink; c.beginPath(); c.moveTo(xl - 12, YA); c.lineTo(xl - 34, YA - 13); c.lineTo(xl - 34, YA + 13); c.closePath(); c.fill();
    c.beginPath(); c.arc(xr, YA, 14, 0, 7); c.fillStyle = P.slide; c.fill(); c.strokeStyle = P.mute; c.lineWidth = 5; c.stroke();
    c.beginPath(); c.arc(xl, YA, 15, 0, 7); c.fillStyle = P.ink; c.fill();
    c.restore();
    kit.text(c, 'ridge ' + ridge.toFixed(3), xr + 14, YA - 34, {size: 38, weight: 600, color: P.mute, align: 'right'});
    kit.text(c, 'LSTM ' + lstm.toFixed(3), xl - 14, YA - 34, {size: 38, weight: 600, color: P.ink});
    kit.text(c, 'gain +' + gain.toFixed(1) + '%', (xr + xl) / 2, YA + 62, {size: 44, weight: 720, color: P.ink, align: 'center'});
    kit.text(c, 'r = 0', XR(0), YA + 58, {size: 38, color: P.dim});
    kit.text(c, '0.8', XR(0.8), YA + 58, {size: 38, color: P.dim, align: 'right'});

    // ---- where the network sits among the seven: speed (to scale) and LSTM gain (to scale, from zero)
    const strip = (y, X, k, lo, hi, loLab, hiLab, title, ticks) => {
      c.save(); const g = c.createLinearGradient(X(lo), 0, X(hi), 0);
      if (k === 0) { g.addColorStop(0, kit.rgba(SLOW, 0.9)); g.addColorStop(0.5, kit.rgba(PALE, 0.5)); g.addColorStop(1, kit.rgba(FAST, 0.9)); c.strokeStyle = g; } else c.strokeStyle = P.line;
      c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(X(lo), y); c.lineTo(X(hi), y); c.stroke();
      c.strokeStyle = P.dim; c.lineWidth = 2.5; ticks.forEach(t => { c.beginPath(); c.moveTo(X(t), y + 10); c.lineTo(X(t), y + 20); c.stroke(); });
      NET.forEach((n, j) => { if (j === st.i) return; c.beginPath(); c.arc(X(n[k + 1]), y, 10, 0, 7); c.fillStyle = kit.rgba(ramp(n[1]), 0.8); c.fill(); c.strokeStyle = P.slide; c.lineWidth = 2.5; c.stroke(); });
      const x = X(v[k]); c.beginPath(); c.arc(x, y, 26, 0, 7); c.fillStyle = kit.rgba(col, 0.2); c.fill();
      c.beginPath(); c.arc(x, y, 15, 0, 7); c.fillStyle = col; c.fill(); c.strokeStyle = P.slide; c.lineWidth = 3; c.stroke();
      c.restore();
      kit.text(c, loLab, X(lo), y + 58, {size: 38, color: P.dim});
      kit.text(c, hiLab, X(hi), y + 58, {size: 38, color: P.dim, align: 'right'});
      kit.text(c, title, 500, y + 58, {size: 38, weight: 560, color: P.mute, align: 'center'});
    };
    strip(YS, XT, 0, 0.6, 1.25, '0.6', '1.25', 'speed, TDS', [0.6, 0.8, 1.0, 1.2]);
    strip(YG, XG, 4, 0, 60, '0%', '60%', 'LSTM gain over ridge', [0, 20, 40, 60]);
  }
  const cvs = kit.canvas(host, {aspect: W / H, W, label: 'One network: a schematic signal with its printed speed, its ridge and LSTM accuracy, and its place among the seven networks', draw});

  let raf = 0;
  function choose(i, sync) {
    if (i === st.i) return;
    const u = kit.smooth(st.u); st.from = st.from.map((a, k) => kit.lerp(a, st.to[k], u)); st.to = NET[i].slice(1); st.i = i; say();
    if (sync) field.querySelector('.ix-seg').set(i);
    cancelAnimationFrame(raf);
    if (kit.reduce) { st.u = 1; cvs.redraw(); return; }
    st.u = 0; const t0 = performance.now();
    const step = now => { st.u = Math.min(1, (now - t0) / 420); cvs.redraw(); if (st.u < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  }
  // the dots of the speed strip can be picked with the pointer; the buttons above offer the same choice from the keyboard
  const near = (x, y) => { if (Math.abs(y - YS) > 46) return -1; let b = -1, d = 30; NET.forEach((n, j) => { const e = Math.abs(XT(n[1]) - x); if (e < d) { d = e; b = j; } }); return b; };
  kit.pointer(cvs, {move: (x, y) => { cvs.cv.style.cursor = near(x, y) >= 0 ? 'pointer' : ''; }, down: (x, y) => { const j = near(x, y); if (j >= 0) choose(j, true); }});

  function say() {
    const [name, tds, twg, ridge, lstm, gain] = NET[st.i], m = s => String(s).replace('-', '−');
    read.textContent = '';
    read.append(kit.el('b', {text: `${name}: TDS ${tds.toFixed(2)}, ${RANK[st.i]} of the seven networks.`}),
      ` On the same 20 time points ridge regression reaches r = ${ridge.toFixed(3)} and the LSTM r = ${lstm.toFixed(3)}, a gain of +${gain.toFixed(1)}%.`
      + ` Averaging a window of 25 time points changes ridge accuracy by ${m(twg.toFixed(3))} (TWG). Values from Table 1; the signal is schematic.`);
  }
  say();
}
