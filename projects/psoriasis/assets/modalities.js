// Interactive figure for /projects/psoriasis/: switch the three kinds of data on and off and read what Table II reports.
// All numbers are constants taken from the paper (Li et al., IEEE BIBM 2025, pp. 1048-1053) or counted from the released code:
//   Table II, block "Ablation Configurations": accuracy, precision, recall, F1 (all in %) and AUC of the seven configurations;
//   Sec. II-F: 25 patients in the test set; Table I: the seven configurations and their names;
//   PARAMS: number of parameters of HierarchicalMultiModalNet in each of the seven modes, counted by instantiating the class of the released file
//     enhanced_multimodal_fusion.py (commit 0524a7f) with random weights (pages/extract/psoriasis/structure.py, structure.json). The count does not
//     depend on the weights and is not a statement about training.
// Computed for the figure, not in the paper: the number of correct patients (accuracy x 25, an integer in every row) and the 95% Wilson interval.
// The wiring is a sketch of which inputs are joined: stage 1 and stage 2 are named only for the full model (Sec. II-D); the other combinations
// are drawn as one box of fusion layers or a classifier, without claiming a layout the paper does not give.

const NTEST = 25;                                   // Sec. II-F
// key = clinical, spectral, image (1 = switched on)
const TABLE2 = {
  '110': {name: 'Clinical + Spectral',   acc: 92.0, prec: 93.8, rec: 93.8,  f1: 93.8, auc: '0.993', par: 4953},
  '011': {name: 'Spectral + Image',      acc: 92.0, prec: 93.8, rec: 93.8,  f1: 93.8, auc: '0.979', par: 4359901},
  '111': {name: 'PsACasNet, all three',  acc: 88.0, prec: 84.2, rec: 100.0, f1: 91.4, auc: '0.965', par: 4362885},
  '010': {name: 'Spectral',              acc: 84.0, prec: 87.5, rec: 87.5,  f1: 87.5, auc: '0.958', par: 3265},
  '101': {name: 'Clinical + Image',      acc: 76.0, prec: 72.7, rec: 100.0, f1: 84.2, auc: '0.819', par: 4357565},
  '001': {name: 'Image',                 acc: 72.0, prec: 71.4, rec: 93.8,  f1: 81.1, auc: '0.646', par: 4354349},
  '100': {name: 'Clinical',              acc: 52.0, prec: 64.3, rec: 56.2,  f1: 60.0, auc: '0.514', par: 929},
};
const INK = '#1d1d1f', GREY = '#6b6b70', MID = '#8a8590', LINE = '#e4e0e8', PALE = '#f4f1f6', PURPLE = '#6C2280', CORAL = '#C8402C', AMBER = '#C98A00';
const NAMES = ['Clinical', 'Spectral', 'Image'];
const num = n => n.toLocaleString('en-US');
// 95% Wilson score interval for k of n, as fractions
function wilson(k, n) { const z = 1.959964, p = k / n, d = 1 + z * z / n, m = (p + z * z / (2 * n)) / d, h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d; return [m - h, m + h]; }

