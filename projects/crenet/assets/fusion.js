// fusion.js: where the three image streams are joined, and what each choice scored.
// Accuracies: paper Table 3 (five strategies, all branches trained from scratch, mean ± std over five folds), and Section 4.2 for
// the two variants with ImageNet pretraining (late concatenation = CRENetEfficient, 88.9 ± 5.8; early fusion with an EfficientNet-B0
// whose first convolution is widened to 11 channels, 91.6 ± 3.6). The other three were not run with pretraining: "not reported".
// The diagrams are schematic and follow the released implementation (experiments/models.py, camera_ready_experiments.py).
const S = [
  {id: 'early', name: 'Early fusion', acc: 82.7, sd: 5.0, pre: [91.6, 3.6],
    say: 'The three inputs are resized to one size and stacked into a single 11-channel image (3 optical, 1 SEM, 7 EDS) for one CNN.',
    sayPre: 'An EfficientNet-B0 whose first convolution is widened from 3 to 11 input channels, so that its ImageNet weights are kept.'},
  {id: 'late', name: 'Late concatenation', acc: 80.4, sd: 8.2, pre: [88.9, 5.8],
    say: 'Each kind of image has its own encoder. The three feature vectors are joined end to end and classified. This is the strategy the paper adopts.',
    sayPre: 'CRENetEfficient, the final model: a pretrained EfficientNet-B0 gives 1,280 optical features, joined with 256 SEM and 128 EDS features.'},
  {id: 'self', name: 'Self-attention', acc: 74.2, sd: 5.4,
    say: 'The optical and SEM features pass through an attention layer and are averaged; the EDS features are joined to the result.'},
  {id: 'gated', name: 'Gated fusion', acc: 55.1, sd: 13.6,
    say: 'A small layer sets two weights that sum to one; the optical and SEM features are mixed with them, and the EDS features are joined to the result.'},
  {id: 'cross', name: 'Cross-attention', acc: 38.7, sd: 4.8,
    say: 'The optical features query the SEM features through an attention layer; the EDS features are joined to the result.'},
];
const OPTC = '#8FB4FF', SEMC = '#C7D0E4';

