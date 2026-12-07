// Interactive figure for /projects/psoriasis/: switch the three kinds of data on and off and read what Table II reports.
// All numbers are constants copied from the paper (Li et al., IEEE BIBM 2025, pp. 1048-1053):
//   Table II, block "Ablation Configurations": accuracy, precision, recall, F1 (all in %) and AUC of the seven configurations;
//   Sec. II-F: 25 patients in the test set; Table I: the seven configurations and their names.
// Computed for the figure, not in the paper: the number of correct patients (accuracy x 25, an integer in every row)
// and a 95% Wilson interval for that proportion.
// The wiring drawn between the inputs is a sketch: the paper describes the two stages of the full model (Sec. II-D)
// and names Spectral + Image the first-level biological fusion (Table I); for the other pairs it gives no layout,
// so those are drawn as one unlabelled junction.

const NTEST = 25;                                   // Sec. II-F
// key = clinical, spectral, image (1 = switched on)
const TABLE2 = {
  '110': {name: 'Clinical + Spectral',   acc: 92.0, prec: 93.8, rec: 93.8,  f1: 93.8, auc: '0.993'},
  '011': {name: 'Spectral + Image',      acc: 92.0, prec: 93.8, rec: 93.8,  f1: 93.8, auc: '0.979'},
  '111': {name: 'PsACasNet, all three',  acc: 88.0, prec: 84.2, rec: 100.0, f1: 91.4, auc: '0.965'},
  '010': {name: 'Spectral',              acc: 84.0, prec: 87.5, rec: 87.5,  f1: 87.5, auc: '0.958'},
  '101': {name: 'Clinical + Image',      acc: 76.0, prec: 72.7, rec: 100.0, f1: 84.2, auc: '0.819'},
  '001': {name: 'Image',                 acc: 72.0, prec: 71.4, rec: 93.8,  f1: 81.1, auc: '0.646'},
  '100': {name: 'Clinical',              acc: 52.0, prec: 64.3, rec: 56.2,  f1: 60.0, auc: '0.514'},
};
// 95% Wilson score interval for k of n, in percent, rounded
function wilson(k, n) { const z = 1.959964, p = k / n, d = 1 + z * z / n, m = (p + z * z / (2 * n)) / d, h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d; return [Math.round(100 * (m - h)), Math.round(100 * (m + h))]; }

