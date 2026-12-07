// inputs.js: what each of the paper's models receives from the same stretch of film.
// Sizes and settings: Methods of the paper (CogSci 2026). 520 stimulus features per time point (SlowFast video 250, BERT language
// 250, MFCC audio 20, after PCA); one time point = 1.49 s; the long window of the TWG analysis is 25 time points (20 past and
// 5 future, about 37 s) whose features are averaged into one vector, Eq. (2); the model comparison uses sequences of 20 time
// points, which the ridge baseline receives concatenated (20 x 520 = 10,400 inputs) and the LSTM (2 layers, 64 hidden units)
// reads in order, passing its final hidden state to a fully connected layer, Eqs. (3) and (4).
// Reported outcomes quoted in the readout: Table 1 (TWG -0.015 to -0.029; ridge r 0.277 to 0.423; LSTM r 0.408 to 0.632;
// LSTM gain 47.5% to 57.4%). The accuracy of the single-time-point model is not printed in Table 1 and is not shown.
// SCHEMATIC, not data: every feature value. The strip is a made-up matrix of 25 rows (12 video, 12 language, 1 audio, so that
// the three blocks have the heights 250 : 250 : 20). The "mean of 25" column is the true mean of the 25 columns drawn above it.
const TR = 1.49, N = 60, C0 = 40;
const MODES = [
  {id: 'one', name: 'One time point', k0: 0, k1: 0,
    say: ['One time point.', ' The ridge model receives the 520 features of a single time point, about 1.5 s of film. This is the reference against which the temporal window gain is measured. Move through the film: the input changes abruptly wherever the schematic film cuts.']},
  {id: 'mean', name: 'Mean of 25', k0: -20, k1: 4,
    say: ['Mean of 25 time points.', ' The 20 time points before and the 5 after are averaged into one vector of 520 features, about 37 s of film. Ridge accuracy is lower with this input than with one time point in all seven networks: TWG is −0.015 to −0.029 (Table 1). Move through the film: the averaged input changes only gradually, and a mean does not depend on the order of the 25 time points.']},
  {id: 'concat', name: '20 concatenated', k0: -19, k1: 0,
    say: ['20 time points, concatenated.', ' The ridge baseline of the model comparison receives 20 × 520 = 10,400 numbers side by side and learns one weight for each. The paper describes this baseline as preserving all temporal information while lacking the ability to model sequential dependencies. Ridge r is 0.277 to 0.423 across the seven networks (Table 1).']},
  {id: 'lstm', name: '20 in order (LSTM)', k0: -19, k1: 0,
    say: ['20 time points, read in order.', ' The LSTM (2 layers, 64 hidden units) receives the same 20 time points one after another, carries a state from each to the next and passes the final state to a fully connected layer. LSTM r is 0.408 to 0.632, which is 47.5% to 57.4% above the ridge baseline in every network (Table 1).']}];

const fract = x => x - Math.floor(x), rnd = i => fract(Math.sin(i * 12.9898 + 4.1) * 43758.5453), cl = x => Math.min(1, Math.max(0, x));
const CUTS = []; { let x = 0, i = 0; while (x < 400) { x += 3 + Math.floor(rnd(900 + i) * 11); CUTS.push(x); i++; } }
const cutIndex = col => { let k = 0; while (CUTS[k] <= col) k++; return k; };
function feat(row, col) {          // schematic values in 0..1: video rows change at cuts, language rows drift, the audio row flickers
  if (row < 12) { const k = cutIndex(col); return cl(0.12 + 0.76 * rnd(row * 37 + k * 101 + 5) + 0.14 * (rnd(row * 53 + col * 7 + 1) - 0.5)); }
  if (row < 24) { const p = col / (9 + 6 * rnd(row * 19 + 3)), i = Math.floor(p), u = p - i, s = u * u * (3 - 2 * u);
    return cl(0.1 + 0.8 * ((1 - s) * rnd(row * 71 + i * 13 + 2) + s * rnd(row * 71 + (i + 1) * 13 + 2))); }
  return cl(0.15 + 0.8 * rnd(col * 17 + 9));
}
const F = Array.from({length: 25}, (_, r) => Array.from({length: N}, (_, k) => feat(r, k + C0)));
const rowBox = (row, h, gap) => { const u = (h - 2 * gap) / 25, g = row < 12 ? 0 : row < 24 ? gap : 2 * gap; return [row * u + g, u]; };