export default function mount(root, kit, ctx) {
  const on = [true, true, true];                    // clinical, spectral, image
  let cvs = null, narrow = null, anim = 1, raf = 0;
  const key = () => on.map(v => v ? '1' : '0').join('');

  const toggles = NAMES.map((n, i) => kit.toggle(n, on[i], v => { on[i] = v; changed(); }));
  const allBtn = kit.button('All three', () => { on.fill(true); toggles.forEach(b => b.set(true)); changed(); });
  const read = kit.readout('');
  const host = kit.el('div', {});
  root.append(kit.controls(...toggles, allBtn), host, read,
    kit.legend([['rgba(138,133,144,0.7)', 'accuracy of the other six configurations (Table II)'], [PURPLE, 'accuracy of the selected one, with its 95% Wilson interval (calculated for this figure)'], [PURPLE, 'one test patient, filled if classified correctly (counts only)']]));

  function say() {
    const r = TABLE2[key()];
    if (!r) { read.textContent = 'No kind of data is switched on, so there is no model to report. Switch on at least one.'; return; }
    const k = Math.round(r.acc / 100 * NTEST), [lo, hi] = wilson(k, NTEST).map(v => Math.round(100 * v));
    read.textContent = `${r.name}: accuracy ${r.acc.toFixed(1)}%, AUC ${r.auc}, precision ${r.prec.toFixed(1)}%, recall ${r.rec.toFixed(1)}%, F1 ${r.f1.toFixed(1)}% (Table II). `
      + `With ${NTEST} test patients that is ${k} correct; a 95% Wilson interval for ${k} of ${NTEST} runs from ${lo} to ${hi}% (calculated for this figure). `
      + `The network in this configuration has ${num(r.par)} parameters (counted from the released code).`;
  }
  function changed() {
    say(); cancelAnimationFrame(raf);
    if (kit.reduce) { anim = 1; cvs && cvs.redraw(); return; }
    anim = 0; let last = 0;                        // a short settle (0.45 s) after a change; nothing moves otherwise
    const step = now => { if (!last) last = now; anim = Math.min(1, anim + (now - last) / 450); last = now; cvs && cvs.redraw(); if (anim < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  }

  // geometry of both layouts
  function layout(W) {
    if (narrow) {
      const w = 148, x0 = 14, gap = (W - 2 * x0 - 3 * w) / 2;
      return {chips: [0, 1, 2].map(i => ({x: x0 + i * (w + gap), y: 12, w, h: 54})), cfs: 23,
        out: i => [x0 + i * (w + gap) + w / 2, 66], bx: {a: [W / 2, 130], b1: [W * 0.66, 128], b2: [W / 2, 196]}, end: [W / 2, 252], bw: 150, bh: 40,
        res: {x: W / 2, acc: 410, accSize: 88, lab: 328, k: 450, auc: 486, par: 524, par2: 550, align: 'center'},
        ax: {x0: 30, x1: W - 30, y: 654, lab: 598}, cells: {x: 21, y: 778, cw: 14, ch: 28, gap: 4, lab: 764}, fs: 21, H: 826};
    }
    const w = 200, h = 62, x0 = 24, ys = [34, 120, 206];
    return {chips: ys.map(y => ({x: x0, y, w, h})), cfs: 28, out: i => [x0 + w, ys[i] + h / 2],
      bx: {a: [390, 163], b1: [340, 238], b2: [500, 128]}, end: [606, 163], bw: 116, bh: 44,
      res: {x: 690, acc: 134, accSize: 80, lab: 52, k: 190, auc: 232, par: 282, par2: 310, align: 'left'},
      ax: {x0: 40, x1: 960, y: 392, lab: 350}, cells: {x: 40, y: 512, cw: 28, ch: 30, gap: 8, lab: 496}, fs: 22, H: 560};
  }

  function draw(c, W, H) {
    const L = layout(W), r = TABLE2[key()], e = kit.outCubic(anim), act = [0, 1, 2].filter(i => on[i]);
    c.save(); kit.rrect(c, 0, 0, W, H, 8); c.fillStyle = '#fff'; c.fill(); c.clip();
    const txt = (s, x, y, o) => kit.text(c, s, x, y, {color: INK, ...o});
    const lw = narrow ? 2.4 : 3.2;
    // wiring
    const edge = (a, b, col) => { c.beginPath(); c.moveTo(a[0], a[1]); const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      if (narrow) c.bezierCurveTo(a[0], my, b[0], my, b[0], b[1]); else c.bezierCurveTo(mx, a[1], mx, b[1], b[0], b[1]); c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.stroke(); };
    const box = (p, label, alpha = 1, bw = L.bw) => { const x = p[0] - bw / 2, y = p[1] - L.bh / 2; c.save(); c.globalAlpha = alpha; kit.rrect(c, x, y, bw, L.bh, 8); c.fillStyle = 'rgba(200,64,44,0.07)'; c.fill(); c.lineWidth = 2; c.strokeStyle = CORAL; c.stroke(); c.restore();
      txt(label, p[0], p[1] + (narrow ? 8 : 8), {size: 21, align: 'center', alpha}); };
    const al = 0.25 + 0.75 * e, col = 'rgba(29,29,31,' + al + ')';
    // the narrow layout puts the chips on top and the boxes below; the wide layout puts them left to right
    const top = p => narrow ? [p[0], p[1] - L.bh / 2] : [p[0] - L.bw / 2, p[1]], bot = p => narrow ? [p[0], p[1] + L.bh / 2] : [p[0] + L.bw / 2, p[1]];
    if (act.length === 1) { const a = L.bx.a; edge(L.out(act[0]), top(a), col); box(a, 'classifier', al, narrow ? L.bw : 140); edge(bot(a), L.end, col); }
    else if (act.length === 2) { const a = L.bx.a; act.forEach(i => edge(L.out(i), top(a), col)); box(a, 'fusion layers', al, narrow ? L.bw : 180); edge(bot(a), L.end, col); }
    else if (act.length === 3) {
      const b1 = L.bx.b1, b2 = L.bx.b2;
      edge(L.out(1), top(b1), col); edge(L.out(2), top(b1), col); box(b1, 'stage 1', al);
      edge(bot(b1), top(b2), col); edge(L.out(0), top(b2), col); box(b2, 'stage 2', al); edge(bot(b2), L.end, col);
    }
    if (act.length) { c.save(); c.globalAlpha = al; c.beginPath(); c.arc(L.end[0], L.end[1], narrow ? 9 : 12, 0, Math.PI * 2); c.fillStyle = INK; c.fill(); c.restore();
      txt('output', L.end[0] + (narrow ? 0 : 0), L.end[1] + (narrow ? 32 : 36), {size: 21, color: GREY, align: 'center'}); }
    // the three inputs (chips)
    L.chips.forEach((q, i) => {
      kit.rrect(c, q.x, q.y, q.w, q.h, 10); c.fillStyle = on[i] ? 'rgba(108,34,128,0.10)' : PALE; c.fill(); c.lineWidth = 2.4; c.strokeStyle = on[i] ? PURPLE : LINE; c.stroke();
      txt(NAMES[i], q.x + q.w / 2, q.y + q.h / 2 + L.cfs * 0.34, {size: L.cfs, weight: 620, align: 'center', color: on[i] ? INK : MID});
    });
    // the result of Table II for this combination
    const R = L.res, mx = narrow ? W / 2 : R.x;
    if (r) {
      const k = Math.round(r.acc / 100 * NTEST);
      txt('accuracy on the test set', mx, R.lab, {size: 22, color: GREY, align: R.align});
      txt(r.acc.toFixed(1) + '%', mx, R.acc, {size: R.accSize, weight: 700, align: R.align, color: INK, alpha: 0.35 + 0.65 * e});
      txt(`${k} of ${NTEST} test patients`, mx, R.k, {size: narrow ? 26 : 28, align: R.align, alpha: 0.35 + 0.65 * e});
      txt('AUC ' + r.auc, mx, R.auc, {size: narrow ? 24 : 28, align: R.align, color: GREY, alpha: 0.35 + 0.65 * e});
      txt(num(r.par) + ' parameters', mx, R.par, {size: narrow ? 22 : 24, align: R.align, alpha: 0.35 + 0.65 * e});
      txt('counted from the released code', mx, R.par2, {size: narrow ? 20 : 19, color: GREY, align: R.align});
    } else {
      txt('no model', mx, R.acc - 10, {size: narrow ? 44 : 64, weight: 700, align: R.align, color: MID});
    }
    // accuracy axis: all seven results as grey dots, the chosen one with its 95% Wilson interval
    const A = L.ax, X = v => A.x0 + (v - 30) / 70 * (A.x1 - A.x0);
    txt('accuracy (%) on the 25 test patients', A.x0, A.lab, {size: 21, color: GREY});
    c.strokeStyle = INK; c.lineWidth = 1.4; c.beginPath(); c.moveTo(X(30), A.y + 30); c.lineTo(X(100), A.y + 30); c.stroke();
    [40, 60, 80, 100].forEach(v => { c.beginPath(); c.moveTo(X(v), A.y + 30); c.lineTo(X(v), A.y + 36); c.stroke(); txt(String(v), X(v), A.y + 58, {size: 21, color: GREY, align: 'center'}); });
    Object.entries(TABLE2).forEach(([k, q]) => { c.beginPath(); c.arc(X(q.acc), A.y + 4, narrow ? 6 : 7.5, 0, Math.PI * 2); c.fillStyle = k === key() ? 'rgba(0,0,0,0)' : 'rgba(138,133,144,0.55)'; c.fill(); });
    if (r) {
      const k = Math.round(r.acc / 100 * NTEST), [lo, hi] = wilson(k, NTEST), cc = key() === '111' ? CORAL : PURPLE;
      c.save(); c.globalAlpha = 0.3 + 0.7 * e; c.strokeStyle = cc; c.fillStyle = cc; c.lineWidth = narrow ? 3 : 4;
      c.beginPath(); c.moveTo(X(lo * 100), A.y + 4); c.lineTo(X(hi * 100), A.y + 4); c.stroke();
      [lo, hi].forEach(v => { c.beginPath(); c.moveTo(X(v * 100), A.y - 6); c.lineTo(X(v * 100), A.y + 14); c.stroke(); });
      c.beginPath(); c.arc(X(r.acc), A.y + 4, narrow ? 8 : 10, 0, Math.PI * 2); c.fill(); c.restore();
      txt(`${r.acc.toFixed(1)}%`, X(r.acc), A.y - 18, {size: 22, weight: 640, align: 'center', color: cc});
    }
    // 25 cells: one per test patient, as many filled as were classified correctly (counts only; which patients is not shown)
    const Q = L.cells, k = r ? Math.round(r.acc / 100 * NTEST) : 0, cc = key() === '111' ? CORAL : PURPLE;
    for (let d = 0; d < NTEST; d++) {
      const lit = r && d < k ? kit.smooth(kit.clamp(e * (NTEST + 6) - d)) : 0, x = Q.x + d * (Q.cw + Q.gap);
      c.fillStyle = lit > 0.5 ? cc : '#fff'; c.globalAlpha = lit > 0.5 ? 0.85 : 1; c.fillRect(x, Q.y, Q.cw, Q.ch); c.globalAlpha = 1;
      c.strokeStyle = lit > 0.5 ? cc : MID; c.lineWidth = 1.4; c.strokeRect(x + 0.7, Q.y + 0.7, Q.cw - 1.4, Q.ch - 1.4);
    }
    txt('one cell per test patient', Q.x, Q.lab, {size: 21, color: GREY});
    c.restore();
  }

  function build() {
    const nw = (root.clientWidth || 700) < 560; if (nw === narrow) return; narrow = nw; host.textContent = '';
    cvs = kit.canvas(host, narrow ? {W: 500, aspect: 500 / 826, draw} : {W: 1000, aspect: 1000 / 560, draw});
    cvs.cv.setAttribute('aria-label', 'Diagram of the three kinds of data, which of them are switched on, and the accuracy, AUC and number of parameters for that combination; Table II of the paper gives accuracy and AUC. A bar shows the 95% Wilson interval of the accuracy and 25 cells stand for the 25 test patients.');
    cvs.cv.style.cursor = 'pointer';
    // a click on one of the three inputs switches it, like the buttons above
    kit.pointer(cvs, {down: (x, y) => { const L = layout(cvs.W), i = L.chips.findIndex(q => x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h);
      if (i >= 0) { on[i] = !on[i]; toggles[i].set(on[i]); changed(); } }});
  }
  build(); say();
  if ('ResizeObserver' in window) new ResizeObserver(build).observe(root);
}