export default function mount(root, kit, ctx) {
  const P = kit.palette(root), W = 1000, H = 640, COL = [OPTC, SEMC, P.env], ROW = [95, 235, 375];
  const st = {id: 'late', pre: false, u: 1};
  const seg = kit.segmented(S.map(s => [s.id, s.name]), v => change(() => { st.id = v; }), {value: st.id, label: 'Fusion'});
  const tog = kit.toggle('With ImageNet pretraining', st.pre, on => change(() => { st.pre = on; }));
  const host = kit.el('div', {class: 'ix-stage'}), read = kit.readout('');
  root.append(kit.controls(seg), kit.controls(tog), host, read);
  const X = v => 70 + (v - 30) / 70 * 860;                       // accuracy axis of the strip: 30% to 100%

  const link = (c, x0, y0, x1, y1, col, a = 0.7, w = 3) => { c.save(); c.strokeStyle = kit.rgba(col, a); c.lineWidth = w; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x0, y0); c.bezierCurveTo((x0 + x1) / 2, y0, (x0 + x1) / 2, y1, x1, y1); c.stroke(); c.restore(); };
  const enc = (c, x0, x1, yc, h0, h1, col, a = 0.9) => { c.save(); c.beginPath(); c.moveTo(x0, yc - h0 / 2); c.lineTo(x1, yc - h1 / 2); c.lineTo(x1, yc + h1 / 2); c.lineTo(x0, yc + h0 / 2); c.closePath();
    const g = c.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, kit.rgba(col, 0.16 * a)); g.addColorStop(1, kit.rgba(col, 0.5 * a)); c.fillStyle = g; c.fill(); c.strokeStyle = kit.rgba(col, 0.85 * a); c.lineWidth = 2; c.stroke(); c.restore(); };
  const vec = (c, x, yc, h, col) => { c.save(); c.fillStyle = col; kit.rrect(c, x - 7, yc - h / 2, 14, h, 4); c.fill(); c.restore(); };
  const chip = (c, y, label, col) => { c.save(); kit.rrect(c, 24, y - 42, 176, 84, 12); c.fillStyle = kit.rgba(col, 0.14); c.fill(); c.strokeStyle = kit.rgba(col, 0.9); c.lineWidth = 2; c.stroke(); c.restore();
    kit.text(c, label, 112, y + 1, {size: 38, weight: 600, color: P.ink, align: 'center', base: 'middle'}); };
  const head = (c, x, yc) => { [[0, 96], [30, 58]].forEach(([dx, h]) => { c.save(); c.fillStyle = kit.rgba(P.ink, 0.85); kit.rrect(c, x + dx - 6, yc - h / 2, 12, h, 4); c.fill(); c.restore(); }); };
  const out = (c, xc, yc) => { for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) { c.beginPath(); c.arc(xc + (q - 1) * 30, yc + (r - 1) * 30, 8, 0, 7); c.fillStyle = kit.rgba(P.lit, 0.9); c.fill(); }
    kit.text(c, '9 classes', xc, yc + 96, {size: 38, weight: 500, color: P.mute, align: 'center'}); };

  function diagram(c, s) {
    ['Optical', 'SEM', 'EDS'].forEach((l, i) => chip(c, ROW[i], l, COL[i]));
    const yc = 235;
    if (s.id === 'early') {
      [0, 1, 2].forEach(i => link(c, 200, ROW[i], 262, yc + (i - 1) * 26, COL[i]));
      [2, 1, 0].forEach(i => { c.save(); c.fillStyle = kit.rgba(COL[i], 0.9); kit.rrect(c, 262 + i * 13, yc - 80 + (i - 1) * 13, 54, 160, 8); c.fill(); c.strokeStyle = P.slide; c.lineWidth = 3; c.stroke(); c.restore(); });
      link(c, 345, yc, 384, yc, P.ink, 0.6);
      enc(c, 384, 690, yc, 190, 76, st.pre ? P.lit : '#6A7DA6');
      kit.text(c, 'one CNN', 537, yc + 1, {size: 38, weight: 600, color: P.ink, align: 'center', base: 'middle'});
      link(c, 690, yc, 760, yc, P.ink, 0.6); head(c, 772, yc); link(c, 814, yc, 862, yc, P.ink, 0.6);
    } else if (s.id === 'late') {
      const hs = st.pre ? [130, 26, 13] : [100, 100, 50], gap = 6, tot = hs[0] + hs[1] + hs[2] + 2 * gap; let y = yc - tot / 2;
      [0, 1, 2].forEach(i => { enc(c, 222, 440, ROW[i], 84, 40, i === 0 && st.pre ? P.lit : COL[i]); link(c, 440, ROW[i], 480, ROW[i], COL[i]);
        vec(c, 490, ROW[i], hs[i], COL[i]); const ym = y + hs[i] / 2; link(c, 500, ROW[i], 640, ym, COL[i], 0.55); vec(c, 650, ym, hs[i], COL[i]); y += hs[i] + gap; });
      link(c, 660, yc, 760, yc, P.ink, 0.6); head(c, 772, yc); link(c, 814, yc, 862, yc, P.ink, 0.6);
    } else {
      const ym = (ROW[0] + ROW[1]) / 2;
      [0, 1].forEach(i => { enc(c, 222, 392, ROW[i], 84, 40, COL[i]); link(c, 392, ROW[i], 420, ROW[i], COL[i]); vec(c, 428, ROW[i], 100, COL[i]); link(c, 436, ROW[i], 470, ROW[i], COL[i]); });
      c.save(); kit.rrect(c, 470, ROW[0] - 62, 150, ROW[1] - ROW[0] + 124, 16); c.fillStyle = kit.rgba(P.ink, 0.06); c.fill(); c.strokeStyle = kit.rgba(P.ink, 0.7); c.lineWidth = 2; c.stroke(); c.restore();
      const a = [545, ROW[0]], b = [545, ROW[1]], dot = (p, col) => { c.beginPath(); c.arc(p[0], p[1], 13, 0, 7); c.fillStyle = col; c.fill(); };
      const arrow = (x, y0, y1, bend, col) => { c.save(); c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 3.5; c.beginPath(); c.moveTo(x, y0); c.quadraticCurveTo(x + bend, (y0 + y1) / 2, x, y1); c.stroke();
        const d = Math.sign(y1 - y0); c.beginPath(); c.moveTo(x, y1); c.lineTo(x + bend * 0.32 - 8, y1 - d * 15); c.lineTo(x + bend * 0.32 + 9, y1 - d * 11); c.closePath(); c.fill(); c.restore(); };
      if (s.id === 'self') { arrow(a[0] - 16, a[1] + 16, b[1] - 16, -34, kit.rgba(P.ink, 0.85)); arrow(b[0] + 16, b[1] - 16, a[1] + 16, 34, kit.rgba(P.ink, 0.85)); }
      if (s.id === 'cross') { arrow(a[0], a[1] + 16, b[1] - 18, 0.001, kit.rgba(P.ink, 0.85)); }
      if (s.id === 'gated') { [[a, 0.7], [b, 0.3]].forEach(([p, w], i) => { c.save(); c.fillStyle = kit.rgba(P.ink, 0.22); kit.rrect(c, 492, (p[1] + ym) / 2 - 5 + (i ? 14 : -14), 106, 10, 5); c.fill();
        c.fillStyle = COL[i]; kit.rrect(c, 492, (p[1] + ym) / 2 - 5 + (i ? 14 : -14), 106 * w, 10, 5); c.fill(); c.restore(); }); }
      dot(a, COL[0]); dot(b, COL[1]);
      link(c, 620, ym, 654, ym, P.ink, 0.6); vec(c, 662, ym, 100, kit.mix(OPTC, SEMC, 0.5));
      enc(c, 222, 392, ROW[2], 84, 40, COL[2]); link(c, 392, ROW[2], 420, ROW[2], COL[2]); vec(c, 428, ROW[2], 50, COL[2]);
      link(c, 670, ym, 722, yc - 28, kit.mix(OPTC, SEMC, 0.5), 0.55); link(c, 436, ROW[2], 722, yc + 53, COL[2], 0.55);
      vec(c, 730, yc - 28, 100, kit.mix(OPTC, SEMC, 0.5)); vec(c, 730, yc + 53, 50, COL[2]);
      link(c, 738, yc, 764, yc, P.ink, 0.6); head(c, 776, yc); link(c, 818, yc, 862, yc, P.ink, 0.6);
    }
    out(c, 910, yc);
    kit.text(c, 'schematic', 24, 470, {size: 34, color: P.dim});
  }
  function strip(c, s) {
    const y = 560;
    c.save(); c.strokeStyle = P.line; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(X(30), y); c.lineTo(X(100), y); c.stroke(); c.restore();
    kit.text(c, '30%', X(30), y + 56, {size: 38, color: P.dim}); kit.text(c, '100%', X(100), y + 56, {size: 38, color: P.dim, align: 'right'});
    S.forEach(o => { if (o.id !== s.id) { c.beginPath(); c.arc(X(o.acc), y, 8, 0, 7); c.fillStyle = P.dim; c.fill(); } });
    const mark = (acc, sd, col, labelled) => { c.save(); c.strokeStyle = col; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(X(acc - sd), y); c.lineTo(X(Math.min(100, acc + sd)), y); c.stroke();
      c.beginPath(); c.arc(X(acc), y, 14, 0, 7); c.fillStyle = col; c.fill(); c.strokeStyle = P.slide; c.lineWidth = 3; c.stroke(); c.restore();
      if (labelled) kit.text(c, `${acc.toFixed(1)} ± ${sd.toFixed(1)}%`, Math.min(Math.max(X(acc), 190), 810), y - 34, {size: 46, weight: 700, color: col, align: 'center'}); };
    if (st.pre && s.pre) { mark(s.acc, s.sd, kit.rgba(P.ink, 0.45), false); mark(s.pre[0], s.pre[1], P.lit, true); }
    else { mark(s.acc, s.sd, P.ink, true); }
  }
  const back = document.createElement('canvas'); back.width = W; back.height = H; const bc = back.getContext('2d');
  const paint = c => { const s = S.find(o => o.id === st.id); c.fillStyle = P.slide; c.fillRect(0, 0, W, H); diagram(c, s); strip(c, s); };
  const cvs = kit.canvas(host, {aspect: W / H, W, label: 'Diagram of the chosen fusion strategy and its accuracy', draw(c) {
    paint(c); if (st.u < 1) { c.save(); c.globalAlpha = 1 - kit.smooth(st.u); c.drawImage(back, 0, 0); c.restore(); } }});

  let raf = 0;
  function change(apply) {
    paint(bc); apply(); say(); cancelAnimationFrame(raf);
    if (kit.reduce) { st.u = 1; cvs.redraw(); return; }
    st.u = 0; const t0 = performance.now();
    const step = now => { st.u = Math.min(1, (now - t0) / 300); cvs.redraw(); if (st.u < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  }
  function say() {
    const s = S.find(o => o.id === st.id), scratch = `${s.acc.toFixed(1)} ± ${s.sd.toFixed(1)}%`;
    read.textContent = '';
    if (st.pre && s.pre) read.append(kit.el('b', {text: `${s.name} with pretraining: ${s.pre[0].toFixed(1)} ± ${s.pre[1].toFixed(1)}%`}), ` (from scratch: ${scratch}). ${s.sayPre}`);
    else if (st.pre) read.append(kit.el('b', {text: `${s.name} with pretraining: not reported.`}), ` From scratch it reaches ${scratch}. ${s.say}`);
    else read.append(kit.el('b', {text: `${s.name}, trained from scratch: ${scratch}`}), ` (accuracy, mean ± standard deviation over five folds). ${s.say}`);
  }
  say();
}