export default function mount(root, kit) {
  const P = kit.palette(root), W = 1000, H = 640;
  const st = {mode: 'mean', pos: 36, u: 1};
  const seg = kit.segmented(MODES.map(m => [m.id, m.name]), v => change(() => { st.mode = v; }), {value: st.mode, label: 'The model receives'});
  const sl = kit.slider({min: 20, max: 55, step: 1, value: st.pos, label: 'Move through the film', format: v => `${Math.round((v - 20) * TR)} s`,
    onInput: v => { st.pos = v; cvs.redraw(); }});
  const host = kit.el('div', {class: 'ix-stage'}), read = kit.readout('');
  root.append(kit.controls(seg), kit.controls(sl), host, read);

  const SX = 50, PW = 15, SY = 76, SH = 124;                    // the strip: 60 columns of 15 units
  const column = (c, x, y, w, h, val, gap = 4) => { for (let r = 0; r < 25; r++) { const [oy, u] = rowBox(r, h, gap); c.fillStyle = kit.rgba(P.ink, 0.07 + 0.8 * val(r)); c.fillRect(x, y + oy, w, u + 0.5); } };
  const arrow = (c, x0, y, x1, col, lw = 4) => { c.save(); c.strokeStyle = col; c.fillStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y); c.lineTo(x1 - 6, y); c.stroke();
    c.beginPath(); c.moveTo(x1 + 2, y); c.lineTo(x1 - 12, y - 9); c.lineTo(x1 - 12, y + 9); c.closePath(); c.fill(); c.restore(); };

  function paint(c) {
    const m = MODES.find(o => o.id === st.mode), p = st.pos, a = p + m.k0, b = p + m.k1;
    c.fillStyle = P.slide; c.fillRect(0, 0, W, H);
    kit.text(c, 'Stimulus features', SX, 52, {size: 40, weight: 640, color: P.ink});
    kit.text(c, 'schematic', SX + 900, 52, {size: 38, color: P.dim, align: 'right'});
    for (let k = 0; k < N; k++) { const inside = k >= a && k <= b; c.save(); c.globalAlpha = inside ? 1 : 0.42; column(c, SX + k * PW, SY, PW - 1.5, SH, r => F[r][k]); c.restore(); }
    // the time points the model uses, and the one whose response is predicted
    const xa = SX + a * PW, xb = SX + (b + 1) * PW, xn = SX + p * PW;
    c.save(); kit.rrect(c, xa - 4, SY - 6, xb - xa + 6.5, SH + 12, 7); c.lineWidth = 4; c.strokeStyle = P.ink; c.stroke();
    c.fillStyle = P.ink; c.beginPath(); c.moveTo(xn + PW / 2 - 0.75, SY + SH + 12); c.lineTo(xn + PW / 2 - 13, SY + SH + 32); c.lineTo(xn + PW / 2 + 11.5, SY + SH + 32); c.closePath(); c.fill(); c.restore();
    kit.text(c, 'now', xn + PW / 2 + 22, SY + SH + 40, {size: 38, weight: 560, color: P.mute});

    const Y0 = 318, CH = 226, yc = Y0 + CH / 2;
    const foot = t => kit.text(c, t, 60, Y0 + CH + 58, {size: 40, weight: 600, color: P.ink});
    const next = (x0, y, label, col) => { arrow(c, x0, y, 952, col); kit.text(c, label, (x0 + 952) / 2 + 4, y + 52, {size: 40, weight: 640, color: col, align: 'center'}); };
    if (m.id === 'one' || m.id === 'mean') {
      const val = m.id === 'one' ? r => F[r][p] : r => { let s = 0; for (let k = a; k <= b; k++) s += F[r][k]; return s / 25; };
      // funnel from the columns used to the one vector
      c.save(); const g = c.createLinearGradient(0, SY + SH, 0, Y0); g.addColorStop(0, kit.rgba(P.ink, 0.2)); g.addColorStop(1, kit.rgba(P.ink, 0.04));
      c.fillStyle = g; c.beginPath(); c.moveTo(xa, SY + SH + 8); c.lineTo(xb, SY + SH + 8); c.lineTo(540, Y0 - 8); c.lineTo(460, Y0 - 8); c.closePath(); c.fill(); c.restore();
      column(c, 460, Y0, 80, CH, val, 6);
      c.save(); kit.rrect(c, 455, Y0 - 5, 90, CH + 10, 7); c.lineWidth = 3; c.strokeStyle = P.mute; c.stroke(); c.restore();
      kit.text(c, m.id === 'one' ? '1 time point' : 'mean of 25', 430, yc - 6, {size: 42, weight: 640, color: P.ink, align: 'right'});
      kit.text(c, m.id === 'one' ? 'about 1.5 s' : 'about 37 s', 430, yc + 42, {size: 40, color: P.mute, align: 'right'});
      arrow(c, 566, yc, 700, P.mute);
      kit.text(c, 'ridge', 720, yc + 14, {size: 42, weight: 640, color: P.mute});
      kit.text(c, '520 numbers', 500, Y0 + CH + 58, {size: 40, weight: 600, color: P.ink, align: 'center'});
    } else {
      const lstm = m.id === 'lstm', X0 = 60, CP = 39, CW = lstm ? 26 : 39.6, top = lstm ? Y0 + 76 : Y0, h = lstm ? CH - 76 : CH;
      for (let j = 0; j < 20; j++) column(c, X0 + j * CP, top, CW, h, r => F[r][a + j], 5);
      if (!lstm) { c.save(); kit.rrect(c, X0 - 5, top - 5, 20 * CP + 10, h + 10, 7); c.lineWidth = 3; c.strokeStyle = P.mute; c.stroke(); c.restore(); next(866, yc, 'ridge', P.mute); }
      else {
        // two layers of cells, one pair per time point; the state passes from left to right, and the last state of the upper layer goes on
        c.save(); c.strokeStyle = P.ink; c.lineWidth = 3;
        for (let j = 0; j < 20; j++) { const x = X0 + j * CP + CW / 2;
          [Y0 + 8, Y0 + 42].forEach(y => { kit.rrect(c, x - 11, y - 11, 22, 22, 6); c.fillStyle = kit.rgba(P.ink, 0.6); c.fill(); c.stroke();
            if (j < 19) { c.beginPath(); c.moveTo(x + 12, y); c.lineTo(x + CP - 12, y); c.stroke(); } });
          c.beginPath(); c.moveTo(x, Y0 + 54); c.lineTo(x, top - 5); c.moveTo(x, Y0 + 20); c.lineTo(x, Y0 + 30); c.stroke(); }
        c.restore();
        next(X0 + 19 * CP + CW / 2 + 16, Y0 + 8, 'FC', P.ink);
      }
      foot(lstm ? '20 steps of 520 numbers, read in order' : '20 × 520 = 10,400 numbers side by side');
    }
  }
  const back = document.createElement('canvas'); back.width = W; back.height = H; const bc = back.getContext('2d');
  const cvs = kit.canvas(host, {aspect: W / H, W, label: 'A strip of schematic stimulus features with the time points the chosen model uses, and below it the input the model receives', draw(c) {
    paint(c); if (st.u < 1) { c.save(); c.globalAlpha = 1 - kit.smooth(st.u); c.drawImage(back, 0, 0); c.restore(); } }});

  let raf = 0;
  function change(apply) {
    paint(bc); apply(); say(); cancelAnimationFrame(raf);
    if (kit.reduce) { st.u = 1; cvs.redraw(); return; }
    st.u = 0; const t0 = performance.now();
    const step = now => { st.u = Math.min(1, (now - t0) / 280); cvs.redraw(); if (st.u < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  }
  function say() { const m = MODES.find(o => o.id === st.mode); read.textContent = ''; read.append(kit.el('b', {text: m.say[0]}), m.say[1]); }
  say();
}