export default function mount(root, kit, ctx) {
  const P = kit.palette(root), CLIN = '#7FB0FF', SPEC = P.bio, IMG = '#C9D3E8', COL = [CLIN, SPEC, IMG], NAMES = ['Clinical', 'Spectral', 'Image'];
  const on = [true, true, true];                    // clinical, spectral, image
  let cvs = null, narrow = null, anim = 1, raf = 0;
  const key = () => on.map(v => v ? '1' : '0').join('');

  const toggles = NAMES.map((n, i) => kit.toggle(n, on[i], v => { on[i] = v; changed(); }));
  const allBtn = kit.button('All three', () => { on.fill(true); toggles.forEach(b => b.set(true)); changed(); });
  const read = kit.readout('');
  const host = kit.el('div', {});
  root.append(kit.controls(...toggles, allBtn), host, read,
    kit.legend([[CLIN, 'clinical variables (5)'], [SPEC, 'infrared spectral features (5)'], [IMG, 'SEM image'], [P.ink, 'a test patient classified correctly']]));

  function say() {
    const r = TABLE2[key()];
    if (!r) { read.textContent = 'No kind of data is switched on, so there is no model to report. Switch on at least one.'; return; }
    const k = Math.round(r.acc / 100 * NTEST), [lo, hi] = wilson(k, NTEST);
    read.textContent = `${r.name}: accuracy ${r.acc.toFixed(1)}%, AUC ${r.auc}, precision ${r.prec.toFixed(1)}%, recall ${r.rec.toFixed(1)}%, F1 ${r.f1.toFixed(1)}% (Table II). `
      + `With ${NTEST} test patients that is ${k} correct; a 95% Wilson interval for ${k} of ${NTEST} runs from ${lo} to ${hi}% (calculated for this figure).`;
  }
  function changed() {
    say();
    cancelAnimationFrame(raf);
    if (kit.reduce) { anim = 1; cvs && cvs.redraw(); return; }
    // a short settle (0.45 s) after a change; nothing moves otherwise
    anim = 0; let last = 0;
    const step = now => { if (!last) last = now; anim = Math.min(1, anim + (now - last) / 450); last = now; cvs && cvs.redraw(); if (anim < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  }

  // geometry of both layouts: chips (x, y, w, h), where their lines leave, the nodes, the result block, the row of dots
  function layout(W, H) {
    if (narrow) {
      const w = 150, x0 = 12, gap = (W - 2 * x0 - 3 * w) / 2;
      return {chips: [0, 1, 2].map(i => ({x: x0 + i * (w + gap), y: 14, w, h: 62})), out: i => [x0 + i * (w + gap) + w / 2, 76], fs: 25,
        n1: [W - x0 - w - gap / 2, 142], n2: [W / 2, 200], pair: [W / 2, 170], end: [W / 2, 250], ss: 22,
        l1: {x: W - x0 - w - gap / 2 + 20, y: 150, align: 'left'}, l2: {x: W / 2 + 20, y: 208, align: 'left'}, lp: {x: W / 2 + 20, y: 178, align: 'left'},
        num: {x: W / 2, y: 372, size: 104, align: 'center'}, lab: {x: W / 2, y: 290, size: 23}, auc: {x: W / 2, y: 414, size: 30},
        dots: {x: 22, y: 462, pitch: (W - 44) / 24, r: 7.2}, cnt: {x: W / 2, y: 508, size: 23, align: 'center'}};
    }
    const w = 276, h = 84, x0 = 24, ys = [30, 138, 246];
    return {chips: ys.map(y => ({x: x0, y, w, h})), out: i => [x0 + w, ys[i] + h / 2], fs: 40,
      n1: [420, 234], n2: [520, 150], pair: [470, 180], end: [606, 180], ss: 30,
      l1: {x: 420, y: 296, align: 'center'}, l2: {x: 520, y: 112, align: 'center'}, lp: {x: 470, y: 142, align: 'center'},
      num: {x: 628, y: 222, size: 116, align: 'left'}, lab: {x: 630, y: 96, size: 38}, auc: {x: 630, y: 290, size: 46},
      dots: {x: 46, y: 404, pitch: (W - 92) / 24, r: 13.5}, cnt: {x: W - 34, y: 96, size: 38, align: 'right'}};
  }
  const curve = (c, a, b, vertical) => { c.beginPath(); c.moveTo(a[0], a[1]);
    if (vertical) c.bezierCurveTo(a[0], (a[1] + b[1]) / 2, b[0], (a[1] + b[1]) / 2, b[0], b[1]); else c.bezierCurveTo((a[0] + b[0]) / 2, a[1], (a[0] + b[0]) / 2, b[1], b[0], b[1]); c.stroke(); };

  function draw(c, W, H) {
    const L = layout(W, H), r = TABLE2[key()], e = kit.outCubic(anim), act = on.reduce((s, v) => s + (v ? 1 : 0), 0);
    // wiring: which inputs meet where
    const segs = [];                                 // [from, to, colour]
    if (act === 1) { const i = on.indexOf(true); segs.push([L.out(i), L.end, COL[i]]); }
    else if (act === 2) { on.forEach((v, i) => v && segs.push([L.out(i), L.pair, COL[i]])); segs.push([L.pair, L.end, P.ink]); }
    else if (act === 3) { segs.push([L.out(1), L.n1, SPEC], [L.out(2), L.n1, IMG], [L.n1, L.n2, '#E9B4DC'], [L.out(0), L.n2, CLIN], [L.n2, L.end, P.ink]); }
    c.save(); c.lineCap = 'round'; c.lineWidth = narrow ? 3 : 5;
    segs.forEach(([a, b, col]) => { c.strokeStyle = kit.rgba(col.startsWith('#') ? col : '#E9EEF8', 0.2 + 0.6 * e); curve(c, a, b, narrow); });
    c.restore();
    const node = (p, at, lab) => { c.save(); c.globalAlpha = e; c.beginPath(); c.arc(p[0], p[1], narrow ? 9 : 14, 0, Math.PI * 2); c.fillStyle = P.slide; c.fill(); c.lineWidth = narrow ? 2.5 : 4; c.strokeStyle = P.ink; c.stroke(); c.restore();
      if (lab) kit.text(c, lab, at.x, at.y, {size: L.ss, color: P.mute, align: at.align, alpha: e}); };
    // stage names only where the paper gives them: both stages for the full model (Sec. II-D), stage 1 for Spectral + Image (Table I)
    if (act === 2) node(L.pair, L.lp, key() === '011' ? 'stage 1' : '');
    if (act === 3) { node(L.n1, L.l1, 'stage 1'); node(L.n2, L.l2, 'stage 2'); }
    // the three inputs
    L.chips.forEach((q, i) => {
      kit.rrect(c, q.x, q.y, q.w, q.h, narrow ? 12 : 16);
      c.fillStyle = on[i] ? kit.rgba(COL[i], 0.2) : P.slide2; c.fill(); c.lineWidth = narrow ? 2.5 : 4; c.strokeStyle = on[i] ? COL[i] : P.line; c.stroke();
      kit.text(c, NAMES[i], q.x + q.w / 2, q.y + q.h / 2 + L.fs * 0.34, {size: L.fs, weight: 620, align: 'center', color: on[i] ? P.ink : P.dim});
    });
    // the result of Table II for this combination
    if (r) {
      const k = Math.round(r.acc / 100 * NTEST);
      kit.text(c, 'accuracy', L.lab.x, L.lab.y, {size: L.lab.size, color: P.mute, align: L.num.align});
      kit.text(c, r.acc.toFixed(1) + '%', L.num.x, L.num.y, {size: L.num.size, weight: 760, stretch: '90%', align: L.num.align, color: P.ink, alpha: 0.35 + 0.65 * e});
      kit.text(c, 'AUC ' + r.auc, L.auc.x, L.auc.y, {size: L.auc.size, weight: 560, color: P.mute, align: L.num.align, alpha: 0.35 + 0.65 * e});
      kit.text(c, `${k} of ${NTEST}`, L.cnt.x, L.cnt.y, {size: L.cnt.size, color: P.mute, align: L.cnt.align});
      for (let d = 0; d < NTEST; d++) { const lit = d < k ? kit.smooth(kit.clamp(e * (NTEST + 6) - d)) : 0;
        c.beginPath(); c.arc(L.dots.x + d * L.dots.pitch, L.dots.y, L.dots.r, 0, Math.PI * 2); c.fillStyle = kit.mix('#2A3A5E', '#E9EEF8', lit); c.fill(); }
    } else {
      kit.text(c, 'no model', L.num.x, L.num.y - (narrow ? 20 : 30), {size: narrow ? 44 : 76, weight: 700, align: L.num.align, color: P.dim});
      for (let d = 0; d < NTEST; d++) { c.beginPath(); c.arc(L.dots.x + d * L.dots.pitch, L.dots.y, L.dots.r, 0, Math.PI * 2); c.fillStyle = '#1B2742'; c.fill(); }
    }
  }

  function build() {
    const nw = (root.clientWidth || 700) < 560; if (nw === narrow) return; narrow = nw; host.textContent = '';
    cvs = kit.canvas(host, narrow ? {W: 500, aspect: 500 / 530, draw} : {W: 1000, aspect: 1000 / 446, draw});
    cvs.cv.setAttribute('aria-label', 'Diagram of the three kinds of data, which of them are switched on, and the accuracy and AUC that Table II of the paper reports for that combination; 25 dots stand for the 25 test patients.');
    cvs.cv.style.cursor = 'pointer';
    // a click on one of the three inputs switches it, like the buttons above
    kit.pointer(cvs, {down: (x, y) => { const L = layout(cvs.W, cvs.H), i = L.chips.findIndex(q => x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h);
      if (i >= 0) { on[i] = !on[i]; toggles[i].set(on[i]); changed(); } }});
  }
  build(); say();
  if ('ResizeObserver' in window) new ResizeObserver(build).observe(root);
}
